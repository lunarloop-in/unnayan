import { NextResponse } from "next/server";
import {
  createAdminSupabaseClient,
  UPOS_BUCKETS,
  UPOS_TABLES,
} from "@/lib/supabase/server";
import { UNNAYAN_PROPERTY } from "@/lib/seed-data";

export async function GET() {
  const admin = createAdminSupabaseClient();
  if (!admin) {
    return NextResponse.json({ connected: false, reason: "missing_env" });
  }

  try {
    const slug = process.env.DEFAULT_PROPERTY_SLUG || UNNAYAN_PROPERTY.slug;
    const { data: property, error: propErr } = await admin
      .from(UPOS_TABLES.properties)
      .select("*")
      .eq("slug", slug)
      .single();

    if (propErr || !property) {
      return NextResponse.json(
        { connected: false, reason: propErr?.message || "property_not_found" },
        { status: 500 }
      );
    }

    const [roomsRes, bookingsRes, guestsRes, paymentsRes, logsRes, galleryRes] =
      await Promise.all([
        admin
          .from(UPOS_TABLES.rooms)
          .select("*")
          .eq("property_id", property.id)
          .order("display_order", { ascending: true }),
        admin
          .from(UPOS_TABLES.bookings)
          .select("*")
          .eq("property_id", property.id)
          .order("created_at", { ascending: false }),
        admin
          .from(UPOS_TABLES.bookingGuests)
          .select("*")
          .eq("property_id", property.id)
          .order("created_at", { ascending: true }),
        admin
          .from(UPOS_TABLES.payments)
          .select("*")
          .eq("property_id", property.id)
          .order("created_at", { ascending: false }),
        admin
          .from(UPOS_TABLES.webhookLogs)
          .select("*")
          .eq("property_id", property.id)
          .order("created_at", { ascending: false })
          .limit(50),
        admin
          .from(UPOS_TABLES.gallery)
          .select("*")
          .eq("property_id", property.id)
          .order("display_order", { ascending: true }),
      ]);

    const guestsByBooking = new Map<string, Array<Record<string, unknown>>>();
    for (const g of guestsRes.data ?? []) {
      const list = guestsByBooking.get(g.booking_id) ?? [];
      list.push(g);
      guestsByBooking.set(g.booking_id, list);
    }

    const rooms = (roomsRes.data ?? []).map((r) => ({
      ...r,
      price_per_night: Number(r.price_per_night),
      photos: Array.isArray(r.photos) ? r.photos : [],
    }));
    const roomMap = new Map(rooms.map((r) => [r.id, r]));

    const bookings = (bookingsRes.data ?? []).map((b) => {
      const ids: string[] =
        Array.isArray(b.room_ids) && b.room_ids.length > 0
          ? b.room_ids
          : [b.room_id];
      const names = ids
        .map((id) => roomMap.get(id)?.name)
        .filter(Boolean)
        .join(" + ");
      return {
        ...b,
        room_ids: ids,
        room_name: b.is_whole_villa
          ? `Whole Villa (${ids.length} Suites)`
          : names || roomMap.get(b.room_id)?.name || "Suite",
        room_number: b.is_whole_villa
          ? "ALL"
          : ids
              .map((id) => roomMap.get(id)?.room_number)
              .filter(Boolean)
              .join(", "),
        subtotal_amount: Number(b.subtotal_amount),
        gst_amount: Number(b.gst_amount),
        discount_amount: Number(b.discount_amount),
        total_amount: Number(b.total_amount),
        deposit_amount: Number(b.deposit_amount),
        paid_amount: Number(b.paid_amount),
        balance_due: Number(b.balance_due),
        guests: guestsByBooking.get(b.id) ?? [],
      };
    });
    const bookingMap = new Map(bookings.map((b) => [b.id, b]));

    const payments = (paymentsRes.data ?? []).map((p) => {
      const bk = bookingMap.get(p.booking_id);
      return {
        ...p,
        amount: Number(p.amount),
        booking_code: bk?.booking_code,
        guest_name: bk?.primary_guest_name,
        room_name: bk?.room_name,
      };
    });

    const webhookLogs = (logsRes.data ?? []).map((l) => ({
      ...l,
      booking_code: l.booking_id ? bookingMap.get(l.booking_id)?.booking_code ?? null : null,
    }));

    return NextResponse.json({
      connected: true,
      property: {
        ...property,
        gst_rate: Number(property.gst_rate),
        online_deposit_percent: Number(property.online_deposit_percent),
        whole_villa_price: Number(property.whole_villa_price),
      },
      rooms,
      bookings,
      payments,
      webhookLogs,
      gallery: galleryRes.data ?? [],
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Supabase sync error";
    return NextResponse.json({ connected: false, error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const admin = createAdminSupabaseClient();
  if (!admin) {
    return NextResponse.json({ ok: false, reason: "missing_env" });
  }

  try {
    const body = (await request.json()) as {
      action: string;
      payload?: Record<string, unknown>;
    };
    const payload = body.payload ?? {};

    switch (body.action) {
      case "save_room": {
        const id = payload.id as string | undefined;
        const isUuid =
          typeof id === "string" &&
          /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
        const row = {
          property_id: (payload.property_id as string) || UNNAYAN_PROPERTY.id,
          name: payload.name,
          slug: payload.slug,
          room_number: payload.room_number ?? null,
          category: payload.category ?? "Suite",
          short_description: payload.short_description ?? "",
          description: payload.description ?? "",
          price_per_night: Number(payload.price_per_night) || 5000,
          max_guests: Number(payload.max_guests) || 2,
          size_sqft: payload.size_sqft ? Number(payload.size_sqft) : null,
          bed_config: payload.bed_config ?? null,
          amenities: Array.isArray(payload.amenities) ? payload.amenities : [],
          photos: Array.isArray(payload.photos) ? payload.photos : [],
          is_featured: Boolean(payload.is_featured),
          display_order: Number(payload.display_order) || 1,
          is_active: payload.is_active !== false,
        };
        if (isUuid) {
          const { data, error } = await admin
            .from(UPOS_TABLES.rooms)
            .update(row)
            .eq("id", id)
            .select()
            .single();
          if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
          return NextResponse.json({ ok: true, data });
        }
        const { data, error } = await admin
          .from(UPOS_TABLES.rooms)
          .insert(row)
          .select()
          .single();
        if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
        return NextResponse.json({ ok: true, data });
      }

      case "delete_room": {
        const { error } = await admin
          .from(UPOS_TABLES.rooms)
          .delete()
          .eq("id", String(payload.id));
        if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
        return NextResponse.json({ ok: true });
      }

      case "toggle_room": {
        const { error } = await admin
          .from(UPOS_TABLES.rooms)
          .update({ is_active: Boolean(payload.is_active) })
          .eq("id", String(payload.id));
        if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
        return NextResponse.json({ ok: true });
      }

      case "update_property": {
        const propertyId = String(payload.id || UNNAYAN_PROPERTY.id);
        const allowed: Record<string, unknown> = {};
        for (const k of [
          "whole_villa_price",
          "online_deposit_percent",
          "caretaker_pin",
          "gst_rate",
          "upi_id",
          "whatsapp_webhook_url",
          "review_webhook_url",
          "google_review_url",
        ]) {
          if (k in payload) allowed[k] = payload[k];
        }
        const { error } = await admin
          .from(UPOS_TABLES.properties)
          .update(allowed)
          .eq("id", propertyId);
        if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
        return NextResponse.json({ ok: true });
      }

      case "update_booking_status": {
        const status = String(payload.status);
        const patch: Record<string, unknown> = { status };
        if (status === "checked_in") patch.checked_in_at = new Date().toISOString();
        if (status === "checked_out") patch.checked_out_at = new Date().toISOString();
        if (status === "cancelled") patch.cancelled_at = new Date().toISOString();
        const { error } = await admin
          .from(UPOS_TABLES.bookings)
          .update(patch)
          .eq("id", String(payload.id));
        if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
        return NextResponse.json({ ok: true });
      }

      case "record_payment": {
        const bookingId = String(payload.booking_id);
        const amount = Number(payload.amount);
        const method = String(payload.method);
        const { error: bkErr } = await admin
          .from(UPOS_TABLES.bookings)
          .update({
            payment_status: "paid",
            payment_method: method,
            paid_amount: Number(payload.total_amount),
            balance_due: 0,
            status: payload.current_status === "pending" ? "confirmed" : payload.current_status,
          })
          .eq("id", bookingId);
        if (bkErr) return NextResponse.json({ ok: false, error: bkErr.message }, { status: 500 });

        const { error: payErr } = await admin.from(UPOS_TABLES.payments).insert({
          property_id: UNNAYAN_PROPERTY.id,
          booking_id: bookingId,
          amount,
          method,
          direction: "credit",
          status: method === "razorpay" || method === "phonepe" ? "captured" : "verified",
          reference_no: payload.reference_no ? String(payload.reference_no) : null,
          notes: "Recorded via Unnayan Homes POS / Admin",
          paid_at: new Date().toISOString(),
        });
        if (payErr) return NextResponse.json({ ok: false, error: payErr.message }, { status: 500 });
        return NextResponse.json({ ok: true });
      }

      case "create_booking": {
        const { data: insertedBooking, error } = await admin
          .from(UPOS_TABLES.bookings)
          .insert({
            booking_code: payload.booking_code,
            property_id: UNNAYAN_PROPERTY.id,
            room_id: payload.room_id,
            room_ids: payload.room_ids,
            is_whole_villa: Boolean(payload.is_whole_villa),
            source: payload.source,
            status: payload.status,
            check_in: payload.check_in,
            check_out: payload.check_out,
            adults_count: payload.adults_count,
            children_count: payload.children_count,
            subtotal_amount: payload.subtotal_amount,
            gst_amount: payload.gst_amount,
            discount_amount: payload.discount_amount ?? 0,
            total_amount: payload.total_amount,
            deposit_amount: payload.deposit_amount ?? 0,
            paid_amount: payload.paid_amount ?? 0,
            balance_due: payload.balance_due ?? 0,
            payment_status: payload.payment_status,
            payment_method: payload.payment_method ?? null,
            primary_guest_name: payload.primary_guest_name,
            primary_guest_phone: payload.primary_guest_phone,
            primary_guest_email: payload.primary_guest_email ?? null,
            primary_guest_address: payload.primary_guest_address ?? null,
            notes: payload.notes ?? null,
          })
          .select("id")
          .single();
        if (error || !insertedBooking) {
          return NextResponse.json(
            { ok: false, error: error?.message || "Failed to save booking" },
            { status: 500 }
          );
        }

        const guestsList = Array.isArray(payload.guests)
          ? (payload.guests as Array<Record<string, unknown>>)
          : [];
        if (guestsList.length > 0) {
          const guestRows = guestsList.map((g) => ({
            property_id: UNNAYAN_PROPERTY.id,
            booking_id: insertedBooking.id,
            full_name: String(g.full_name || "Guest"),
            age: typeof g.age === "number" ? g.age : null,
            is_primary: Boolean(g.is_primary),
            id_type: g.id_type ? String(g.id_type) : null,
            id_last4: g.id_last4 ? String(g.id_last4).slice(-4) : null,
            id_document_path: g.id_document_path
              ? String(g.id_document_path)
              : null,
          }));
          await admin.from(UPOS_TABLES.bookingGuests).insert(guestRows);
        }

        if (Number(payload.paid_amount ?? 0) > 0 && payload.payment_method) {
          await admin.from(UPOS_TABLES.payments).insert({
            property_id: UNNAYAN_PROPERTY.id,
            booking_id: insertedBooking.id,
            amount: Number(payload.paid_amount),
            method: String(payload.payment_method),
            direction: "credit",
            status:
              payload.payment_method === "razorpay" ||
              payload.payment_method === "phonepe"
                ? "captured"
                : "verified",
            reference_no: payload.reference_no ? String(payload.reference_no) : null,
            notes:
              payload.payment_status === "deposit_paid"
                ? "Compulsory 20% online booking deposit"
                : "Paid at booking",
            paid_at: new Date().toISOString(),
          });
        }

        return NextResponse.json({ ok: true, id: insertedBooking.id });
      }

      case "get_id_signed_url": {
        const path = String(payload.path || "");
        if (!path.startsWith(`${UNNAYAN_PROPERTY.id}/`)) {
          return NextResponse.json({ ok: false, error: "Invalid path" }, { status: 400 });
        }
        const { data, error } = await admin.storage
          .from(UPOS_BUCKETS.guestIds)
          .createSignedUrl(path, 60);
        if (error || !data?.signedUrl) {
          return NextResponse.json(
            { ok: false, error: error?.message || "Could not sign URL" },
            { status: 500 }
          );
        }
        return NextResponse.json({ ok: true, url: data.signedUrl });
      }

      default:
        return NextResponse.json({ ok: false, error: "Unknown action" }, { status: 400 });
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : "Sync mutation error";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
