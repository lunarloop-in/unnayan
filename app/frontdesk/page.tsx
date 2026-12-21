"use client";

import { useState, useMemo, useSyncExternalStore } from "react";
import Link from "next/link";
import { QRCodeSVG } from "qrcode.react";
import {
  QrCode,
  Printer,
  Copy,
  Check,
  Smartphone,
  Banknote,
  LogIn,
  LogOut,
  UserPlus,
  ExternalLink,
  BedDouble,
  Clock,
  Lock,
  Delete,
  ArrowLeft,
} from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import { StaffShell } from "@/components/staff-shell";
import { BookingCheckinForm } from "@/components/booking-checkin-form";
import {
  BookingStatusBadge,
  PaymentStatusBadge,
  SourceLabel,
} from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input, Label } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { useHomestay } from "@/lib/store-context";
import { formatDayMonth, formatINR } from "@/lib/utils";
import type { BookingRecord, PaymentMethod } from "@/lib/types";

const TODAY = "2026-12-21";
const SESSION_KEY = "unnayan_frontdesk_pin_unlocked";

export default function FrontDeskPage() {
  const {
    property,
    rooms,
    bookings,
    updateBookingStatus,
    recordFullPayment,
  } = useHomestay();

  const [unlocked, setUnlocked] = useState(false);
  const storedUnlock = useSyncExternalStore(
    () => () => {},
    () => window.sessionStorage.getItem(SESSION_KEY) === "1",
    () => false
  );
  const isAuthorized = unlocked || storedUnlock;

  const [pinInput, setPinInput] = useState("");
  const [pinError, setPinError] = useState<string | null>(null);

  const origin = useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => "https://unnayanhomes.com"
  );
  const [copied, setCopied] = useState(false);
  const [activeTab, setActiveTab] = useState("desk");
  const [settleTarget, setSettleTarget] = useState<BookingRecord | null>(null);
  const [settleMethod, setSettleMethod] = useState<PaymentMethod>("upi");
  const [settleRef, setSettleRef] = useState("");
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const checkinUrl = `${origin}/checkin`;

  const tryUnlock = (candidate: string) => {
    const expected = property.caretaker_pin || "1234";
    if (candidate === expected) {
      window.sessionStorage.setItem(SESSION_KEY, "1");
      setUnlocked(true);
      setPinError(null);
      setPinInput("");
    } else {
      setPinError("Incorrect caretaker PIN. Please try again.");
      setPinInput("");
    }
  };

  const handleDigit = (digit: string) => {
    setPinError(null);
    if (pinInput.length >= 4) return;
    const next = pinInput + digit;
    setPinInput(next);
    if (next.length === 4) {
      setTimeout(() => tryUnlock(next), 120);
    }
  };

  const handleLock = () => {
    window.sessionStorage.removeItem(SESSION_KEY);
    setUnlocked(false);
    setPinInput("");
    // force a quick refresh state via sessionStorage cleared + local unlocked false
    window.location.reload();
  };

  const flash = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3500);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(checkinUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  const activeBookings = useMemo(
    () => bookings.filter((b) => b.status !== "cancelled" && b.status !== "checked_out"),
    [bookings]
  );

  const balanceDueBookings = useMemo(
    () =>
      activeBookings.filter(
        (b) => b.payment_status !== "paid" && (b.balance_due > 0 || b.total_amount > 0)
      ),
    [activeBookings]
  );

  const roomStatusCards = useMemo(() => {
    return rooms
      .filter((r) => r.is_active)
      .sort((a, b) => a.display_order - b.display_order)
      .map((room) => {
        const current = activeBookings.find((b) => {
          const ids = b.room_ids && b.room_ids.length > 0 ? b.room_ids : [b.room_id];
          return ids.includes(room.id) && b.status === "checked_in";
        });
        const upcoming = activeBookings.find((b) => {
          const ids = b.room_ids && b.room_ids.length > 0 ? b.room_ids : [b.room_id];
          return (
            ids.includes(room.id) &&
            (b.status === "confirmed" || b.status === "pending") &&
            b.check_in <= TODAY &&
            b.check_out > TODAY
          );
        });
        return { room, current, upcoming };
      });
  }, [rooms, activeBookings]);

  // PIN GATE SCREEN — Caretaker Limited Access Only
  if (!isAuthorized) {
    return (
      <div className="min-h-screen bg-obsidian text-white flex flex-col items-center justify-center p-6">
        <div className="w-full max-w-sm border border-white/15 bg-[#141413] p-8 space-y-7">
          <div className="flex flex-col items-center text-center space-y-3">
            <BrandMark variant="light" />
            <div className="h-px w-12 bg-brass mt-2" />
            <h1 className="font-display text-lg font-light uppercase tracking-[0.16em] text-white">
              Caretaker Front Desk
            </h1>
            <p className="text-xs text-white/60 leading-relaxed">
              Enter the 4-digit caretaker PIN to access today’s arrivals,
              check-ins, and balance collections.
            </p>
          </div>

          {/* 4-dot PIN display */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              tryUnlock(pinInput);
            }}
            className="space-y-5"
          >
            <div className="flex items-center justify-center gap-4">
              {[0, 1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  className={`h-11 w-11 border flex items-center justify-center text-lg font-display ${
                    pinInput.length > idx
                      ? "border-brass bg-brass/15 text-brass"
                      : "border-white/25 bg-black/30 text-white/30"
                  }`}
                >
                  {pinInput.length > idx ? "●" : ""}
                </div>
              ))}
            </div>

            {pinError && (
              <p className="text-center text-xs text-[#fca5a5] border border-[#991b1b] bg-[#991b1b]/20 px-3 py-2">
                {pinError}
              </p>
            )}

            {/* Touch Keypad for Front-Desk Tablet */}
            <div className="grid grid-cols-3 gap-2.5">
              {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => handleDigit(d)}
                  className="h-12 border border-white/15 bg-white/5 font-display text-base text-white hover:border-brass hover:bg-white/10 transition-colors cursor-pointer"
                >
                  {d}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setPinInput((p) => p.slice(0, -1))}
                className="h-12 border border-white/15 bg-white/5 flex items-center justify-center text-white/70 hover:text-white cursor-pointer"
                aria-label="Backspace"
              >
                <Delete className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => handleDigit("0")}
                className="h-12 border border-white/15 bg-white/5 font-display text-base text-white hover:border-brass hover:bg-white/10 transition-colors cursor-pointer"
              >
                0
              </button>
              <button
                type="submit"
                className="h-12 border border-brass bg-brass font-display text-[11px] font-semibold uppercase tracking-[0.14em] text-obsidian hover:bg-white hover:border-white transition-colors cursor-pointer"
              >
                Enter
              </button>
            </div>
          </form>

          <div className="pt-2 border-t border-white/10 text-center">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 font-display text-[10px] uppercase tracking-[0.14em] text-white/55 hover:text-white"
            >
              <ArrowLeft className="h-3 w-3" />
              Return to Unnayan Homes
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const confirmSettlement = () => {
    if (!settleTarget) return;
    const due =
      settleTarget.balance_due > 0
        ? settleTarget.balance_due
        : settleTarget.total_amount;
    recordFullPayment(
      settleTarget.id,
      settleMethod,
      settleRef.trim() || undefined,
      "Caretaker Front Desk"
    );
    flash(
      `${settleTarget.booking_code}: ${formatINR(due)} collected (${settleMethod.toUpperCase()}) — booking fully settled.`
    );
    setSettleTarget(null);
    setSettleRef("");
  };

  return (
    <StaffShell
      title="Front Desk Operations"
      subtitle="Caretaker shift workspace — today's rooms, walk-in QR check-in, and remaining balance collection (UPI / Cash). Monthly ledger and room pricing are owner-only."
      activeRole="caretaker"
      userName="Caretaker Shift"
      onLock={handleLock}
      lockLabel="Lock Desk"
      headerActions={
        <>
          <Button variant="outline" size="sm" onClick={() => window.print()}>
            <Printer className="h-3.5 w-3.5" />
            <span>Print QR Standee</span>
          </Button>
          <Button size="sm" onClick={() => setActiveTab("assisted")}>
            <UserPlus className="h-3.5 w-3.5" />
            <span>Assisted Walk-In</span>
          </Button>
        </>
      }
    >
      {toastMsg && (
        <div className="mb-5 border border-[#2f5d42] bg-[#edf5f0] px-4 py-3 text-xs text-[#1e462f] flex items-center justify-between no-print">
          <span>{toastMsg}</span>
          <button
            type="button"
            onClick={() => setToastMsg(null)}
            className="text-[10px] font-display uppercase tracking-[0.12em] underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      <Tabs value={activeTab} onValueChange={setActiveTab} className="no-print">
        <TabsList>
          <TabsTrigger value="desk">
            <BedDouble className="h-3.5 w-3.5" />
            <span>Rooms Status ({rooms.filter((r) => r.is_active).length})</span>
          </TabsTrigger>
          <TabsTrigger value="balances">
            <Clock className="h-3.5 w-3.5" />
            <span>Balance Due ({balanceDueBookings.length})</span>
          </TabsTrigger>
          <TabsTrigger value="assisted">
            <UserPlus className="h-3.5 w-3.5" />
            <span>Assisted Check-In</span>
          </TabsTrigger>
        </TabsList>

        {/* Tab 1: QR Standee + Room Occupancy */}
        <TabsContent value="desk">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <Card className="lg:col-span-4 border-obsidian bg-canvas">
              <CardHeader className="bg-obsidian text-white border-obsidian">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-white flex items-center gap-2">
                    <QrCode className="h-4 w-4 text-brass" />
                    <span>Walk-In Guest QR</span>
                  </CardTitle>
                  <Badge variant="brass" className="bg-white/10 text-brass border-brass/50">
                    Scan Desk
                  </Badge>
                </div>
                <CardDescription className="text-white/70">
                  Walk-in guests scan to submit ID details before desk payment.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col items-center text-center space-y-5 p-7">
                <div className="border-2 border-obsidian p-4 bg-white">
                  <QRCodeSVG
                    value={checkinUrl}
                    size={196}
                    level="H"
                    fgColor="#0D0D0D"
                    bgColor="#FFFFFF"
                  />
                </div>
                <div className="space-y-1">
                  <p className="font-display text-xs font-medium uppercase tracking-[0.14em] text-obsidian">
                    {property.name}
                  </p>
                  <p className="text-[11px] text-muted-ink">
                    UPI: <span className="text-obsidian font-medium">{property.upi_id}</span>
                  </p>
                  <p className="text-[11px] text-muted-ink break-all pt-1">
                    {checkinUrl}
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-2.5 w-full">
                  <Button variant="outline" size="sm" onClick={handleCopy}>
                    {copied ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>Copy Link</span>
                      </>
                    )}
                  </Button>
                  <Button asChild size="sm">
                    <Link href="/checkin" target="_blank">
                      <span>Open Form</span>
                      <ExternalLink className="h-3 w-3" />
                    </Link>
                  </Button>
                </div>
              </CardContent>
            </Card>

            <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {roomStatusCards.map(({ room, current, upcoming }) => {
                const occupant = current || upcoming;
                const due = occupant
                  ? occupant.balance_due > 0
                    ? occupant.balance_due
                    : occupant.total_amount
                  : 0;
                const stateLabel = current
                  ? "Occupied"
                  : upcoming
                    ? upcoming.status === "pending"
                      ? "QR Pending"
                      : "Arriving Today"
                    : "Vacant · Ready";

                return (
                  <Card
                    key={room.id}
                    className={
                      current
                        ? "border-obsidian"
                        : upcoming
                          ? "border-brass"
                          : "border-hairline"
                    }
                  >
                    <CardContent className="p-5 space-y-4">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-display text-[10px] uppercase tracking-[0.14em] text-muted-ink">
                            Room {room.room_number} · {room.category}
                          </p>
                          <h3 className="font-display text-sm font-medium uppercase tracking-[0.12em] text-obsidian mt-0.5">
                            {room.name}
                          </h3>
                        </div>
                        <Badge
                          variant={
                            current ? "success" : upcoming ? "warning" : "mist"
                          }
                        >
                          {stateLabel}
                        </Badge>
                      </div>

                      {occupant ? (
                        <div className="border-t border-hairline pt-3 space-y-3">
                          <div className="flex items-center justify-between text-xs gap-2">
                            <div className="min-w-0">
                              <p className="font-medium text-obsidian truncate">
                                {occupant.primary_guest_name}
                              </p>
                              <p className="text-[11px] text-muted-ink tabular-nums">
                                {formatDayMonth(occupant.check_in)} →{" "}
                                {formatDayMonth(occupant.check_out)} ·{" "}
                                {SourceLabel(occupant.source)}
                              </p>
                            </div>
                            <PaymentStatusBadge status={occupant.payment_status} />
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            {occupant.payment_status !== "paid" && (
                              <Button
                                size="sm"
                                variant="brass"
                                onClick={() => {
                                  setSettleTarget(occupant);
                                  setSettleMethod("upi");
                                }}
                              >
                                <span>Collect {formatINR(due)}</span>
                              </Button>
                            )}
                            {occupant.status !== "checked_in" && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  updateBookingStatus(occupant.id, "checked_in");
                                  flash(`${occupant.primary_guest_name} checked into ${room.name}.`);
                                }}
                              >
                                <LogIn className="h-3 w-3" />
                                <span>Check In</span>
                              </Button>
                            )}
                            {occupant.status === "checked_in" && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  updateBookingStatus(occupant.id, "checked_out");
                                  flash(`${occupant.primary_guest_name} checked out.`);
                                }}
                              >
                                <LogOut className="h-3 w-3" />
                                <span>Check Out</span>
                              </Button>
                            )}
                          </div>
                        </div>
                      ) : (
                        <div className="border-t border-hairline pt-3 flex items-center justify-between">
                          <span className="text-xs text-muted-ink">
                            Ready for next arrival · Max {room.max_guests} guests
                          </span>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setActiveTab("assisted")}
                          >
                            Walk-In
                          </Button>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </div>
        </TabsContent>

        {/* Tab 2: Remaining 80% Balance & Unpaid Walk-Ins */}
        <TabsContent value="balances">
          <Card>
            <CardHeader>
              <CardTitle>Pending Balances at Reception</CardTitle>
              <CardDescription>
                Collect the remaining 80% check-in balance (for online bookings)
                or full stay amount (for walk-ins) via UPI or Cash.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              {balanceDueBookings.length === 0 ? (
                <div className="p-12 text-center text-xs text-muted-ink">
                  All active reservations are fully settled.
                </div>
              ) : (
                <div className="divide-y divide-hairline">
                  {balanceDueBookings.map((b) => {
                    const due = b.balance_due > 0 ? b.balance_due : b.total_amount;
                    return (
                      <div
                        key={b.id}
                        className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-display text-xs font-semibold tracking-[0.1em] text-obsidian tabular-nums">
                              {b.booking_code}
                            </span>
                            <BookingStatusBadge status={b.status} />
                            <PaymentStatusBadge status={b.payment_status} />
                          </div>
                          <p className="text-sm font-medium text-obsidian">
                            {b.primary_guest_name}{" "}
                            <span className="text-xs font-normal text-muted-ink">
                              · {b.room_name} ({formatDayMonth(b.check_in)} –{" "}
                              {formatDayMonth(b.check_out)})
                            </span>
                          </p>
                          <p className="text-[11px] text-muted-ink tabular-nums">
                            {b.paid_amount > 0
                              ? `Online 20% deposit paid: ${formatINR(b.paid_amount)} · Balance due: ${formatINR(due)}`
                              : `Walk-in full amount due: ${formatINR(due)}`}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5">
                          <span className="font-display text-base font-medium text-brass-dark tabular-nums mr-1">
                            {formatINR(due)}
                          </span>
                          <Button
                            size="sm"
                            onClick={() => {
                              setSettleTarget(b);
                              setSettleMethod("upi");
                            }}
                          >
                            <Smartphone className="h-3.5 w-3.5" />
                            <span>Collect UPI</span>
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setSettleTarget(b);
                              setSettleMethod("cash");
                            }}
                          >
                            <Banknote className="h-3.5 w-3.5" />
                            <span>Collect Cash</span>
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab 3: Caretaker Assisted Entry */}
        <TabsContent value="assisted">
          <BookingCheckinForm
            mode="caretaker_assisted"
            initialCheckIn={TODAY}
            initialCheckOut="2026-12-23"
            onSuccess={(bk) => {
              flash(`Walk-in ${bk.booking_code} registered for ${bk.primary_guest_name}.`);
              setActiveTab("desk");
            }}
          />
        </TabsContent>
      </Tabs>

      {/* Printable QR Standee */}
      <div className="hidden print:flex flex-col items-center justify-center min-h-[85vh] text-center p-12 border-4 border-obsidian bg-white space-y-6">
        <p className="font-display text-xs uppercase tracking-[0.26em] text-brass-dark">
          Welcome To
        </p>
        <h1 className="font-display text-4xl font-light uppercase tracking-[0.18em] text-obsidian">
          {property.name}
        </h1>
        <p className="text-sm text-slate-ink max-w-md">
          Scan below to complete your guest check-in & ID upload at reception.
        </p>
        <div className="border-2 border-obsidian p-6">
          <QRCodeSVG value={checkinUrl} size={280} level="H" />
        </div>
        <p className="font-display text-sm uppercase tracking-[0.14em] text-obsidian">
          UPI: {property.upi_id}
        </p>
      </div>

      {/* Collect Balance Modal */}
      <Dialog
        open={Boolean(settleTarget)}
        onOpenChange={(open) => !open && setSettleTarget(null)}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Collect Check-In Balance</DialogTitle>
            <DialogDescription>
              {settleTarget?.booking_code} · {settleTarget?.primary_guest_name} (
              {settleTarget?.room_name})
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="border border-hairline bg-mist p-4 flex items-center justify-between">
              <span className="font-display text-[10.5px] uppercase tracking-[0.14em] text-slate-ink">
                {settleTarget && settleTarget.paid_amount > 0
                  ? "Remaining 80% Balance"
                  : "Full Walk-In Amount"}
              </span>
              <span className="font-display text-xl font-semibold text-brass-dark tabular-nums">
                {formatINR(
                  settleTarget
                    ? settleTarget.balance_due > 0
                      ? settleTarget.balance_due
                      : settleTarget.total_amount
                    : 0
                )}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {(["upi", "cash"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setSettleMethod(m)}
                  className={`flex items-center justify-center gap-2 border p-3 font-display text-[11px] uppercase tracking-[0.14em] cursor-pointer ${
                    settleMethod === m
                      ? "border-obsidian bg-obsidian text-white"
                      : "border-hairline bg-canvas text-obsidian"
                  }`}
                >
                  {m === "upi" ? (
                    <Smartphone className="h-3.5 w-3.5" />
                  ) : (
                    <Banknote className="h-3.5 w-3.5" />
                  )}
                  <span>{m.toUpperCase()}</span>
                </button>
              ))}
            </div>

            {settleMethod === "upi" && (
              <div className="space-y-1.5">
                <Label htmlFor="settle-utr">UTR / Transaction Reference (Optional)</Label>
                <Input
                  id="settle-utr"
                  placeholder="e.g. UTR-435512908812"
                  value={settleRef}
                  onChange={(e) => setSettleRef(e.target.value)}
                />
              </div>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setSettleTarget(null)}>
              Cancel
            </Button>
            <Button onClick={confirmSettlement}>
              Mark {settleMethod.toUpperCase()} Received
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Subtle lock helper icon unused guard */}
      <span className="hidden"><Lock /></span>
    </StaffShell>
  );
}
