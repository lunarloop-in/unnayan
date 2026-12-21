"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  Plus,
  Trash2,
  Upload,
  FileText,
  X,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  QrCode,
  CreditCard,
  Banknote,
  Smartphone,
  ArrowRight,
  Lock,
  Home,
  Check,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input, Label, Textarea } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useHomestay } from "@/lib/store-context";
import {
  calculateStayPricing,
  computeNights,
  formatINR,
  generatePaymentRef,
} from "@/lib/utils";
import type {
  BookingRecord,
  BookingSource,
  IdDocumentType,
  PaymentMethod,
} from "@/lib/types";

export type CheckinFormMode = "online" | "walkin_qr" | "caretaker_assisted";

interface UploadedIdFile {
  id: string;
  file: File;
  name: string;
  sizeLabel: string;
}

interface CoGuestRow {
  full_name: string;
  age: string;
  id_type: IdDocumentType;
  id_last4: string;
  files: UploadedIdFile[];
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function toUploadedIdItems(fileList: FileList | null): UploadedIdFile[] {
  if (!fileList) return [];
  const items: UploadedIdFile[] = [];
  for (let i = 0; i < fileList.length; i += 1) {
    const f = fileList.item(i);
    if (!f) continue;
    items.push({
      id: `${f.name}-${f.size}-${f.lastModified}-${i}`,
      file: f,
      name: f.name,
      sizeLabel: formatFileSize(f.size),
    });
  }
  return items;
}

async function uploadIdFiles(
  files: UploadedIdFile[],
  folder: string
): Promise<string[]> {
  const uploadedPaths: string[] = [];
  for (const item of files) {
    const fd = new FormData();
    fd.append("file", item.file);
    fd.append("folder", folder);
    const res = await fetch("/api/upos/upload-id", { method: "POST", body: fd });
    const data = (await res.json()) as { ok?: boolean; path?: string; error?: string };
    if (!res.ok || !data.ok || !data.path) {
      throw new Error(data.error || `Failed to upload ${item.name}`);
    }
    uploadedPaths.push(data.path);
  }
  return uploadedPaths;
}

interface BookingCheckinFormProps {
  mode: CheckinFormMode;
  initialRoomId?: string;
  initialRoomIds?: string[];
  initialWholeVilla?: boolean;
  initialCheckIn?: string;
  initialCheckOut?: string;
  initialGuests?: number;
  initialSource?: BookingSource;
  onSuccess?: (booking: BookingRecord) => void;
}

const ID_TYPE_LABELS: Record<IdDocumentType, string> = {
  aadhaar: "Aadhaar Card",
  passport: "Passport",
  driving_license: "Driving License",
  voter_id: "Voter ID",
};

export function BookingCheckinForm({
  mode,
  initialRoomId,
  initialRoomIds,
  initialWholeVilla = false,
  initialCheckIn = "2026-12-22",
  initialCheckOut = "2026-12-24",
  initialGuests = 2,
  initialSource,
  onSuccess,
}: BookingCheckinFormProps) {
  const { property, rooms, createBooking, checkRoomAvailable } = useHomestay();
  const activeRooms = rooms
    .filter((r) => r.is_active)
    .sort((a, b) => a.display_order - b.display_order);

  const [isWholeVilla, setIsWholeVilla] = useState(initialWholeVilla);
  const [selectedRoomIds, setSelectedRoomIds] = useState<string[]>(() => {
    if (initialWholeVilla) return activeRooms.map((r) => r.id);
    if (initialRoomIds && initialRoomIds.length > 0) {
      const valid = initialRoomIds.filter((id) => activeRooms.some((r) => r.id === id));
      if (valid.length > 0) return valid;
    }
    if (initialRoomId && activeRooms.some((r) => r.id === initialRoomId)) {
      return [initialRoomId];
    }
    return activeRooms[0] ? [activeRooms[0].id] : [];
  });

  const [checkIn, setCheckIn] = useState(initialCheckIn);
  const [checkOut, setCheckOut] = useState(initialCheckOut);
  const [adults, setAdults] = useState(Math.max(1, initialGuests));
  const [children, setChildren] = useState(0);

  const [guestName, setGuestName] = useState("");
  const [guestPhone, setGuestPhone] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [guestAddress, setGuestAddress] = useState("");
  const [primaryIdType, setPrimaryIdType] = useState<IdDocumentType>("aadhaar");
  const [primaryIdLast4, setPrimaryIdLast4] = useState("");
  const [primaryIdFiles, setPrimaryIdFiles] = useState<UploadedIdFile[]>([]);
  const [notes, setNotes] = useState("");
  const [depositAccepted, setDepositAccepted] = useState(true);

  const [coGuests, setCoGuests] = useState<CoGuestRow[]>([]);
  const [posSettlement, setPosSettlement] = useState<"pending" | "upi" | "cash">("upi");
  const [upiRef, setUpiRef] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmedBooking, setConfirmedBooking] = useState<BookingRecord | null>(null);

  const effectiveRoomIds = isWholeVilla
    ? activeRooms.map((r) => r.id)
    : selectedRoomIds;
  const selectedRooms = activeRooms.filter((r) => effectiveRoomIds.includes(r.id));
  const maxCapacity = selectedRooms.reduce((sum, r) => sum + r.max_guests, 0);

  const nights = useMemo(() => computeNights(checkIn, checkOut), [checkIn, checkOut]);

  const conflictingRooms =
    nights > 0
      ? selectedRooms
          .filter((r) => !checkRoomAvailable(r.id, checkIn, checkOut))
          .map((r) => r.name)
      : [];

  const isAvailable =
    selectedRooms.length > 0 && nights > 0 && conflictingRooms.length === 0;

  const nightlyTotal = isWholeVilla
    ? property.whole_villa_price
    : selectedRooms.reduce((sum, r) => sum + r.price_per_night, 0);

  const pricing = calculateStayPricing(
    nightlyTotal,
    nights,
    property.gst_rate,
    0,
    property.online_deposit_percent
  );

  const resolvedSource: BookingSource =
    initialSource ??
    (mode === "walkin_qr"
      ? "pos_qr"
      : mode === "caretaker_assisted"
        ? "pos_caretaker"
        : "direct_web");

  const toggleRoom = (id: string) => {
    setIsWholeVilla(false);
    setSelectedRoomIds((prev) =>
      prev.includes(id)
        ? prev.length > 1
          ? prev.filter((item) => item !== id)
          : prev
        : [...prev, id]
    );
  };

  const toggleWholeVilla = () => {
    if (isWholeVilla) {
      setIsWholeVilla(false);
      setSelectedRoomIds(activeRooms[0] ? [activeRooms[0].id] : []);
    } else {
      setIsWholeVilla(true);
      setSelectedRoomIds(activeRooms.map((r) => r.id));
    }
  };

  const handleAddCoGuest = () => {
    setCoGuests((prev) => [
      ...prev,
      { full_name: "", age: "", id_type: "aadhaar", id_last4: "", files: [] },
    ]);
  };

  const handlePrimaryFilesChange = (fileList: FileList | null) => {
    const incoming = toUploadedIdItems(fileList);
    if (incoming.length === 0) return;
    setPrimaryIdFiles((prev) => {
      const existingKeys = new Set(prev.map((p) => `${p.name}-${p.file.size}`));
      const uniqueNew = incoming.filter(
        (item) => !existingKeys.has(`${item.name}-${item.file.size}`)
      );
      return [...prev, ...uniqueNew];
    });
  };

  const handleCoGuestFilesChange = (idx: number, fileList: FileList | null) => {
    const incoming = toUploadedIdItems(fileList);
    if (incoming.length === 0) return;
    setCoGuests((prev) =>
      prev.map((cg, i) => {
        if (i !== idx) return cg;
        const existingKeys = new Set(cg.files.map((p) => `${p.name}-${p.file.size}`));
        const uniqueNew = incoming.filter(
          (item) => !existingKeys.has(`${item.name}-${item.file.size}`)
        );
        return { ...cg, files: [...cg.files, ...uniqueNew] };
      })
    );
  };

  const handleRemoveCoGuest = (index: number) => {
    setCoGuests((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (selectedRooms.length === 0) {
      setErrorMsg("Please select at least one suite or the Whole Villa.");
      return;
    }
    if (nights <= 0) {
      setErrorMsg("Check-out date must be after check-in date.");
      return;
    }
    if (!guestName.trim() || !guestPhone.trim()) {
      setErrorMsg("Primary guest full name and mobile number are required.");
      return;
    }
    if (adults + children > maxCapacity) {
      setErrorMsg(
        `Your selected accommodation fits up to ${maxCapacity} guests. Please add another room or switch to Whole Villa.`
      );
      return;
    }
    if (!isAvailable) {
      setErrorMsg(
        `Dates unavailable for: ${conflictingRooms.join(", ")}. Please choose alternate dates or adjust rooms.`
      );
      return;
    }
    if (mode === "online" && !depositAccepted) {
      setErrorMsg(
        `The ${property.online_deposit_percent}% online booking deposit is compulsory to confirm your reservation.`
      );
      return;
    }

    setSubmitting(true);

    try {
      let paymentMethod: PaymentMethod | null = null;
      let paymentMode: "deposit_20" | "full" | "unpaid" = "unpaid";
      let referenceNo: string | undefined;

      if (mode === "online") {
        // Compulsory 20% online booking deposit via Razorpay
        const res = await fetch("/api/payments/razorpay/order", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            amount: pricing.depositAmount,
            receipt: generatePaymentRef("UH-DEP", 6),
            notes: {
              guest: guestName,
              type: `${property.online_deposit_percent}% compulsory deposit`,
              whole_villa: isWholeVilla ? "true" : "false",
            },
          }),
        });
        const orderData = (await res.json()) as { orderId?: string };
        paymentMethod = "razorpay";
        paymentMode = "deposit_20";
        referenceNo = orderData.orderId || generatePaymentRef("RZP-DEP", 6);
      } else if (mode === "caretaker_assisted" && posSettlement !== "pending") {
        paymentMethod = posSettlement;
        paymentMode = "full";
        referenceNo =
          posSettlement === "upi"
            ? upiRef.trim() || generatePaymentRef("UPI-FD", 5)
            : generatePaymentRef("CASH-FD", 5);
      }

      const uploadFolder = generatePaymentRef("checkin", 8);
      const uploadedPrimaryPaths = await uploadIdFiles(primaryIdFiles, uploadFolder);
      const validCoGuests = coGuests.filter((cg) => cg.full_name.trim());
      const uploadedCoGuestPaths = await Promise.all(
        validCoGuests.map((cg) => uploadIdFiles(cg.files, uploadFolder))
      );

      const result = createBooking({
        room_id: selectedRooms[0].id,
        room_ids: effectiveRoomIds,
        is_whole_villa: isWholeVilla,
        source: resolvedSource,
        check_in: checkIn,
        check_out: checkOut,
        adults_count: adults,
        children_count: children,
        primary_guest_name: guestName.trim(),
        primary_guest_phone: guestPhone.trim(),
        primary_guest_email: guestEmail.trim(),
        primary_guest_address: guestAddress.trim(),
        notes: notes.trim(),
        payment_method: paymentMethod,
        payment_mode: paymentMode,
        reference_no: referenceNo,
        guests: [
          {
            full_name: guestName.trim(),
            age: null,
            is_primary: true,
            id_type: primaryIdType,
            id_last4: primaryIdLast4 || "0000",
            id_document_name: primaryIdFiles.map((f) => f.name).join(", ") || undefined,
            id_document_path: uploadedPrimaryPaths.join("||") || undefined,
          },
          ...validCoGuests.map((cg, idx) => ({
            full_name: cg.full_name.trim(),
            age: cg.age ? Number(cg.age) : null,
            is_primary: false,
            id_type: cg.id_type,
            id_last4: cg.id_last4 || "0000",
            id_document_name: cg.files.map((f) => f.name).join(", ") || undefined,
            id_document_path: uploadedCoGuestPaths[idx]?.join("||") || undefined,
          })),
        ],
      });

      if (!result.ok) {
        setErrorMsg(result.error);
        setSubmitting(false);
        return;
      }

      setConfirmedBooking(result.booking);
      onSuccess?.(result.booking);
    } catch {
      setErrorMsg("Unable to complete your reservation right now. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmedBooking) {
    return (
      <div className="border border-obsidian bg-canvas p-8 sm:p-10 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-hairline pb-6">
          <div className="space-y-2">
            <Badge variant={confirmedBooking.payment_status === "paid" ? "success" : "brass"}>
              <CheckCircle2 className="h-3 w-3" />
              {confirmedBooking.payment_status === "deposit_paid"
                ? `${property.online_deposit_percent}% Deposit Paid · Confirmed`
                : confirmedBooking.payment_status === "paid"
                  ? "Paid in Full · Confirmed"
                  : "Walk-In Registered"}
            </Badge>
            <h2 className="font-display text-2xl font-light uppercase tracking-[0.14em] text-obsidian">
              Reservation Confirmed
            </h2>
            <p className="text-xs text-slate-ink leading-relaxed max-w-lg">
              {confirmedBooking.payment_status === "deposit_paid"
                ? `Your compulsory ${property.online_deposit_percent}% deposit (${formatINR(confirmedBooking.paid_amount)}) is verified and your check-in IDs are saved. Pay the remaining ${formatINR(confirmedBooking.balance_due)} via UPI or Cash upon arrival.`
                : "Your dates and guest check-in details are saved. Confirmation details have been queued for WhatsApp delivery."}
            </p>
          </div>
          <div className="text-left sm:text-right border border-hairline bg-mist px-5 py-3 shrink-0">
            <p className="font-display text-[9.5px] uppercase tracking-[0.14em] text-muted-ink">
              Booking Code
            </p>
            <p className="font-display text-base font-semibold tracking-[0.1em] text-obsidian tabular-nums mt-0.5">
              {confirmedBooking.booking_code}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
          <div className="border border-hairline p-3.5">
            <p className="font-display text-[9.5px] uppercase tracking-[0.14em] text-muted-ink">
              Accommodation
            </p>
            <p className="font-medium text-obsidian mt-1">{confirmedBooking.room_name}</p>
          </div>
          <div className="border border-hairline p-3.5">
            <p className="font-display text-[9.5px] uppercase tracking-[0.14em] text-muted-ink">
              Dates
            </p>
            <p className="font-medium text-obsidian tabular-nums mt-1">
              {confirmedBooking.check_in} → {confirmedBooking.check_out}
            </p>
          </div>
          <div className="border border-hairline p-3.5">
            <p className="font-display text-[9.5px] uppercase tracking-[0.14em] text-muted-ink">
              Paid Now
            </p>
            <p className="font-medium text-[#1e462f] tabular-nums mt-1">
              {formatINR(confirmedBooking.paid_amount)}
            </p>
          </div>
          <div className="border border-hairline p-3.5">
            <p className="font-display text-[9.5px] uppercase tracking-[0.14em] text-muted-ink">
              Balance at Check-In
            </p>
            <p className="font-medium text-brass-dark tabular-nums mt-1">
              {formatINR(confirmedBooking.balance_due)}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <Button
            variant="outline"
            onClick={() => {
              setConfirmedBooking(null);
              setGuestName("");
              setGuestPhone("");
              setGuestEmail("");
              setPrimaryIdLast4("");
              setPrimaryIdFiles([]);
              setCoGuests([]);
            }}
          >
            Make Another Reservation
          </Button>
          <Button asChild>
            <Link href={mode === "caretaker_assisted" ? "/frontdesk" : "/"}>
              <span>{mode === "caretaker_assisted" ? "Back to Desk" : "Return Home"}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
    >
      {/* Left Form Fields */}
      <div className="lg:col-span-8 space-y-6">
        {/* Rule Notice Banner */}
        {mode === "online" ? (
          <div className="border border-obsidian bg-obsidian text-white p-5 flex items-start gap-4">
            <Lock className="h-5 w-5 text-brass shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-display text-[11px] uppercase tracking-[0.14em] text-brass">
                Compulsory {property.online_deposit_percent}% Online Booking Deposit
              </p>
              <p className="text-xs text-white/80 leading-relaxed">
                Complete your room selection and guest check-in details below.
                Paying the <strong className="text-white">{property.online_deposit_percent}% deposit</strong>{" "}
                online confirms your dates immediately; the remaining{" "}
                <strong className="text-white">{100 - property.online_deposit_percent}% balance</strong> is payable via UPI or Cash at check-in.
              </p>
            </div>
          </div>
        ) : mode === "walkin_qr" ? (
          <div className="border border-obsidian bg-obsidian text-white p-5 flex items-start gap-4">
            <QrCode className="h-5 w-5 text-brass shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-display text-[11px] uppercase tracking-[0.14em] text-brass">
                Walk-In Check-In · Pay At Reception
              </p>
              <p className="text-xs text-white/80 leading-relaxed">
                Submit your guest details and ID below, then settle directly
                with the caretaker via <strong className="text-white">UPI ({property.upi_id})</strong> or{" "}
                <strong className="text-white">Cash</strong>.
              </p>
            </div>
          </div>
        ) : null}

        {/* Section 1: Multi-Room / Whole Villa & Dates */}
        <div className="border border-hairline bg-canvas p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline pb-3">
            <h3 className="font-display text-xs font-medium uppercase tracking-[0.16em] text-obsidian">
              01 · Select Suites (1, 2–3+ Rooms or Whole Villa) & Dates
            </h3>
            {nights > 0 &&
              (isAvailable ? (
                <Badge variant="success">Available</Badge>
              ) : (
                <Badge variant="danger">Conflict: {conflictingRooms.join(", ")}</Badge>
              ))}
          </div>

          {/* Whole Villa Quick Toggle */}
          <button
            type="button"
            onClick={toggleWholeVilla}
            className={`w-full flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 border text-left transition-colors cursor-pointer ${
              isWholeVilla
                ? "border-obsidian bg-obsidian text-white"
                : "border-brass/60 bg-brass-soft/60 text-obsidian hover:border-obsidian"
            }`}
          >
            <div className="flex items-center gap-3">
              <div
                className={`h-8 w-8 flex items-center justify-center border shrink-0 ${
                  isWholeVilla
                    ? "border-brass bg-brass text-obsidian"
                    : "border-obsidian/30 bg-white text-obsidian"
                }`}
              >
                {isWholeVilla ? <Check className="h-4 w-4" /> : <Home className="h-4 w-4" />}
              </div>
              <div>
                <p className="font-display text-[11px] font-medium uppercase tracking-[0.14em]">
                  Book The Whole Villa ({activeRooms.length} Suites Private)
                </p>
                <p
                  className={`text-[11px] mt-0.5 ${
                    isWholeVilla ? "text-white/75" : "text-slate-ink"
                  }`}
                >
                  Exclusive buyout of all rooms, dining pavilion & garden terrace
                </p>
              </div>
            </div>
            <span
              className={`font-display text-sm font-semibold tabular-nums shrink-0 ${
                isWholeVilla ? "text-brass" : "text-brass-dark"
              }`}
            >
              {formatINR(property.whole_villa_price)} / night
            </span>
          </button>

          {/* Multi-Room Checkboxes */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {activeRooms.map((r) => {
              const checked = isWholeVilla || selectedRoomIds.includes(r.id);
              const open = nights > 0 ? checkRoomAvailable(r.id, checkIn, checkOut) : true;
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => toggleRoom(r.id)}
                  className={`flex items-center justify-between gap-3 border p-3.5 text-left transition-colors cursor-pointer ${
                    checked
                      ? "border-obsidian bg-mist"
                      : "border-hairline bg-canvas hover:border-obsidian/50"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`h-4 w-4 border flex items-center justify-center shrink-0 ${
                        checked
                          ? "border-obsidian bg-obsidian text-white"
                          : "border-hairline bg-white"
                      }`}
                    >
                      {checked && <Check className="h-3 w-3" />}
                    </span>
                    <div className="min-w-0">
                      <p className="font-display text-[11px] font-medium uppercase tracking-[0.08em] text-obsidian truncate">
                        {r.name}
                      </p>
                      <p className="text-[10.5px] text-muted-ink">
                        Room {r.room_number} · Max {r.max_guests} guests{" "}
                        {!open && <span className="text-[#991b1b] font-medium">· Booked</span>}
                      </p>
                    </div>
                  </div>
                  <span className="font-display text-[11px] text-brass-dark font-medium tabular-nums shrink-0">
                    {formatINR(r.price_per_night)}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 pt-2">
            <div className="space-y-1.5">
              <Label htmlFor="bk-checkin">Check-In</Label>
              <Input
                id="bk-checkin"
                type="date"
                required
                value={checkIn}
                onChange={(e) => setCheckIn(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="bk-checkout">Check-Out</Label>
              <Input
                id="bk-checkout"
                type="date"
                required
                min={checkIn}
                value={checkOut}
                onChange={(e) => setCheckOut(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="bk-adults">Adults</Label>
              <Input
                id="bk-adults"
                type="number"
                min={1}
                max={Math.max(1, maxCapacity)}
                value={adults}
                onChange={(e) => setAdults(Math.max(1, Number(e.target.value) || 1))}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="bk-children">Children</Label>
              <Input
                id="bk-children"
                type="number"
                min={0}
                max={6}
                value={children}
                onChange={(e) => setChildren(Math.max(0, Number(e.target.value) || 0))}
              />
            </div>
          </div>
        </div>

        {/* Section 2: Guest Check-In & ID Upload */}
        <div className="border border-hairline bg-canvas p-6 space-y-5">
          <div className="flex items-center justify-between border-b border-hairline pb-3">
            <h3 className="font-display text-xs font-medium uppercase tracking-[0.16em] text-obsidian">
              02 · Primary Guest Check-In & ID Verification
            </h3>
            <span className="inline-flex items-center gap-1 text-[10.5px] text-muted-ink">
              <ShieldCheck className="h-3.5 w-3.5 text-brass" />
              Encrypted Storage
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="g-name">Full Name *</Label>
              <Input
                id="g-name"
                required
                placeholder="e.g. Aarav Sen"
                value={guestName}
                onChange={(e) => setGuestName(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="g-phone">WhatsApp / Mobile Number *</Label>
              <Input
                id="g-phone"
                required
                placeholder="+91 98640 XXXXX"
                value={guestPhone}
                onChange={(e) => setGuestPhone(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="g-email">Email Address</Label>
              <Input
                id="g-email"
                type="email"
                placeholder="guest@email.com"
                value={guestEmail}
                onChange={(e) => setGuestEmail(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="g-address">Home City / Address</Label>
              <Input
                id="g-address"
                placeholder="e.g. Guwahati, Assam"
                value={guestAddress}
                onChange={(e) => setGuestAddress(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="g-id-type">Government ID Type</Label>
              <Select
                value={primaryIdType}
                onValueChange={(v) => setPrimaryIdType(v as IdDocumentType)}
              >
                <SelectTrigger id="g-id-type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(ID_TYPE_LABELS).map(([k, label]) => (
                    <SelectItem key={k} value={k}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="g-id-last4">Last 4 Digits of ID</Label>
              <Input
                id="g-id-last4"
                maxLength={4}
                placeholder="e.g. 4821"
                className="tabular-nums"
                value={primaryIdLast4}
                onChange={(e) => setPrimaryIdLast4(e.target.value.replace(/\D/g, ""))}
              />
            </div>

            <div className="sm:col-span-2 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label htmlFor="g-id-file">
                  Upload ID Documents — Multiple Guests / Front & Back (JPG, PNG, PDF · Max 5MB each)
                </Label>
                <span className="text-[10.5px] font-display uppercase tracking-[0.12em] text-brass-dark tabular-nums">
                  {primaryIdFiles.length} file{primaryIdFiles.length === 1 ? "" : "s"} attached
                </span>
              </div>

              <label
                htmlFor="g-id-file"
                className="flex cursor-pointer items-center justify-between border border-dashed border-obsidian/35 bg-mist/60 px-4 py-3.5 hover:border-obsidian transition-colors"
              >
                <span className="inline-flex items-center gap-2.5 text-xs text-slate-ink truncate">
                  <Upload className="h-4 w-4 text-brass shrink-0" />
                  <span className="truncate">
                    {primaryIdFiles.length === 0
                      ? "Select one or multiple ID files (Aadhaar, Passport, DL)"
                      : "Add more guest ID files"}
                  </span>
                </span>
                <span className="font-display text-[10px] uppercase tracking-[0.12em] text-obsidian shrink-0 ml-3">
                  {primaryIdFiles.length === 0 ? "Browse Files" : "+ Add More"}
                </span>
                <input
                  id="g-id-file"
                  type="file"
                  multiple
                  accept="image/*,.pdf"
                  className="hidden"
                  onChange={(e) => {
                    handlePrimaryFilesChange(e.target.files);
                    e.target.value = "";
                  }}
                />
              </label>

              {primaryIdFiles.length > 0 && (
                <ul className="space-y-1.5">
                  {primaryIdFiles.map((item) => (
                    <li
                      key={item.id}
                      className="flex items-center justify-between gap-3 border border-hairline bg-canvas px-3 py-2 text-xs"
                    >
                      <span className="inline-flex items-center gap-2 min-w-0">
                        <FileText className="h-3.5 w-3.5 text-brass shrink-0" />
                        <span className="truncate text-obsidian">{item.name}</span>
                        <span className="text-[10.5px] text-muted-ink shrink-0 tabular-nums">
                          {item.sizeLabel}
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setPrimaryIdFiles((prev) => prev.filter((f) => f.id !== item.id))
                        }
                        className="p-1 text-muted-ink hover:text-[#991b1b] cursor-pointer"
                        aria-label={`Remove ${item.name}`}
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>

        {/* Section 3: Additional / Co-Guests with Individual Multi-ID Upload */}
        <div className="border border-hairline bg-canvas p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline pb-3">
            <div>
              <h3 className="font-display text-xs font-medium uppercase tracking-[0.16em] text-obsidian">
                03 · Additional Guests & Their IDs
              </h3>
              <p className="text-[11px] text-muted-ink mt-1">
                Add every accompanying adult or child and attach their government ID document(s).
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleAddCoGuest}
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Guest</span>
            </Button>
          </div>

          {coGuests.length === 0 ? (
            <p className="text-xs text-muted-ink">
              Traveling with more guests? Click <strong>Add Guest</strong> to enter each person’s details and upload their IDs separately — or attach all IDs directly inside Section 02 above.
            </p>
          ) : (
            <div className="space-y-4">
              {coGuests.map((cg, idx) => (
                <div
                  key={idx}
                  className="p-4 border border-hairline bg-mist/40 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-display text-[10px] font-medium uppercase tracking-[0.14em] text-brass-dark">
                      Guest {idx + 2}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveCoGuest(idx)}
                      className="inline-flex items-center gap-1 text-[10.5px] text-muted-ink hover:text-[#991b1b] cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Remove</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                    <div className="sm:col-span-5 space-y-1">
                      <Label>Full Name</Label>
                      <Input
                        value={cg.full_name}
                        placeholder="Guest full name"
                        onChange={(e) =>
                          setCoGuests((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, full_name: e.target.value } : item
                            )
                          )
                        }
                      />
                    </div>
                    <div className="sm:col-span-2 space-y-1">
                      <Label>Age</Label>
                      <Input
                        type="number"
                        min={0}
                        max={120}
                        value={cg.age}
                        placeholder="28"
                        onChange={(e) =>
                          setCoGuests((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, age: e.target.value } : item
                            )
                          )
                        }
                      />
                    </div>
                    <div className="sm:col-span-3 space-y-1">
                      <Label>ID Type</Label>
                      <Select
                        value={cg.id_type}
                        onValueChange={(v) =>
                          setCoGuests((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, id_type: v as IdDocumentType } : item
                            )
                          )
                        }
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {Object.entries(ID_TYPE_LABELS).map(([k, label]) => (
                            <SelectItem key={k} value={k}>
                              {label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="sm:col-span-2 space-y-1">
                      <Label>Last 4</Label>
                      <Input
                        maxLength={4}
                        placeholder="1234"
                        value={cg.id_last4}
                        onChange={(e) =>
                          setCoGuests((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? { ...item, id_last4: e.target.value.replace(/\D/g, "") }
                                : item
                            )
                          )
                        }
                      />
                    </div>
                  </div>

                  {/* Per-guest multi-ID upload */}
                  <div className="space-y-2 pt-1">
                    <label
                      htmlFor={`cg-id-${idx}`}
                      className="flex cursor-pointer items-center justify-between border border-dashed border-obsidian/30 bg-canvas px-3.5 py-2.5 hover:border-obsidian transition-colors text-xs"
                    >
                      <span className="inline-flex items-center gap-2 text-slate-ink truncate">
                        <Upload className="h-3.5 w-3.5 text-brass shrink-0" />
                        <span>
                          {cg.files.length === 0
                            ? "Upload this guest's ID document(s) (front/back)"
                            : `Add more ID files (${cg.files.length} attached)`}
                        </span>
                      </span>
                      <span className="font-display text-[9.5px] uppercase tracking-[0.12em] text-obsidian shrink-0 ml-2">
                        {cg.files.length === 0 ? "Browse" : "+ Add"}
                      </span>
                      <input
                        id={`cg-id-${idx}`}
                        type="file"
                        multiple
                        accept="image/*,.pdf"
                        className="hidden"
                        onChange={(e) => {
                          handleCoGuestFilesChange(idx, e.target.files);
                          e.target.value = "";
                        }}
                      />
                    </label>

                    {cg.files.length > 0 && (
                      <ul className="space-y-1">
                        {cg.files.map((item) => (
                          <li
                            key={item.id}
                            className="flex items-center justify-between gap-2 border border-hairline bg-canvas px-3 py-1.5 text-[11.5px]"
                          >
                            <span className="inline-flex items-center gap-2 min-w-0">
                              <FileText className="h-3 w-3 text-brass shrink-0" />
                              <span className="truncate text-obsidian">{item.name}</span>
                              <span className="text-[10px] text-muted-ink shrink-0">
                                {item.sizeLabel}
                              </span>
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setCoGuests((prev) =>
                                  prev.map((row, i) =>
                                    i === idx
                                      ? {
                                          ...row,
                                          files: row.files.filter((f) => f.id !== item.id),
                                        }
                                      : row
                                  )
                                )
                              }
                              className="text-muted-ink hover:text-[#991b1b] cursor-pointer"
                              aria-label={`Remove ${item.name}`}
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="space-y-1.5 pt-2">
            <Label htmlFor="g-notes">Arrival Notes / Special Requests</Label>
            <Textarea
              id="g-notes"
              placeholder="Estimated arrival time, fireplace setup, dietary preferences..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
        </div>

        {/* Caretaker Settlement Option */}
        {mode === "caretaker_assisted" && (
          <div className="border border-obsidian bg-canvas p-6 space-y-4">
            <h3 className="font-display text-xs font-medium uppercase tracking-[0.16em] text-obsidian border-b border-hairline pb-3">
              04 · Front-Desk Settlement Status
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                { id: "upi" as const, label: "Full UPI Paid", icon: Smartphone },
                { id: "cash" as const, label: "Full Cash Paid", icon: Banknote },
                { id: "pending" as const, label: "Mark Unpaid", icon: CreditCard },
              ].map((opt) => {
                const Icon = opt.icon;
                const active = posSettlement === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setPosSettlement(opt.id)}
                    className={`flex items-center justify-center gap-2 border p-3.5 font-display text-[10.5px] uppercase tracking-[0.13em] transition-colors cursor-pointer ${
                      active
                        ? "border-obsidian bg-obsidian text-white"
                        : "border-hairline bg-mist text-obsidian hover:border-obsidian"
                    }`}
                  >
                    <Icon className={`h-4 w-4 ${active ? "text-brass" : ""}`} />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
            {posSettlement === "upi" && (
              <div className="space-y-1.5">
                <Label htmlFor="pos-utr">UPI Reference / UTR (Optional)</Label>
                <Input
                  id="pos-utr"
                  placeholder="e.g. UTR-435512908812"
                  value={upiRef}
                  onChange={(e) => setUpiRef(e.target.value)}
                />
              </div>
            )}
          </div>
        )}

        {errorMsg && (
          <div className="border border-[#991b1b] bg-[#fdf2f2] p-4 flex items-start gap-3 text-xs text-[#991b1b]">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}
      </div>

      {/* Right Sticky Summary Column */}
      <aside className="lg:col-span-4 lg:sticky lg:top-24 border border-obsidian bg-canvas">
        <div className="relative aspect-[16/10] w-full overflow-hidden border-b border-hairline bg-mist">
          <Image
            src={
              isWholeVilla
                ? "/images/hero-exterior.jpg"
                : selectedRooms[0]?.photos[0] || "/images/room-shelter.jpg"
            }
            alt={isWholeVilla ? "Whole Villa" : selectedRooms[0]?.name || "Suite"}
            fill
            sizes="(max-width: 1024px) 100vw, 33vw"
            className="object-cover"
          />
          <div className="absolute bottom-3 left-3 right-3 room-overlay-strip px-3 py-1.5 text-[10px] font-display uppercase tracking-[0.12em] text-white truncate">
            {isWholeVilla
              ? `Whole Villa · All ${activeRooms.length} Suites`
              : `${selectedRooms.length} Suite${selectedRooms.length > 1 ? "s" : ""}: ${selectedRooms.map((r) => r.name).join(" + ")}`}
          </div>
        </div>

        <div className="p-6 space-y-5">
          <div className="space-y-1">
            <p className="font-display text-[10px] uppercase tracking-[0.16em] text-brass-dark font-medium">
              Reservation Summary
            </p>
            <h4 className="font-display text-sm font-medium uppercase tracking-[0.12em] text-obsidian">
              {isWholeVilla
                ? "Private Whole Villa Buyout"
                : selectedRooms.map((r) => r.name).join(" · ")}
            </h4>
            <p className="text-[11px] text-muted-ink">
              Max capacity: {maxCapacity} guests
            </p>
          </div>

          <div className="space-y-2.5 border-y border-hairline py-4 text-xs tabular-nums">
            <div className="flex justify-between text-slate-ink">
              <span>
                {formatINR(nightlyTotal)}/night × {nights} night{nights === 1 ? "" : "s"}
              </span>
              <span className="text-obsidian">{formatINR(pricing.subtotal)}</span>
            </div>
            <div className="flex justify-between text-slate-ink">
              <span>GST ({property.gst_rate}%)</span>
              <span className="text-obsidian">{formatINR(pricing.gst)}</span>
            </div>
            <div className="flex justify-between pt-2.5 border-t border-hairline font-medium text-sm">
              <span className="font-display text-[11px] uppercase tracking-[0.12em] text-obsidian">
                Total Stay Value
              </span>
              <span className="font-display text-sm text-obsidian font-semibold">
                {formatINR(pricing.total)}
              </span>
            </div>

            {mode === "online" && (
              <>
                <div className="flex justify-between items-center bg-brass-soft border border-brass/40 p-3 mt-2">
                  <div>
                    <p className="font-display text-[10px] uppercase tracking-[0.12em] font-semibold text-obsidian">
                      Due Now ({property.online_deposit_percent}% Compulsory)
                    </p>
                    <p className="text-[10.5px] text-slate-ink">Online booking deposit</p>
                  </div>
                  <span className="font-display text-lg font-semibold text-brass-dark">
                    {formatINR(pricing.depositAmount)}
                  </span>
                </div>
                <div className="flex justify-between text-[11.5px] text-muted-ink pt-1">
                  <span>Remaining {100 - property.online_deposit_percent}% due at check-in</span>
                  <span className="text-obsidian font-medium">
                    {formatINR(pricing.balanceDue)}
                  </span>
                </div>
              </>
            )}
          </div>

          {mode === "online" && (
            <label className="flex items-start gap-2.5 text-[11px] text-slate-ink cursor-pointer">
              <input
                type="checkbox"
                checked={depositAccepted}
                onChange={(e) => setDepositAccepted(e.target.checked)}
                className="h-4 w-4 accent-obsidian mt-0.5 shrink-0"
              />
              <span>
                I understand the <strong>{property.online_deposit_percent}% booking deposit</strong> is compulsory to lock my dates online, with the remaining balance due upon arrival.
              </span>
            </label>
          )}

          <Button
            type="submit"
            size="lg"
            variant={mode === "online" ? "brass" : "default"}
            className="w-full"
            disabled={submitting || !isAvailable || nights <= 0 || (mode === "online" && !depositAccepted)}
          >
            {submitting
              ? "Processing..."
              : mode === "online"
                ? `Pay ${formatINR(pricing.depositAmount)} Deposit (20%)`
                : mode === "walkin_qr"
                  ? "Submit Check-In & Pay at Desk"
                  : posSettlement === "pending"
                    ? "Register Unpaid Walk-In"
                    : `Complete & Mark ${posSettlement.toUpperCase()} Paid`}
          </Button>
        </div>
      </aside>
    </form>
  );
}
