import { NextResponse } from "next/server";
import { z } from "zod";
import { dispatchN8nWebhook } from "@/lib/n8n";
import { UNNAYAN_PROPERTY } from "@/lib/seed-data";

const dispatchSchema = z.object({
  eventType: z.enum([
    "booking.confirmed",
    "booking.checked_out",
    "payment.verified",
    "webhook.test",
  ]),
  endpointUrl: z.string().url().optional().nullable(),
  propertySlug: z.string().optional(),
  payload: z.record(z.string(), z.unknown()).optional(),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = dispatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid webhook payload" }, { status: 400 });
    }

    const fallbackUrl =
      parsed.data.eventType === "booking.checked_out"
        ? process.env.N8N_POST_CHECKOUT_REVIEW_WEBHOOK_URL
        : process.env.N8N_BOOKING_CONFIRMED_WEBHOOK_URL;

    const result = await dispatchN8nWebhook({
      eventType: parsed.data.eventType,
      endpointUrl: parsed.data.endpointUrl || fallbackUrl || null,
      propertySlug: parsed.data.propertySlug || UNNAYAN_PROPERTY.slug,
      payload: parsed.data.payload ?? {},
    });

    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Dispatch failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
