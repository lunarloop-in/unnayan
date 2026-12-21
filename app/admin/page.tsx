"use client";

import { useState, useMemo, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  CalendarDays,
  Users,
  BedDouble,
  Webhook,
  CreditCard,
  Search,
  Send,
  Plus,
  Edit3,
  Trash2,
  Eye,
  Lock,
  CheckCircle2,
  LogIn,
  LogOut,
  RotateCcw,
  Download,
  Printer,
  ShieldCheck,
  ArrowLeft,
  Sliders,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";
import { BrandMark } from "@/components/brand-mark";
import { StaffShell } from "@/components/staff-shell";
import {
  BookingStatusBadge,
  PaymentStatusBadge,
  SourceLabel,
  MethodLabel,
} from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input, Label, Textarea } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { useHomestay } from "@/lib/store-context";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { formatDayMonth, formatINR, formatShortDate } from "@/lib/utils";
import type { BookingRecord, PaymentRecord, RoomRecord } from "@/lib/types";

const CALENDAR_DAYS = [
  "2026-12-18",
  "2026-12-19",
  "2026-12-20",
  "2026-12-21",
  "2026-12-22",
  "2026-12-23",
  "2026-12-24",
  "2026-12-25",
  "2026-12-26",
  "2026-12-27",
  "2026-12-28",
  "2026-12-29",
];
const TODAY = "2026-12-21";
const OWNER_SESSION_KEY = "unnayan_owner_admin_email";
const ALLOWED_OWNER_EMAIL = "lunarloop.in@gmail.com";

export default function AdminPage() {
  const {
    property,
    rooms,
    bookings,
    payments,
    webhookLogs,
    updateBookingStatus,
    recordFullPayment,
    saveRoom,
    deleteRoom,
    toggleRoomActive,
    triggerWebhook,
    updatePropertySettings,
    resetDemoData,
  } = useHomestay();

  const [authEmailLocal, setAuthEmailLocal] = useState<string | null>(null);
  const storedOwnerEmail = useSyncExternalStore(
    () => () => {},
    () => window.sessionStorage.getItem(OWNER_SESSION_KEY),
    () => null
  );
  const isOwnerAuthorized =
    (authEmailLocal ?? storedOwnerEmail)?.toLowerCase() === ALLOWED_OWNER_EMAIL;

  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginLoading, setLoginLoading] = useState(false);

  const [adminTab, setAdminTab] = useState("calendar");
  const [search, setSearch] = useState("");
  const [ledgerFilter, setLedgerFilter] = useState("all");
  const [selectedBooking, setSelectedBooking] = useState<BookingRecord | null>(null);
  const [receiptTarget, setReceiptTarget] = useState<PaymentRecord | null>(null);

  const [roomDialogOpen, setRoomDialogOpen] = useState(false);
  const [editingRoom, setEditingRoom] = useState<RoomRecord | null>(null);
  const [roomForm, setRoomForm] = useState({
    name: "",
    room_number: "",
    category: "Suite",
    price_per_night: "6000",
    max_guests: "2",
    short_description: "",
    description: "",
    size_sqft: "450",
    bed_config: "1 Queen Bed",
    amenities: "High-Speed Wi-Fi, Breakfast Included, Forest View",
  });
  const [sendingTest, setSendingTest] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const flash = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 3500);
  };

  const handleOwnerSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    const normalized = loginEmail.trim().toLowerCase();

    if (normalized !== ALLOWED_OWNER_EMAIL) {
      setLoginError(
        "Access denied. This email address is not authorized to open the Owner Admin panel."
      );
      return;
    }

    setLoginLoading(true);
    try {
      if (isSupabaseConfigured()) {
        const supabase = createClient();
        const { data, error } = await supabase.auth.signInWithPassword({
          email: normalized,
          password: loginPassword,
        });
        if (error) {
          setLoginError(error.message);
          setLoginLoading(false);
          return;
        }
        if (data.user?.email?.toLowerCase() !== ALLOWED_OWNER_EMAIL) {
          await supabase.auth.signOut();
          setLoginError("Unauthorized Gmail account.");
          setLoginLoading(false);
          return;
        }
      }

      window.sessionStorage.setItem(OWNER_SESSION_KEY, normalized);
      setAuthEmailLocal(normalized);
    } catch {
      setLoginError("Authentication failed. Please try again.");
    } finally {
      setLoginLoading(false);
    }
  };

  const handleLockAdmin = () => {
    window.sessionStorage.removeItem(OWNER_SESSION_KEY);
    setAuthEmailLocal(null);
    window.location.reload();
  };

  // Ledger Calculations
  const totals = useMemo(() => {
    const online = payments
      .filter((p) => p.method === "razorpay" || p.method === "phonepe")
      .reduce((acc, p) => acc + p.amount, 0);
    const upi = payments
      .filter((p) => p.method === "upi")
      .reduce((acc, p) => acc + p.amount, 0);
    const cash = payments
      .filter((p) => p.method === "cash")
      .reduce((acc, p) => acc + p.amount, 0);
    const pendingBalance = bookings
      .filter((b) => b.status !== "cancelled" && b.payment_status !== "paid")
      .reduce((acc, b) => acc + (b.balance_due > 0 ? b.balance_due : b.total_amount), 0);
    return {
      online,
      upi,
      cash,
      combined: online + upi + cash,
      pendingBalance,
    };
  }, [payments, bookings]);

  const chartData = [
    { channel: "Razorpay", amount: totals.online },
    { channel: "Desk UPI", amount: totals.upi },
    { channel: "Desk Cash", amount: totals.cash },
  ];

  const filteredPayments = useMemo(() => {
    if (ledgerFilter === "all") return payments;
    return payments.filter((p) => p.method === ledgerFilter);
  }, [payments, ledgerFilter]);

  const filteredBookings = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bookings.filter((b) => {
      if (!q) return true;
      return (
        b.primary_guest_name.toLowerCase().includes(q) ||
        b.booking_code.toLowerCase().includes(q) ||
        (b.room_name ?? "").toLowerCase().includes(q) ||
        b.primary_guest_phone.toLowerCase().includes(q)
      );
    });
  }, [bookings, search]);

  const openRoomEditor = (room?: RoomRecord) => {
    if (room) {
      setEditingRoom(room);
      setRoomForm({
        name: room.name,
        room_number: room.room_number ?? "",
        category: room.category,
        price_per_night: String(room.price_per_night),
        max_guests: String(room.max_guests),
        short_description: room.short_description,
        description: room.description,
        size_sqft: String(room.size_sqft ?? 450),
        bed_config: room.bed_config ?? "1 Queen Bed",
        amenities: room.amenities.join(", "),
      });
    } else {
      setEditingRoom(null);
      setRoomForm({
        name: "",
        room_number: "",
        category: "Suite",
        price_per_night: "6200",
        max_guests: "2",
        short_description: "",
        description: "",
        size_sqft: "460",
        bed_config: "1 King Bed",
        amenities: "High-Speed Wi-Fi, Breakfast Included, Forest View",
      });
    }
    setRoomDialogOpen(true);
  };

  const handleSaveRoom = (e: React.FormEvent) => {
    e.preventDefault();
    const slug = roomForm.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");
    const amenities = roomForm.amenities
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    saveRoom({
      id: editingRoom?.id,
      name: roomForm.name,
      slug: slug || `room-${Date.now()}`,
      room_number: roomForm.room_number || null,
      category: roomForm.category,
      short_description: roomForm.short_description || "Minimalist architectural suite.",
      description:
        roomForm.description ||
        roomForm.short_description ||
        "Designed for calm forest stays.",
      price_per_night: Number(roomForm.price_per_night) || 5000,
      max_guests: Number(roomForm.max_guests) || 2,
      size_sqft: Number(roomForm.size_sqft) || null,
      bed_config: roomForm.bed_config || null,
      amenities: amenities.length > 0 ? amenities : ["High-Speed Wi-Fi"],
      photos: editingRoom?.photos ?? ["/images/room-canopy.jpg"],
      is_featured: editingRoom?.is_featured ?? false,
      display_order: editingRoom?.display_order ?? rooms.length + 1,
      is_active: editingRoom?.is_active ?? true,
    });
    setRoomDialogOpen(false);
    flash(`Suite "${roomForm.name}" saved — live on /rooms and /reserve.`);
  };

  const handleExportCsv = () => {
    const header = "Booking Code,Guest,Room,Method,Reference,Amount (INR),Status,Date\n";
    const rows = filteredPayments
      .map((p) =>
        [
          p.booking_code ?? "",
          `"${p.guest_name ?? ""}"`,
          `"${p.room_name ?? ""}"`,
          p.method,
          p.reference_no ?? "",
          p.amount,
          p.status,
          p.created_at.slice(0, 10),
        ].join(",")
      )
      .join("\n");
    const blob = new Blob([header + rows], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `unnayan-ledger-${TODAY}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // STRICT OWNER GMAIL GATE (lunarloop.in@gmail.com ONLY)
  if (!isOwnerAuthorized) {
    return (
      <div className="min-h-screen bg-obsidian text-white flex flex-col items-center justify-center p-6">
        <div className="w-full max-w-md border border-white/15 bg-[#141413] p-8 sm:p-10 space-y-6">
          <div className="flex flex-col items-center text-center space-y-3">
            <BrandMark variant="light" />
            <div className="h-px w-12 bg-brass mt-2" />
            <h1 className="font-display text-lg font-light uppercase tracking-[0.16em] text-white">
              Owner Admin Portal
            </h1>
            <p className="text-xs text-white/65 leading-relaxed">
              Restricted exclusively to the authorized property owner account.
              Full control over rooms, pricing, whole-villa rates, ledger, and
              automations.
            </p>
          </div>

          <form onSubmit={handleOwnerSignIn} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="owner-email" className="text-white/75">
                Owner Gmail Address
              </Label>
              <Input
                id="owner-email"
                type="email"
                required
                placeholder="you@gmail.com"
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                className="bg-black/40 border-white/20 text-white placeholder:text-white/35 focus-visible:border-brass"
              />
            </div>

            {isSupabaseConfigured() && (
              <div className="space-y-1.5">
                <Label htmlFor="owner-pass" className="text-white/75">
                  Password
                </Label>
                <Input
                  id="owner-pass"
                  type="password"
                  required
                  placeholder="••••••••"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  className="bg-black/40 border-white/20 text-white placeholder:text-white/35 focus-visible:border-brass"
                />
              </div>
            )}

            {loginError && (
              <p className="border border-[#991b1b] bg-[#991b1b]/25 p-3 text-xs text-[#fca5a5]">
                {loginError}
              </p>
            )}

            <Button
              type="submit"
              variant="brass"
              size="lg"
              className="w-full"
              disabled={loginLoading}
            >
              <ShieldCheck className="h-4 w-4" />
              <span>{loginLoading ? "Verifying..." : "Verify Owner Access"}</span>
            </Button>
          </form>

          <div className="pt-3 border-t border-white/10 flex items-center justify-between text-[10px] font-display uppercase tracking-[0.13em] text-white/50">
            <Link href="/" className="inline-flex items-center gap-1 hover:text-white">
              <ArrowLeft className="h-3 w-3" /> Home
            </Link>
            <Link href="/frontdesk" className="hover:text-brass">
              Caretaker Desk →
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <StaffShell
      title="Owner Control Center"
      subtitle="Complete control over Unnayan Homes: live calendar, rooms & pricing, whole-villa rate, 20% deposit policy, caretaker PIN, financial ledger, and n8n webhooks."
      activeRole="owner"
      userName={ALLOWED_OWNER_EMAIL}
      onLock={handleLockAdmin}
      lockLabel="Lock Admin"
      headerActions={
        <>
          <Button variant="outline" size="sm" onClick={resetDemoData}>
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset Demo</span>
          </Button>
          <Button size="sm" onClick={() => openRoomEditor()}>
            <Plus className="h-3.5 w-3.5" />
            <span>Add Room</span>
          </Button>
        </>
      }
    >
      {feedback && (
        <div className="mb-5 border border-[#2f5d42] bg-[#edf5f0] px-4 py-3 text-xs text-[#1e462f]">
          {feedback}
        </div>
      )}

      {/* Owner KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-7">
        <Card className="border-obsidian bg-obsidian text-white">
          <CardContent className="p-5 space-y-1.5">
            <p className="font-display text-[10px] uppercase tracking-[0.16em] text-brass">
              Settled Revenue (MTD)
            </p>
            <p className="font-display text-2xl font-light tabular-nums tracking-[0.06em]">
              {formatINR(totals.combined)}
            </p>
            <p className="text-[11px] text-white/60">Razorpay + Desk UPI/Cash</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5 space-y-1.5">
            <p className="font-display text-[10px] uppercase tracking-[0.16em] text-muted-ink">
              Pending Check-In Balance
            </p>
            <p className="font-display text-2xl font-light text-brass-dark tabular-nums">
              {formatINR(totals.pendingBalance)}
            </p>
            <p className="text-[11px] text-muted-ink">Remaining 80% + walk-ins</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5 space-y-1.5">
            <p className="font-display text-[10px] uppercase tracking-[0.16em] text-muted-ink">
              Whole Villa Rate
            </p>
            <p className="font-display text-2xl font-light text-obsidian tabular-nums">
              {formatINR(property.whole_villa_price)}
            </p>
            <p className="text-[11px] text-muted-ink">
              {rooms.filter((r) => r.is_active).length} active suites
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5 space-y-1.5">
            <p className="font-display text-[10px] uppercase tracking-[0.16em] text-muted-ink">
              Compulsory Deposit
            </p>
            <p className="font-display text-2xl font-light text-obsidian tabular-nums">
              {property.online_deposit_percent}%
            </p>
            <p className="text-[11px] text-muted-ink">
              Caretaker PIN: {property.caretaker_pin}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Owner Tabs — includes LEDGER exclusively here! */}
      <Tabs value={adminTab} onValueChange={setAdminTab}>
        <TabsList>
          <TabsTrigger value="calendar">
            <CalendarDays className="h-3.5 w-3.5" />
            <span>Calendar</span>
          </TabsTrigger>
          <TabsTrigger value="guests">
            <Users className="h-3.5 w-3.5" />
            <span>Guest Registry</span>
          </TabsTrigger>
          <TabsTrigger value="ledger">
            <CreditCard className="h-3.5 w-3.5" />
            <span>Payments Ledger</span>
          </TabsTrigger>
          <TabsTrigger value="rooms">
            <BedDouble className="h-3.5 w-3.5" />
            <span>Rooms & Pricing</span>
          </TabsTrigger>
          <TabsTrigger value="settings">
            <Sliders className="h-3.5 w-3.5" />
            <span>Property & Webhooks</span>
          </TabsTrigger>
        </TabsList>

        {/* TAB 1: Unified Calendar */}
        <TabsContent value="calendar">
          <Card>
            <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <CardTitle>Unified Room Calendar · Dec 18 – Dec 29, 2026</CardTitle>
                <CardDescription>
                  Shows individual suites, multi-room bookings, and whole-villa buyouts.
                </CardDescription>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-[10px] font-display uppercase tracking-[0.12em]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 bg-obsidian" /> Online (20% Dep.)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 bg-brass" /> Walk-In / Desk
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 bg-[#2f5d42]" /> Checked In
                </span>
              </div>
            </CardHeader>
            <CardContent className="p-0 overflow-x-auto editorial-scroll">
              <div className="min-w-[920px]">
                <div className="grid grid-cols-[200px_repeat(12,1fr)] border-b border-hairline bg-mist">
                  <div className="px-4 py-3 font-display text-[10px] uppercase tracking-[0.14em] text-slate-ink border-r border-hairline">
                    Suite
                  </div>
                  {CALENDAR_DAYS.map((day) => (
                    <div
                      key={day}
                      className={`px-1 py-2.5 text-center border-r border-hairline last:border-r-0 ${
                        day === TODAY ? "bg-brass-soft" : ""
                      }`}
                    >
                      <p
                        className={`font-display text-[10px] uppercase tracking-[0.08em] tabular-nums ${
                          day === TODAY
                            ? "text-brass-dark font-semibold"
                            : "text-muted-ink"
                        }`}
                      >
                        {day.slice(8)} Dec
                      </p>
                    </div>
                  ))}
                </div>

                {rooms
                  .filter((r) => r.is_active)
                  .sort((a, b) => a.display_order - b.display_order)
                  .map((room) => {
                    const roomBookings = bookings.filter((b) => {
                      if (b.status === "cancelled") return false;
                      const ids =
                        b.room_ids && b.room_ids.length > 0 ? b.room_ids : [b.room_id];
                      return ids.includes(room.id);
                    });
                    return (
                      <div
                        key={room.id}
                        className="grid grid-cols-[200px_repeat(12,1fr)] border-b border-hairline last:border-b-0 min-h-[58px]"
                      >
                        <div className="px-4 py-3 border-r border-hairline flex flex-col justify-center">
                          <span className="font-display text-[11px] font-medium uppercase tracking-[0.1em] text-obsidian truncate">
                            {room.name}
                          </span>
                          <span className="text-[10.5px] text-muted-ink tabular-nums">
                            Room {room.room_number} · {formatINR(room.price_per_night)}
                          </span>
                        </div>
                        {CALENDAR_DAYS.map((day) => {
                          const match = roomBookings.find(
                            (b) => b.check_in <= day && b.check_out > day
                          );
                          if (!match) {
                            return (
                              <div
                                key={day}
                                className={`border-r border-hairline last:border-r-0 ${
                                  day === TODAY ? "bg-brass-soft/40" : ""
                                }`}
                              />
                            );
                          }
                          const isStart = match.check_in === day;
                          const bg =
                            match.status === "checked_in"
                              ? "bg-[#2f5d42] text-white"
                              : match.source === "pos_qr" ||
                                  match.source === "pos_caretaker"
                                ? "bg-brass text-obsidian"
                                : "bg-obsidian text-white";
                          return (
                            <button
                              key={day}
                              type="button"
                              onClick={() => setSelectedBooking(match)}
                              className={`relative border-r border-white/15 last:border-r-0 p-1 flex items-center cursor-pointer hover:opacity-85 ${bg}`}
                            >
                              {isStart && (
                                <span className="text-[9.5px] font-medium truncate whitespace-nowrap px-1">
                                  {match.is_whole_villa ? "VILLA · " : ""}
                                  {match.primary_guest_name.split(" ")[0]}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    );
                  })}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 2: Guest Registry */}
        <TabsContent value="guests">
          <Card>
            <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <CardTitle>All Reservations & Guest Registry</CardTitle>
                <CardDescription>
                  Full visibility into deposits, check-in balances, and private ID documents.
                </CardDescription>
              </div>
              <div className="relative w-full sm:w-72">
                <Search className="h-3.5 w-3.5 text-muted-ink absolute left-3 top-1/2 -translate-y-1/2" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search bookings..."
                  className="pl-9"
                />
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Code</TableHead>
                    <TableHead>Guest</TableHead>
                    <TableHead>Accommodation</TableHead>
                    <TableHead>Dates</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Payment</TableHead>
                    <TableHead className="text-right">Total / Due</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredBookings.map((b) => (
                    <TableRow key={b.id}>
                      <TableCell className="font-display text-[11px] font-semibold tabular-nums">
                        {b.booking_code}
                      </TableCell>
                      <TableCell>
                        <p className="font-medium text-obsidian">{b.primary_guest_name}</p>
                        <p className="text-[11px] text-muted-ink tabular-nums">
                          {b.primary_guest_phone}
                        </p>
                      </TableCell>
                      <TableCell className="text-xs max-w-[200px] truncate">
                        {b.room_name}
                      </TableCell>
                      <TableCell className="text-xs tabular-nums whitespace-nowrap">
                        {formatDayMonth(b.check_in)} → {formatDayMonth(b.check_out)}
                      </TableCell>
                      <TableCell>
                        <BookingStatusBadge status={b.status} />
                      </TableCell>
                      <TableCell>
                        <PaymentStatusBadge status={b.payment_status} />
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        <p className="font-medium text-obsidian">
                          {formatINR(b.total_amount)}
                        </p>
                        {b.balance_due > 0 && (
                          <p className="text-[10.5px] text-brass-dark">
                            Due: {formatINR(b.balance_due)}
                          </p>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setSelectedBooking(b)}
                        >
                          <Eye className="h-3 w-3" />
                          <span>Inspect</span>
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 3: PAYMENTS LEDGER (OWNER-ONLY — removed from public navbar!) */}
        <TabsContent value="ledger">
          <div className="space-y-6">
            <Card>
              <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <CardTitle>Channel Settlement Breakdown</CardTitle>
                  <CardDescription>
                    Razorpay 20% deposits & online captures vs. Front-Desk UPI & Cash balances.
                  </CardDescription>
                </div>
                <Button variant="outline" size="sm" onClick={handleExportCsv}>
                  <Download className="h-3.5 w-3.5" />
                  <span>Export CSV</span>
                </Button>
              </CardHeader>
              <CardContent className="pt-4">
                <div className="h-[240px] w-full">
                  <ResponsiveContainer width="100%" height={240}>
                    <BarChart
                      data={chartData}
                      barSize={56}
                      margin={{ top: 10, right: 16, left: 4, bottom: 4 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E2DE" vertical={false} />
                      <XAxis
                        dataKey="channel"
                        tick={{ fontSize: 11, fill: "#4A4A47" }}
                        axisLine={{ stroke: "#E2E2DE" }}
                        tickLine={false}
                      />
                      <YAxis
                        tick={{ fontSize: 11, fill: "#767671" }}
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={(v) => `₹${Math.round(v / 1000)}k`}
                      />
                      <Tooltip
                        formatter={(val) => [formatINR(Number(val)), "Settled"]}
                        cursor={{ fill: "#F3F3F1" }}
                        contentStyle={{
                          backgroundColor: "#0D0D0D",
                          border: "1px solid #0D0D0D",
                          borderRadius: "0px",
                          color: "#FFFFFF",
                          fontSize: "12px",
                        }}
                      />
                      <Bar
                        dataKey="amount"
                        fill="#B59449"
                        stroke="#947632"
                        strokeWidth={1}
                        minPointSize={4}
                        isAnimationActive={false}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <CardTitle>Full Owner Ledger</CardTitle>
                  <CardDescription>
                    Click any row to open a printable payment receipt.
                  </CardDescription>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {["all", "razorpay", "upi", "cash"].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setLedgerFilter(m)}
                      className={`px-3 py-1.5 border font-display text-[10px] uppercase tracking-[0.13em] cursor-pointer ${
                        ledgerFilter === m
                          ? "border-obsidian bg-obsidian text-white"
                          : "border-hairline bg-canvas text-slate-ink hover:border-obsidian"
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </CardHeader>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Booking</TableHead>
                      <TableHead>Guest / Suite</TableHead>
                      <TableHead>Method</TableHead>
                      <TableHead>Reference</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredPayments.map((p) => (
                      <TableRow
                        key={p.id}
                        className="cursor-pointer"
                        onClick={() => setReceiptTarget(p)}
                      >
                        <TableCell className="text-xs tabular-nums whitespace-nowrap">
                          {formatShortDate(p.created_at.slice(0, 10))}
                        </TableCell>
                        <TableCell className="font-display text-[11px] font-semibold tabular-nums">
                          {p.booking_code ?? "—"}
                        </TableCell>
                        <TableCell>
                          <p className="font-medium text-obsidian">{p.guest_name}</p>
                          <p className="text-[11px] text-muted-ink">{p.room_name}</p>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">{MethodLabel(p.method)}</Badge>
                        </TableCell>
                        <TableCell className="text-xs font-mono text-slate-ink">
                          {p.gateway_payment_id || p.reference_no || "—"}
                        </TableCell>
                        <TableCell>
                          <Badge variant="success">{p.status}</Badge>
                        </TableCell>
                        <TableCell className="text-right font-medium text-brass-dark tabular-nums">
                          {formatINR(p.amount)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* TAB 4: Full Room CRUD & Pricing Control */}
        <TabsContent value="rooms">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-4">
              <div>
                <CardTitle>Rooms, Rates & Visibility Control</CardTitle>
                <CardDescription>
                  Add new suites, adjust nightly prices, toggle visibility, or remove rooms. Changes sync immediately to /rooms and /reserve.
                </CardDescription>
              </div>
              <Button size="sm" onClick={() => openRoomEditor()}>
                <Plus className="h-3.5 w-3.5" />
                <span>Add Room</span>
              </Button>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>No.</TableHead>
                    <TableHead>Suite Name</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Capacity</TableHead>
                    <TableHead>Nightly Rate</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Controls</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rooms.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell className="tabular-nums font-medium">{r.room_number}</TableCell>
                      <TableCell>
                        <p className="font-medium text-obsidian">{r.name}</p>
                        <p className="text-[11px] text-muted-ink">
                          {r.bed_config} · {r.size_sqft} sq ft
                        </p>
                      </TableCell>
                      <TableCell className="text-xs">{r.category}</TableCell>
                      <TableCell className="text-xs tabular-nums">
                        {r.max_guests} guests
                      </TableCell>
                      <TableCell className="font-medium text-brass-dark tabular-nums">
                        {formatINR(r.price_per_night)}
                      </TableCell>
                      <TableCell>
                        <Badge variant={r.is_active ? "success" : "mist"}>
                          {r.is_active ? "Active" : "Hidden"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right space-x-1.5 whitespace-nowrap">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => openRoomEditor(r)}
                        >
                          <Edit3 className="h-3 w-3" />
                          <span>Edit</span>
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => toggleRoomActive(r.id)}
                        >
                          {r.is_active ? "Hide" : "Show"}
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-[#991b1b] hover:text-[#991b1b] hover:bg-[#fdf2f2]"
                          onClick={() => {
                            if (window.confirm(`Delete "${r.name}" permanently?`)) {
                              deleteRoom(r.id);
                              flash(`Suite "${r.name}" deleted.`);
                            }
                          }}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 5: Property Pricing, Deposit %, Caretaker PIN & n8n Webhooks */}
        <TabsContent value="settings">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <Card className="lg:col-span-5">
              <CardHeader>
                <CardTitle>Master Property Controls</CardTitle>
                <CardDescription>
                  Update whole-villa pricing, deposit %, caretaker PIN, and n8n endpoints.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label>Whole Villa / Night (₹)</Label>
                    <Input
                      type="number"
                      min={1000}
                      value={property.whole_villa_price}
                      onChange={(e) =>
                        updatePropertySettings({
                          whole_villa_price: Number(e.target.value) || 0,
                        })
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Online Deposit (%)</Label>
                    <Input
                      type="number"
                      min={5}
                      max={100}
                      value={property.online_deposit_percent}
                      onChange={(e) =>
                        updatePropertySettings({
                          online_deposit_percent: Number(e.target.value) || 20,
                        })
                      }
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label>Caretaker Desk PIN</Label>
                    <Input
                      maxLength={4}
                      value={property.caretaker_pin}
                      onChange={(e) =>
                        updatePropertySettings({
                          caretaker_pin: e.target.value.replace(/\D/g, "").slice(0, 4),
                        })
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>GST Rate (%)</Label>
                    <Input
                      type="number"
                      min={0}
                      max={28}
                      value={property.gst_rate}
                      onChange={(e) =>
                        updatePropertySettings({
                          gst_rate: Number(e.target.value) || 12,
                        })
                      }
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label>Reception UPI ID</Label>
                  <Input
                    value={property.upi_id ?? ""}
                    onChange={(e) => updatePropertySettings({ upi_id: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>n8n Confirmation Webhook URL</Label>
                  <Input
                    placeholder="https://n8n.yourdomain.com/webhook/unnayan-booking-confirmed"
                    value={property.whatsapp_webhook_url ?? ""}
                    onChange={(e) =>
                      updatePropertySettings({
                        whatsapp_webhook_url: e.target.value || null,
                      })
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>n8n 6-Hour Review Webhook URL</Label>
                  <Input
                    placeholder="https://n8n.yourdomain.com/webhook/unnayan-post-checkout-review"
                    value={property.review_webhook_url ?? ""}
                    onChange={(e) =>
                      updatePropertySettings({
                        review_webhook_url: e.target.value || null,
                      })
                    }
                  />
                </div>
                <Button
                  className="w-full"
                  disabled={sendingTest}
                  onClick={async () => {
                    setSendingTest(true);
                    try {
                      await triggerWebhook("webhook.test");
                      flash("Test webhook payload dispatched and logged.");
                    } finally {
                      setSendingTest(false);
                    }
                  }}
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>{sendingTest ? "Sending..." : "Send Test n8n Webhook"}</span>
                </Button>
              </CardContent>
            </Card>

            <Card className="lg:col-span-7">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Webhook className="h-4 w-4 text-brass" />
                  <span>Webhook Audit Log</span>
                </CardTitle>
                <CardDescription>
                  Every outbound n8n dispatch and Razorpay webhook verification.
                </CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Event</TableHead>
                      <TableHead>Provider</TableHead>
                      <TableHead>Booking</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Code</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {webhookLogs.map((log) => (
                      <TableRow key={log.id}>
                        <TableCell>
                          <p className="font-medium text-xs text-obsidian">
                            {log.event_type}
                          </p>
                          <p className="text-[10.5px] text-muted-ink truncate max-w-[200px]">
                            {log.response_body}
                          </p>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">{log.provider}</Badge>
                        </TableCell>
                        <TableCell className="text-xs tabular-nums">
                          {log.booking_code ?? "—"}
                        </TableCell>
                        <TableCell>
                          <Badge variant={log.status === "delivered" ? "success" : "danger"}>
                            {log.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs tabular-nums">
                          {log.response_code ?? "ERR"}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      {/* Booking Inspection Dialog */}
      <Dialog
        open={Boolean(selectedBooking)}
        onOpenChange={(open) => !open && setSelectedBooking(null)}
      >
        <DialogContent>
          {selectedBooking && (
            <>
              <DialogHeader>
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <BookingStatusBadge status={selectedBooking.status} />
                  <PaymentStatusBadge status={selectedBooking.payment_status} />
                  <Badge variant="outline">{SourceLabel(selectedBooking.source)}</Badge>
                </div>
                <DialogTitle>
                  {selectedBooking.booking_code} · {selectedBooking.primary_guest_name}
                </DialogTitle>
                <DialogDescription>
                  {selectedBooking.room_name} · {formatShortDate(selectedBooking.check_in)} →{" "}
                  {formatShortDate(selectedBooking.check_out)} ({selectedBooking.nights} nights)
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4 py-2 text-xs">
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <div className="border border-hairline p-3">
                    <p className="font-display text-[9.5px] uppercase tracking-[0.14em] text-muted-ink">
                      Phone
                    </p>
                    <p className="font-medium mt-1 tabular-nums">
                      {selectedBooking.primary_guest_phone}
                    </p>
                  </div>
                  <div className="border border-hairline p-3">
                    <p className="font-display text-[9.5px] uppercase tracking-[0.14em] text-muted-ink">
                      Guests
                    </p>
                    <p className="font-medium mt-1">
                      {selectedBooking.adults_count}{" "}
                      {selectedBooking.adults_count === 1 ? "Adult" : "Adults"},{" "}
                      {selectedBooking.children_count}{" "}
                      {selectedBooking.children_count === 1 ? "Child" : "Children"}
                    </p>
                  </div>
                  <div className="border border-hairline p-3">
                    <p className="font-display text-[9.5px] uppercase tracking-[0.14em] text-muted-ink">
                      Paid / Due
                    </p>
                    <p className="font-medium mt-1 tabular-nums text-brass-dark">
                      {formatINR(selectedBooking.paid_amount)} /{" "}
                      {formatINR(selectedBooking.balance_due)}
                    </p>
                  </div>
                </div>

                <div className="border border-hairline p-4 space-y-2 bg-mist/50">
                  <span className="font-display text-[10px] uppercase tracking-[0.14em] text-obsidian flex items-center gap-1.5">
                    <Lock className="h-3 w-3 text-brass" />
                    Guest ID Documents (Private Bucket: upos-guest-ids)
                  </span>
                  {selectedBooking.guests && selectedBooking.guests.length > 0 ? (
                    <div className="space-y-2">
                      {selectedBooking.guests.map((g) => {
                        const paths = (g.id_document_path ?? "")
                          .split("||")
                          .map((p) => p.trim())
                          .filter(Boolean);
                        return (
                          <div
                            key={g.id}
                            className="bg-canvas border border-hairline px-3 py-2.5 space-y-2"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div>
                                <p className="font-medium text-obsidian">
                                  {g.full_name}{" "}
                                  {g.is_primary && (
                                    <span className="text-[10px] font-display uppercase tracking-[0.1em] text-brass-dark ml-1">
                                      Primary
                                    </span>
                                  )}
                                </p>
                                <p className="text-[10.5px] text-muted-ink uppercase">
                                  {g.id_type ?? "ID"} · •••• {g.id_last4 ?? "0000"}
                                  {g.age ? ` · Age ${g.age}` : ""}
                                </p>
                              </div>
                              <span className="inline-flex items-center gap-1 text-[10px] text-[#1e462f] shrink-0">
                                <CheckCircle2 className="h-3 w-3" />
                                {paths.length} ID{paths.length === 1 ? "" : "s"}
                              </span>
                            </div>

                            {paths.length > 0 && (
                              <div className="flex flex-wrap gap-1.5 pt-1 border-t border-hairline">
                                {paths.map((p, idx) => (
                                  <button
                                    key={p}
                                    type="button"
                                    onClick={async () => {
                                      const res = await fetch("/api/upos/sync", {
                                        method: "POST",
                                        headers: { "Content-Type": "application/json" },
                                        body: JSON.stringify({
                                          action: "get_id_signed_url",
                                          payload: { path: p },
                                        }),
                                      });
                                      const data = (await res.json()) as {
                                        ok?: boolean;
                                        url?: string;
                                      };
                                      if (data.ok && data.url) {
                                        window.open(data.url, "_blank", "noopener,noreferrer");
                                      } else {
                                        flash("ID preview available once uploaded to live Supabase storage.");
                                      }
                                    }}
                                    className="inline-flex items-center gap-1 border border-hairline bg-mist px-2.5 py-1 text-[10px] font-display uppercase tracking-[0.1em] text-obsidian hover:border-obsidian cursor-pointer"
                                  >
                                    <Eye className="h-3 w-3 text-brass" />
                                    <span>View ID {paths.length > 1 ? idx + 1 : ""}</span>
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-muted-ink">No digital ID attached yet.</p>
                  )}
                </div>
              </div>

              <DialogFooter className="flex-wrap">
                {selectedBooking.payment_status !== "paid" && (
                  <Button
                    variant="brass"
                    size="sm"
                    onClick={() => {
                      recordFullPayment(selectedBooking.id, "upi", undefined, ALLOWED_OWNER_EMAIL);
                      flash(`Remaining balance marked paid for ${selectedBooking.booking_code}.`);
                      setSelectedBooking(null);
                    }}
                  >
                    Mark Balance Paid
                  </Button>
                )}
                {selectedBooking.status !== "checked_in" &&
                  selectedBooking.status !== "checked_out" && (
                    <Button
                      size="sm"
                      onClick={() => {
                        updateBookingStatus(selectedBooking.id, "checked_in");
                        flash(`${selectedBooking.primary_guest_name} checked in.`);
                        setSelectedBooking(null);
                      }}
                    >
                      <LogIn className="h-3.5 w-3.5" /> Check In
                    </Button>
                  )}
                {selectedBooking.status === "checked_in" && (
                  <Button
                    size="sm"
                    onClick={() => {
                      updateBookingStatus(selectedBooking.id, "checked_out");
                      flash("Checked out — 6h n8n Google Review ping triggered.");
                      setSelectedBooking(null);
                    }}
                  >
                    <LogOut className="h-3.5 w-3.5" /> Check Out
                  </Button>
                )}
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Add / Edit Suite Dialog */}
      <Dialog open={roomDialogOpen} onOpenChange={setRoomDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingRoom ? "Edit Suite" : "Add New Suite"}</DialogTitle>
            <DialogDescription>
              Full control over suite pricing, capacity, amenities, and description.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveRoom} className="space-y-4 py-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Suite Name *</Label>
                <Input
                  required
                  value={roomForm.name}
                  onChange={(e) => setRoomForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="e.g. Ridge Timber Loft"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Room Number</Label>
                <Input
                  value={roomForm.room_number}
                  onChange={(e) => setRoomForm((p) => ({ ...p, room_number: e.target.value }))}
                  placeholder="e.g. 302"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Nightly Rate (INR) *</Label>
                <Input
                  type="number"
                  required
                  min={500}
                  value={roomForm.price_per_night}
                  onChange={(e) =>
                    setRoomForm((p) => ({ ...p, price_per_night: e.target.value }))
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label>Max Guests</Label>
                <Input
                  type="number"
                  min={1}
                  max={12}
                  value={roomForm.max_guests}
                  onChange={(e) => setRoomForm((p) => ({ ...p, max_guests: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Category</Label>
                <Input
                  value={roomForm.category}
                  onChange={(e) => setRoomForm((p) => ({ ...p, category: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Bed Configuration</Label>
                <Input
                  value={roomForm.bed_config}
                  onChange={(e) => setRoomForm((p) => ({ ...p, bed_config: e.target.value }))}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Amenities (comma separated)</Label>
              <Input
                value={roomForm.amenities}
                onChange={(e) => setRoomForm((p) => ({ ...p, amenities: e.target.value }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Description</Label>
              <Textarea
                value={roomForm.description}
                onChange={(e) => setRoomForm((p) => ({ ...p, description: e.target.value }))}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setRoomDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Save Suite</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Printable Receipt Modal */}
      <Dialog
        open={Boolean(receiptTarget)}
        onOpenChange={(open) => !open && setReceiptTarget(null)}
      >
        <DialogContent className="max-w-lg">
          {receiptTarget && (
            <>
              <DialogHeader>
                <DialogTitle>{property.name} · Tax Receipt</DialogTitle>
                <DialogDescription>
                  {property.address}, {property.city}, {property.state}
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-2 text-xs tabular-nums">
                <div className="flex justify-between border-b border-hairline pb-3">
                  <div>
                    <p className="font-medium text-sm text-obsidian">
                      {receiptTarget.guest_name}
                    </p>
                    <p className="text-muted-ink">{receiptTarget.room_name}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-display font-semibold">
                      {receiptTarget.booking_code}
                    </p>
                    <p className="text-muted-ink">
                      {formatShortDate(receiptTarget.created_at.slice(0, 10))}
                    </p>
                  </div>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-ink">Method</span>
                  <span className="uppercase font-medium">{receiptTarget.method}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-ink">Reference</span>
                  <span className="font-mono">
                    {receiptTarget.gateway_payment_id || receiptTarget.reference_no || "—"}
                  </span>
                </div>
                <div className="flex justify-between pt-3 border-t border-obsidian font-semibold text-sm">
                  <span className="font-display text-[11px] uppercase tracking-[0.14em]">
                    Amount Received
                  </span>
                  <span className="font-display text-base text-brass-dark">
                    {formatINR(receiptTarget.amount)}
                  </span>
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setReceiptTarget(null)}>
                  Close
                </Button>
                <Button onClick={() => window.print()}>
                  <Printer className="h-3.5 w-3.5" /> Print
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </StaffShell>
  );
}
