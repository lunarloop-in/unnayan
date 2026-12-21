import { NextResponse } from "next/server";
import { verifyRazorpayWebhookSignature } from "@/lib/razorpay";
import {
  createAdminSupabaseClient,
  UPOS_TABLES,
} from "@/lib/supabase/server";
import { dispatchN8nWebhook } from "@/lib/n8n";
import { UNNAYAN_PROPERTY } from "@/lib/seed-data";

export async function POST(request: Request) {
  const rawBody = await request.text();
  const signature = request.headers.get("x-razorpay-signature") ?? "";
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;

  if (secret) {
    const valid = verifyRazorpayWebhookSignature(rawBody, signature, secret);
    if (!valid) {
      return NextResponse.json({ error: "Invalid webhook signature" }, { status: 401 });
    }
  }

  let event: {
    event?: string;
    payload?: {
      payment?: {
        entity?: {
          id?: string;
          order_id?: string;
          amount?: number;
          notes?: { booking_id?: string; booking_code?: string };
        };
      };
    };
  };

  try {
    event = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Malformed JSON payload" }, { status: 400 });
  }

  const paymentEntity = event.payload?.payment?.entity;
  const admin = createAdminSupabaseClient();

  if (event.event === "payment.captured" && paymentEntity && admin) {
    const bookingId = paymentEntity.notes?.booking_id;
    if (bookingId) {
      await admin
        .from(UPOS_TABLES.bookings)
        .update({
          payment_status: "deposit_paid",
          payment_method: "razorpay",
          status: "confirmed",
          paid_amount: (paymentEntity.amount ?? 0) / 100,
          hold_expires_at: null,
        })
        .eq("id", bookingId);

      await admin.from(UPOS_TABLES.payments).upsert(
        {
          property_id: UNNAYAN_PROPERTY.id,
          booking_id: bookingId,
          amount: (paymentEntity.amount ?? 0) / 100,
          method: "razorpay",
          direction: "credit",
          status: "captured",
          gateway_order_id: paymentEntity.order_id ?? null,
          gateway_payment_id: paymentEntity.id ?? null,
          gateway_signature: signature || null,
          paid_at: new Date().toISOString(),
        },
        { onConflict: "gateway_payment_id" }
      );

      await dispatchN8nWebhook({
        eventType: "booking.confirmed",
        endpointUrl: process.env.N8N_BOOKING_CONFIRMED_WEBHOOK_URL,
        propertySlug: UNNAYAN_PROPERTY.slug,
        payload: {
          booking_id: bookingId,
          booking_code: paymentEntity.notes?.booking_code,
          payment_id: paymentEntity.id,
        },
      });
    }
  }

  return NextResponse.json({ received: true, event: event.event ?? "unknown" });
}
