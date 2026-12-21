import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { SEED_BOOKINGS, UNNAYAN_PROPERTY } from "@/lib/seed-data";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const slug = searchParams.get("property") || UNNAYAN_PROPERTY.slug;
  const supabase = await createServerSupabaseClient();

  if (supabase) {
    const { data, error } = await supabase.rpc("get_room_unavailable_ranges", {
      p_property_slug: slug,
    });
    if (!error && Array.isArray(data)) {
      return NextResponse.json({ ranges: data, source: "supabase" });
    }
  }

  // PII-safe fallback returning ONLY room_id, check_in, check_out
  const ranges = SEED_BOOKINGS.filter((b) =>
    ["pending", "confirmed", "checked_in"].includes(b.status)
  ).map((b) => ({
    room_id: b.room_id,
    check_in: b.check_in,
    check_out: b.check_out,
  }));

  return NextResponse.json({ ranges, source: "sandbox" });
}
