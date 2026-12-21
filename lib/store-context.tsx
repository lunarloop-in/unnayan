"use client";

import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import type {
  BookingGuestRecord,
  BookingRecord,
  BookingSource,
  BookingStatus,
  IdDocumentType,
  PaymentMethod,
  PaymentRecord,
  PropertyRecord,
  RoomRecord,
  StaffProfile,
  UserRole,
  WebhookLogRecord,
} from "@/lib/types";
import {
  DEMO_STORAGE_KEY,
  SEED_BOOKINGS,
  SEED_PAYMENTS,
  SEED_ROOMS,
  SEED_STAFF,
  SEED_WEBHOOK_LOGS,
  UNNAYAN_PROPERTY,
} from "@/lib/seed-data";
import {
  calculateStayPricing,
  computeNights,
  generateBookingCode,
  rangesOverlap,
} from "@/lib/utils";

export interface CreateBookingInput {
  room_id: string;
  room_ids?: string[];
  is_whole_villa?: boolean;
  source: BookingSource;
  check_in: string;
  check_out: string;
  adults_count: number;
  children_count: number;
  primary_guest_name: string;
  primary_guest_phone: string;
  primary_guest_email?: string;
  primary_guest_address?: string;
  notes?: string;
  payment_method?: PaymentMethod | null;
  payment_mode?: "deposit_20" | "full" | "unpaid";
  mark_paid?: boolean;
  reference_no?: string;
  guests: Array<{
    full_name: string;
    age: number | null;
    is_primary: boolean;
    id_type: IdDocumentType;
    id_last4: string;
    id_document_name?: string;
    id_document_path?: string;
  }>;
}

export interface HomestayState {
  property: PropertyRecord;
  rooms: RoomRecord[];
  bookings: BookingRecord[];
  payments: PaymentRecord[];
  webhookLogs: WebhookLogRecord[];
  staff: StaffProfile[];
  activeRole: UserRole;
  dbConnected: boolean;
  hydrated: boolean;
}

interface HomestayContextValue extends HomestayState {
  setActiveRole: (role: UserRole) => void;
  createBooking: (
    input: CreateBookingInput
  ) => { ok: true; booking: BookingRecord } | { ok: false; error: string };
  updateBookingStatus: (bookingId: string, status: BookingStatus) => void;
  recordPayment: (
    bookingId: string,
    method: PaymentMethod,
    referenceNo?: string,
    recordedBy?: string
  ) => void;
  recordFullPayment: (
    bookingId: string,
    method: PaymentMethod,
    referenceNo?: string,
    recordedBy?: string
  ) => void;
  saveRoom: (room: Omit<RoomRecord, "id" | "property_id"> & { id?: string }) => void;
  deleteRoom: (roomId: string) => void;
  toggleRoomActive: (roomId: string) => void;
  triggerWebhook: (
    eventType: "booking.confirmed" | "booking.checked_out" | "webhook.test",
    bookingId?: string
  ) => Promise<void>;
  updatePropertySettings: (partial: Partial<PropertyRecord>) => void;
  addStaffMember: (member: Omit<StaffProfile, "id" | "property_id">) => void;
  checkRoomAvailable: (
    roomId: string,
    checkIn: string,
    checkOut: string,
    excludeBookingId?: string
  ) => boolean;
  checkMultipleRoomsAvailable: (
    roomIds: string[],
    checkIn: string,
    checkOut: string
  ) => { available: boolean; conflictingRoomNames: string[] };
  resetDemoData: () => void;
}

const DEFAULT_STATE: HomestayState = {
  property: UNNAYAN_PROPERTY,
  rooms: SEED_ROOMS,
  bookings: SEED_BOOKINGS,
  payments: SEED_PAYMENTS,
  webhookLogs: SEED_WEBHOOK_LOGS,
  staff: SEED_STAFF,
  activeRole: "owner",
  dbConnected: false,
  hydrated: false,
};

function syncToSupabase(action: string, payload: Record<string, unknown>) {
  void fetch("/api/upos/sync", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, payload }),
  }).catch(() => {});
}

const HomestayContext = createContext<HomestayContextValue | null>(null);

export function HomestayProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<HomestayState>(DEFAULT_STATE);

  useEffect(() => {
    let active = true;

    async function hydrateFromSupabase() {
      try {
        const res = await fetch("/api/upos/sync", { cache: "no-store" });
        const data = (await res.json()) as {
          connected?: boolean;
          property?: PropertyRecord;
          rooms?: RoomRecord[];
          bookings?: BookingRecord[];
          payments?: PaymentRecord[];
          webhookLogs?: WebhookLogRecord[];
        };
        if (active && data.connected && data.property) {
          setState((prev) => ({
            ...prev,
            property: data.property!,
            rooms: data.rooms && data.rooms.length > 0 ? data.rooms : prev.rooms,
            bookings: data.bookings ?? prev.bookings,
            payments: data.payments ?? prev.payments,
            webhookLogs: data.webhookLogs ?? prev.webhookLogs,
            dbConnected: true,
            hydrated: true,
          }));
          return;
        }
      } catch {
        // fallback to localStorage sandbox
      }

      if (!active) return;
      try {
        const raw = window.localStorage.getItem(DEMO_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<HomestayState>;
          setState((prev) => ({
            ...prev,
            ...parsed,
            property: {
              ...prev.property,
              ...(parsed.property ?? {}),
            },
            dbConnected: false,
            hydrated: true,
          }));
          return;
        }
      } catch {
        // ignore storage errors
      }
      setState((prev) => ({ ...prev, hydrated: true }));
    }

    void hydrateFromSupabase();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!state.hydrated) return;
    try {
      const serializable = {
        property: state.property,
        rooms: state.rooms,
        bookings: state.bookings,
        payments: state.payments,
        webhookLogs: state.webhookLogs,
        staff: state.staff,
        activeRole: state.activeRole,
      };
      window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(serializable));
    } catch {
      // ignore quota errors
    }
  }, [state]);

  const checkRoomAvailable = useCallback(
    (roomId: string, checkIn: string, checkOut: string, excludeBookingId?: string) => {
      if (!checkIn || !checkOut || checkOut <= checkIn) return false;
      return !state.bookings.some((b) => {
        if (b.id === excludeBookingId) return false;
        if (!["pending", "confirmed", "checked_in"].includes(b.status)) return false;
        const bookedIds =
          b.room_ids && b.room_ids.length > 0 ? b.room_ids : [b.room_id];
        if (!bookedIds.includes(roomId)) return false;
        return rangesOverlap(checkIn, checkOut, b.check_in, b.check_out);
      });
    },
    [state.bookings]
  );

  const checkMultipleRoomsAvailable = useCallback(
    (roomIds: string[], checkIn: string, checkOut: string) => {
      const conflictingRoomNames: string[] = [];
      for (const rid of roomIds) {
        if (!checkRoomAvailable(rid, checkIn, checkOut)) {
          const r = state.rooms.find((room) => room.id === rid);
          if (r) conflictingRoomNames.push(r.name);
        }
      }
      return {
        available: conflictingRoomNames.length === 0,
        conflictingRoomNames,
      };
    },
    [checkRoomAvailable, state.rooms]
  );

  const createBooking = useCallback(
    (input: CreateBookingInput) => {
      const isWholeVilla = Boolean(input.is_whole_villa);
      const activeRooms = state.rooms.filter((r) => r.is_active);
      const targetIds = isWholeVilla
        ? activeRooms.map((r) => r.id)
        : input.room_ids && input.room_ids.length > 0
          ? input.room_ids
          : [input.room_id];

      const selectedRooms = state.rooms.filter((r) => targetIds.includes(r.id));
      if (selectedRooms.length === 0) {
        return { ok: false as const, error: "Please select at least one room." };
      }

      const nights = computeNights(input.check_in, input.check_out);
      if (nights <= 0) {
        return { ok: false as const, error: "Check-out date must be after check-in date." };
      }

      // Check overlap across ALL selected rooms (atomic multi-room / whole-villa check!)
      const conflicts = selectedRooms
        .filter((room) =>
          state.bookings.some((b) => {
            if (!["pending", "confirmed", "checked_in"].includes(b.status)) return false;
            const bookedIds =
              b.room_ids && b.room_ids.length > 0 ? b.room_ids : [b.room_id];
            if (!bookedIds.includes(room.id)) return false;
            return rangesOverlap(input.check_in, input.check_out, b.check_in, b.check_out);
          })
        )
        .map((r) => r.name);

      if (conflicts.length > 0) {
        return {
          ok: false as const,
          error: `Dates unavailable for: ${conflicts.join(", ")}. Choose different dates or deselect conflicting suites.`,
        };
      }

      const nightlyRateSum = isWholeVilla
        ? state.property.whole_villa_price
        : selectedRooms.reduce((acc, r) => acc + r.price_per_night, 0);

      const pricing = calculateStayPricing(
        nightlyRateSum,
        nights,
        state.property.gst_rate,
        0,
        state.property.online_deposit_percent
      );

      const id = `bk-${Date.now()}`;
      const bookingCode = generateBookingCode(isWholeVilla ? "UH-V" : "UH");
      const now = new Date().toISOString();

      const guests: BookingGuestRecord[] = input.guests.map((g, idx) => ({
        id: `gst-${Date.now()}-${idx}`,
        property_id: state.property.id,
        booking_id: id,
        full_name: g.full_name,
        age: g.age,
        is_primary: g.is_primary,
        id_type: g.id_type,
        id_last4: g.id_last4.slice(-4),
        id_document_path:
          g.id_document_path ||
          (g.id_document_name
            ? `${state.property.id}/${id}/${g.id_document_name}`
            : null),
        created_at: now,
      }));

      const paymentMode =
        input.payment_mode ??
        (input.mark_paid && input.payment_method ? "full" : "unpaid");

      const paidAmount =
        paymentMode === "full"
          ? pricing.total
          : paymentMode === "deposit_20"
            ? pricing.depositAmount
            : 0;
      const balanceDue = Math.max(0, pricing.total - paidAmount);
      const paymentStatus =
        paymentMode === "full"
          ? ("paid" as const)
          : paymentMode === "deposit_20"
            ? ("deposit_paid" as const)
            : ("unpaid" as const);
      const roomLabel = isWholeVilla
        ? `Whole Villa (${selectedRooms.length} Suites)`
        : selectedRooms.map((r) => r.name).join(" + ");

      const newBooking: BookingRecord = {
        id,
        booking_code: bookingCode,
        property_id: state.property.id,
        room_id: selectedRooms[0].id,
        room_ids: targetIds,
        is_whole_villa: isWholeVilla,
        room_name: roomLabel,
        room_number: isWholeVilla
          ? "ALL"
          : selectedRooms.map((r) => r.room_number).join(", "),
        source: input.source,
        status: paymentMode === "unpaid" ? "pending" : "confirmed",
        check_in: input.check_in,
        check_out: input.check_out,
        nights,
        adults_count: input.adults_count,
        children_count: input.children_count,
        subtotal_amount: pricing.subtotal,
        gst_amount: pricing.gst,
        discount_amount: 0,
        total_amount: pricing.total,
        deposit_amount: paymentMode === "deposit_20" ? pricing.depositAmount : 0,
        paid_amount: paidAmount,
        balance_due: balanceDue,
        payment_status: paymentStatus,
        payment_method:
          paymentMode === "unpaid" ? null : input.payment_method ?? "razorpay",
        primary_guest_name: input.primary_guest_name,
        primary_guest_phone: input.primary_guest_phone,
        primary_guest_email: input.primary_guest_email || null,
        primary_guest_address: input.primary_guest_address || null,
        notes: input.notes || null,
        hold_expires_at: null,
        checked_in_at: null,
        checked_out_at: null,
        cancelled_at: null,
        cancellation_reason: null,
        review_sent_at: null,
        created_at: now,
        guests,
      };

      const newPayments: PaymentRecord[] =
        paidAmount > 0
          ? [
              {
                id: `pay-${Date.now()}`,
                property_id: state.property.id,
                booking_id: id,
                booking_code: bookingCode,
                guest_name: input.primary_guest_name,
                room_name: roomLabel,
                amount: paidAmount,
                method: input.payment_method ?? "razorpay",
                direction: "credit",
                status:
                  (input.payment_method ?? "razorpay") === "razorpay"
                    ? "captured"
                    : "verified",
                reference_no:
                  input.reference_no ||
                  `${(input.payment_method ?? "RZP").toUpperCase()}-${bookingCode.slice(-4)}`,
                gateway_order_id:
                  paymentMode === "deposit_20" ? `order_sim_${Date.now()}` : null,
                gateway_payment_id:
                  paymentMode === "deposit_20" ? `pay_sim_${Date.now()}` : null,
                notes:
                  paymentMode === "deposit_20"
                    ? `Compulsory ${state.property.online_deposit_percent}% online booking deposit`
                    : "Full settlement recorded at front desk",
                recorded_by_name:
                  paymentMode === "deposit_20"
                    ? "Razorpay Online"
                    : "Caretaker Desk",
                paid_at: now,
                created_at: now,
              },
            ]
          : [];

      const newLogs: WebhookLogRecord[] =
        paidAmount > 0
          ? [
              {
                id: `wh-${Date.now()}`,
                property_id: state.property.id,
                booking_id: id,
                booking_code: bookingCode,
                direction: "outbound",
                provider: "n8n",
                event_type: "booking.confirmed",
                endpoint_url:
                  state.property.whatsapp_webhook_url ||
                  "n8n/webhook/unnayan-booking-confirmed (sandbox)",
                payload: {
                  booking_code: bookingCode,
                  room_name: roomLabel,
                  is_whole_villa: isWholeVilla,
                  check_in: input.check_in,
                  check_out: input.check_out,
                  total_amount: pricing.total,
                  paid_amount: paidAmount,
                  balance_due: balanceDue,
                  guest_phone: input.primary_guest_phone,
                },
                status: "delivered",
                response_code: 202,
                response_body: "WhatsApp confirmation queued via n8n webhook",
                attempt_count: 1,
                created_at: now,
              },
            ]
          : [];

      setState((prev) => ({
        ...prev,
        bookings: [newBooking, ...prev.bookings],
        payments: [...newPayments, ...prev.payments],
        webhookLogs: [...newLogs, ...prev.webhookLogs],
      }));

      syncToSupabase("create_booking", {
        booking_code: newBooking.booking_code,
        room_id: newBooking.room_id,
        room_ids: newBooking.room_ids,
        is_whole_villa: newBooking.is_whole_villa,
        source: newBooking.source,
        status: newBooking.status,
        check_in: newBooking.check_in,
        check_out: newBooking.check_out,
        adults_count: newBooking.adults_count,
        children_count: newBooking.children_count,
        subtotal_amount: newBooking.subtotal_amount,
        gst_amount: newBooking.gst_amount,
        discount_amount: newBooking.discount_amount,
        total_amount: newBooking.total_amount,
        deposit_amount: newBooking.deposit_amount,
        paid_amount: newBooking.paid_amount,
        balance_due: newBooking.balance_due,
        payment_status: newBooking.payment_status,
        payment_method: newBooking.payment_method,
        primary_guest_name: newBooking.primary_guest_name,
        primary_guest_phone: newBooking.primary_guest_phone,
        primary_guest_email: newBooking.primary_guest_email,
        primary_guest_address: newBooking.primary_guest_address,
        notes: newBooking.notes,
        reference_no: input.reference_no ?? null,
        guests: guests.map((g) => ({
          full_name: g.full_name,
          age: g.age,
          is_primary: g.is_primary,
          id_type: g.id_type,
          id_last4: g.id_last4,
          id_document_path: g.id_document_path,
        })),
      });

      return { ok: true as const, booking: newBooking };
    },
    [state.bookings, state.property, state.rooms]
  );

  const updateBookingStatus = useCallback(
    (bookingId: string, status: BookingStatus) => {
      const now = new Date().toISOString();
      setState((prev) => {
        const target = prev.bookings.find((b) => b.id === bookingId);
        const bookings = prev.bookings.map((b) => {
          if (b.id !== bookingId) return b;
          return {
            ...b,
            status,
            checked_in_at:
              status === "checked_in" ? b.checked_in_at || now : b.checked_in_at,
            checked_out_at: status === "checked_out" ? now : b.checked_out_at,
            cancelled_at: status === "cancelled" ? now : b.cancelled_at,
          };
        });

        const addedLogs: WebhookLogRecord[] =
          status === "checked_out" && target
            ? [
                {
                  id: `wh-co-${Date.now()}`,
                  property_id: prev.property.id,
                  booking_id: target.id,
                  booking_code: target.booking_code,
                  direction: "outbound",
                  provider: "n8n",
                  event_type: "booking.checked_out",
                  endpoint_url:
                    prev.property.review_webhook_url ||
                    "n8n/webhook/unnayan-post-checkout-review (sandbox)",
                  payload: {
                    booking_code: target.booking_code,
                    guest_name: target.primary_guest_name,
                    guest_phone: target.primary_guest_phone,
                    delay_hours: 6,
                    google_review_url: prev.property.google_review_url,
                  },
                  status: "delivered",
                  response_code: 202,
                  response_body:
                    "6-hour Wait node triggered in n8n for Google Review WhatsApp ping",
                  attempt_count: 1,
                  created_at: now,
                },
              ]
            : [];

        return {
          ...prev,
          bookings,
          webhookLogs: [...addedLogs, ...prev.webhookLogs],
        };
      });
      syncToSupabase("update_booking_status", { id: bookingId, status });
    },
    []
  );

  const recordFullPayment = useCallback(
    (
      bookingId: string,
      method: PaymentMethod,
      referenceNo?: string,
      recordedBy?: string
    ) => {
      const now = new Date().toISOString();
      setState((prev) => {
        const booking = prev.bookings.find((b) => b.id === bookingId);
        if (!booking) return prev;
        const amountDue =
          booking.balance_due > 0 ? booking.balance_due : booking.total_amount;
        if (booking.payment_status === "paid") return prev;

        const updatedBookings = prev.bookings.map((b) =>
          b.id === bookingId
            ? {
                ...b,
                payment_status: "paid" as const,
                payment_method: method,
                paid_amount: b.total_amount,
                balance_due: 0,
                status: b.status === "pending" ? ("confirmed" as const) : b.status,
              }
            : b
        );

        const payment: PaymentRecord = {
          id: `pay-${Date.now()}`,
          property_id: prev.property.id,
          booking_id: booking.id,
          booking_code: booking.booking_code,
          guest_name: booking.primary_guest_name,
          room_name: booking.room_name,
          amount: amountDue,
          method,
          direction: "credit",
          status:
            method === "razorpay" || method === "phonepe" ? "captured" : "verified",
          reference_no:
            referenceNo ||
            `${method.toUpperCase()}-${booking.booking_code.slice(-4)}`,
          gateway_order_id: null,
          gateway_payment_id: null,
          notes:
            booking.paid_amount > 0
              ? "Remaining 80% balance collected at check-in"
              : "Full walk-in settlement collected at front desk",
          recorded_by_name: recordedBy || "Front Desk Caretaker",
          paid_at: now,
          created_at: now,
        };

        const confirmLog: WebhookLogRecord = {
          id: `wh-pay-${Date.now()}`,
          property_id: prev.property.id,
          booking_id: booking.id,
          booking_code: booking.booking_code,
          direction: "outbound",
          provider: "n8n",
          event_type: "booking.confirmed",
          endpoint_url:
            prev.property.whatsapp_webhook_url ||
            "n8n/webhook/unnayan-booking-confirmed (sandbox)",
          payload: {
            booking_code: booking.booking_code,
            method,
            collected_amount: amountDue,
            guest_phone: booking.primary_guest_phone,
          },
          status: "delivered",
          response_code: 202,
          response_body: "Balance receipt queued to WhatsApp workflow",
          attempt_count: 1,
          created_at: now,
        };

        return {
          ...prev,
          bookings: updatedBookings,
          payments: [payment, ...prev.payments],
          webhookLogs: [confirmLog, ...prev.webhookLogs],
        };
      });
      const bk = state.bookings.find((b) => b.id === bookingId);
      if (bk) {
        syncToSupabase("record_payment", {
          booking_id: bk.id,
          amount: bk.balance_due > 0 ? bk.balance_due : bk.total_amount,
          total_amount: bk.total_amount,
          method,
          reference_no: referenceNo ?? null,
          current_status: bk.status,
        });
      }
    },
    [state.bookings]
  );

  const saveRoom = useCallback(
    (roomInput: Omit<RoomRecord, "id" | "property_id"> & { id?: string }) => {
      setState((prev) => {
        if (roomInput.id) {
          return {
            ...prev,
            rooms: prev.rooms.map((r) =>
              r.id === roomInput.id ? { ...r, ...roomInput } : r
            ),
          };
        }
        const newRoom: RoomRecord = {
          ...roomInput,
          id: `room-${Date.now()}`,
          property_id: prev.property.id,
        };
        return { ...prev, rooms: [...prev.rooms, newRoom] };
      });
      syncToSupabase("save_room", {
        ...roomInput,
        property_id: state.property.id,
      });
    },
    [state.property.id]
  );

  const deleteRoom = useCallback((roomId: string) => {
    setState((prev) => ({
      ...prev,
      rooms: prev.rooms.filter((r) => r.id !== roomId),
    }));
    syncToSupabase("delete_room", { id: roomId });
  }, []);

  const toggleRoomActive = useCallback((roomId: string) => {
    const existing = state.rooms.find((r) => r.id === roomId);
    setState((prev) => ({
      ...prev,
      rooms: prev.rooms.map((r) =>
        r.id === roomId ? { ...r, is_active: !r.is_active } : r
      ),
    }));
    syncToSupabase("toggle_room", { id: roomId, is_active: existing ? !existing.is_active : false });
  }, [state.rooms]);

  const triggerWebhook = useCallback(
    async (
      eventType: "booking.confirmed" | "booking.checked_out" | "webhook.test",
      bookingId?: string
    ) => {
      const target = bookingId
        ? state.bookings.find((b) => b.id === bookingId)
        : undefined;
      const endpointUrl =
        eventType === "booking.checked_out"
          ? state.property.review_webhook_url
          : state.property.whatsapp_webhook_url;

      const res = await fetch("/api/webhooks/n8n/dispatch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          eventType,
          endpointUrl,
          propertySlug: state.property.slug,
          payload: target
            ? {
                booking_code: target.booking_code,
                guest_name: target.primary_guest_name,
                guest_phone: target.primary_guest_phone,
                room_name: target.room_name,
                total_amount: target.total_amount,
                google_review_url: state.property.google_review_url,
              }
            : { message: "Manual webhook health test from Owner Admin" },
        }),
      });

      const data = (await res.json()) as {
        status?: "delivered" | "failed";
        responseCode?: number | null;
        responseBody?: string;
      };

      const log: WebhookLogRecord = {
        id: `wh-man-${Date.now()}`,
        property_id: state.property.id,
        booking_id: target?.id ?? null,
        booking_code: target?.booking_code ?? null,
        direction: "outbound",
        provider: "n8n",
        event_type: eventType,
        endpoint_url: endpointUrl || "n8n/webhook (sandbox simulation)",
        payload: target
          ? { booking_code: target.booking_code, guest: target.primary_guest_name }
          : { test: true },
        status: data.status ?? "delivered",
        response_code: data.responseCode ?? 202,
        response_body: data.responseBody ?? "Dispatched",
        attempt_count: 1,
        created_at: new Date().toISOString(),
      };

      setState((prev) => ({
        ...prev,
        webhookLogs: [log, ...prev.webhookLogs],
      }));
    },
    [state.bookings, state.property]
  );

  const updatePropertySettings = useCallback((partial: Partial<PropertyRecord>) => {
    setState((prev) => ({
      ...prev,
      property: { ...prev.property, ...partial },
    }));
    syncToSupabase("update_property", { id: state.property.id, ...partial });
  }, [state.property.id]);

  const addStaffMember = useCallback(
    (member: Omit<StaffProfile, "id" | "property_id">) => {
      setState((prev) => ({
        ...prev,
        staff: [
          ...prev.staff,
          { ...member, id: `staff-${Date.now()}`, property_id: prev.property.id },
        ],
      }));
    },
    []
  );

  const setActiveRole = useCallback((role: UserRole) => {
    setState((prev) => ({ ...prev, activeRole: role }));
  }, []);

  const resetDemoData = useCallback(() => {
    window.localStorage.removeItem(DEMO_STORAGE_KEY);
    setState({ ...DEFAULT_STATE, hydrated: true });
  }, []);

  return (
    <HomestayContext.Provider
      value={{
        ...state,
        setActiveRole,
        createBooking,
        updateBookingStatus,
        recordPayment: recordFullPayment,
        recordFullPayment,
        saveRoom,
        deleteRoom,
        toggleRoomActive,
        triggerWebhook,
        updatePropertySettings,
        addStaffMember,
        checkRoomAvailable,
        checkMultipleRoomsAvailable,
        resetDemoData,
      }}
    >
      {children}
    </HomestayContext.Provider>
  );
}

export function useHomestay() {
  const ctx = useContext(HomestayContext);
  if (!ctx) {
    throw new Error("useHomestay must be used inside <HomestayProvider>");
  }
  return ctx;
}
