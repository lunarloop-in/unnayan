import { NextResponse } from "next/server";
import {
  createAdminSupabaseClient,
  UPOS_BUCKETS,
} from "@/lib/supabase/server";
import { UNNAYAN_PROPERTY } from "@/lib/seed-data";

const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
]);
const MAX_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get("file");
    const folder = String(formData.get("folder") || "temp-checkin")
      .replace(/[^a-zA-Z0-9_-]/g, "")
      .slice(0, 60);

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }
    if (!ALLOWED_TYPES.has(file.type)) {
      return NextResponse.json(
        { error: "Only JPG, PNG, WebP, or PDF files are allowed." },
        { status: 400 }
      );
    }
    if (file.size > MAX_SIZE_BYTES) {
      return NextResponse.json(
        { error: "Each ID document must be 5 MB or smaller." },
        { status: 400 }
      );
    }

    const safeName = file.name
      .replace(/[^a-zA-Z0-9._-]/g, "_")
      .slice(0, 80);
    const storagePath = `${UNNAYAN_PROPERTY.id}/${folder}/${Date.now()}-${safeName}`;

    const admin = createAdminSupabaseClient();
    if (!admin) {
      return NextResponse.json({
        ok: true,
        mode: "sandbox",
        path: storagePath,
        fileName: file.name,
      });
    }

    const bytes = await file.arrayBuffer();
    const { error } = await admin.storage
      .from(UPOS_BUCKETS.guestIds)
      .upload(storagePath, bytes, {
        contentType: file.type,
        upsert: false,
      });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      ok: true,
      mode: "supabase",
      bucket: UPOS_BUCKETS.guestIds,
      path: storagePath,
      fileName: file.name,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Upload failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
