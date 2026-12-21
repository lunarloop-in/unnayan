import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import { dispatchN8nWebhook } from "@/lib/n8n";
import {
  calculateStayPricing,
  computeNights,
  generateBookingCode,
} from "@/lib/utils";
import { SEED_ROOMS, UNNAYAN_PROPERTY } from "@/lib/seed-data";

const createBookingSchema = z.object({
  room_id: z.string().min(1),
  source: z.enum(["pos_qr", "pos_caretaker", "whatsapp_online", "direct_web"]),
  check_in: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  check_out: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  adults_count: z.number().int().min(1).max(12).default(1),
  children_count: z.number().int().min(0).max(8).default(0),
  primary_guest_name: z.string().min(2),
  primary_guest_phone: z.string().min(7),
  primary_guest_email: z.string().email().optional().or(z.literal("")),
  primary_guest_address: z.string().optional(),
  notes: z.string().optional(),
  payment_method: z.enum(["upi", "cash", "razorpay", "phonepe"]).optional().nullable(),
});

export async function POST(request: Request) {
  try {
    const raw = await request.json();
    const parsed = createBookingSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid booking details", issues: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const nights = computeNights(input.check_in, input.check_out);
    if (nights <= 0) {
      return NextResponse.json(
        { error: "Check-out date must be after check-in date." },
        { status: 400 }
      );
    }

    const admin = createAdminSupabaseClient();
    const bookingCode = generateBookingCode("UH");

    if (admin) {
      // Expire abandoned online checkout holds before atomic insert
      await admin.rpc("expire_stale_booking_holds");

      const { data: room, error: roomErr } = await admin
        .from("rooms")
        .select("id, property_id, name, price_per_night")
        .eq("id", input.room_id)
        .single();

      if (roomErr || !room) {
        return NextResponse.json({ error: "Room not found" }, { status: 404 });
      }

      const pricing = calculateStayPricing(
        Number(room.price_per_night),
        nights,
        UNNAYAN_PROPERTY.gst_rate
      );

      const { data: created, error: insertErr } = await admin
        .from("bookings")
        .insert({
          booking_code: bookingCode,
          property_id: room.property_id,
          room_id: room.id,
          source: input.source,
          status: "pending",
          check_in: input.check_in,
          check_out: input.check_out,
          adults_count: input.adults_count,
          children_count: input.children_count,
          subtotal_amount: pricing.subtotal,
          gst_amount: pricing.gst,
          discount_amount: 0,
          total_amount: pricing.total,
          payment_status: "unpaid",
          payment_method: input.payment_method ?? null,
          primary_guest_name: input.primary_guest_name,
          primary_guest_phone: input.primary_guest_phone,
          primary_guest_email: input.primary_guest_email || null,
          primary_guest_address: input.primary_guest_address || null,
          notes: input.notes || null,
          hold_expires_at:
            input.source === "whatsapp_online" || input.source === "direct_web"
              ? new Date(Date.now() + 15 * 60 * 1000).toISOString()
              : null,
        })
        .select()
        .single();

      if (insertErr) {
        // PostgreSQL exclusion_violation = 23P01
        if (insertErr.code === "23P01") {
          return NextResponse.json(
            {
              error:
                "This room is already reserved for the selected dates. Please choose different dates or another suite.",
            },
            { status: 409 }
          );
        }
        return NextResponse.json({ error: insertErr.message }, { status: 500 });
      }

      await dispatchN8nWebhook({
        eventType: "booking.confirmed",
        endpointUrl: process.env.N8N_BOOKING_CONFIRMED_WEBHOOK_URL,
        propertySlug: UNNAYAN_PROPERTY.slug,
        payload: { booking: created, room_name: room.name },
      });

      return NextResponse.json({ booking: created, mode: "supabase" }, { status: 201 });
    }

    // Sandbox response when Supabase service key is not configured
    const room = SEED_ROOMS.find((r) => r.id === input.room_id);
    if (!room) {
      return NextResponse.json({ error: "Room not found" }, { status: 404 });
    }
    const pricing = calculateStayPricing(
      room.price_per_night,
      nights,
      UNNAYAN_PROPERTY.gst_rate
    );

    return NextResponse.json(
      {
        mode: "sandbox",
        booking: {
          booking_code: bookingCode,
          room_id: room.id,
          room_name: room.name,
          ...pricing,
          total_amount: pricing.total,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
