import { NextResponse } from "next/server";
import { z } from "zod";
import {
  createAdminSupabaseClient,
  UPOS_TABLES,
} from "@/lib/supabase/server";

const callbackSchema = z.object({
  booking_id: z.string().min(1),
  sent_at: z.string().optional(),
});

export async function POST(request: Request) {
  const expectedToken = process.env.N8N_CALLBACK_TOKEN;
  if (expectedToken) {
    const auth = request.headers.get("authorization") ?? "";
    if (auth !== `Bearer ${expectedToken}`) {
      return NextResponse.json({ error: "Unauthorized callback" }, { status: 401 });
    }
  }

  try {
    const body = await request.json();
    const parsed = callbackSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid callback payload" }, { status: 400 });
    }

    const admin = createAdminSupabaseClient();
    const timestamp = parsed.data.sent_at || new Date().toISOString();

    if (admin) {
      const { error } = await admin
        .from(UPOS_TABLES.bookings)
        .update({ review_sent_at: timestamp })
        .eq("id", parsed.data.booking_id);
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
    }

    return NextResponse.json({
      ok: true,
      booking_id: parsed.data.booking_id,
      review_sent_at: timestamp,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Callback failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
