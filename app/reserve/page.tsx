"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { BookingCheckinForm } from "@/components/booking-checkin-form";
import { useHomestay } from "@/lib/store-context";

function ReservePageInner() {
  const searchParams = useSearchParams();
  const roomsParam = searchParams.get("rooms") ?? searchParams.get("room") ?? "";
  const initialRoomIds = roomsParam
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const initialWholeVilla = searchParams.get("villa") === "1";
  const checkIn = searchParams.get("checkIn") ?? "2026-12-22";
  const checkOut = searchParams.get("checkOut") ?? "2026-12-24";
  const guests = Number(searchParams.get("guests") ?? "2") || 2;

  return (
    <BookingCheckinForm
      mode="online"
      initialRoomIds={initialRoomIds}
      initialWholeVilla={initialWholeVilla}
      initialCheckIn={checkIn}
      initialCheckOut={checkOut}
      initialGuests={guests}
    />
  );
}

export default function ReservePage() {
  const { property } = useHomestay();

  return (
    <div className="min-h-screen flex flex-col bg-canvas">
      <SiteHeader
        phone={property.phone ?? undefined}
        email={property.email ?? undefined}
      />

      <section className="editorial-mist-band border-b border-hairline py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-2">
          <div className="flex items-center gap-3">
            <span className="h-px w-8 bg-brass" />
            <span className="font-display text-[10.5px] uppercase tracking-[0.2em] text-brass-dark font-medium">
              Direct Reservation · {property.online_deposit_percent}% Online Deposit
            </span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-light uppercase tracking-[0.14em] text-obsidian">
            Reserve Your Stay
          </h1>
          <p className="text-xs text-slate-ink max-w-2xl leading-relaxed">
            Book a single suite, combine 2–3 rooms together, or reserve the
            entire private villa. Complete check-in IDs and confirm with the
            compulsory {property.online_deposit_percent}% online deposit — settle
            the remaining {100 - property.online_deposit_percent}% on arrival.
          </p>
        </div>
      </section>

      <main className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-12 flex-1">
        <Suspense
          fallback={
            <div className="border border-hairline p-10 text-center text-xs uppercase tracking-[0.14em] text-muted-ink">
              Loading reservation form…
            </div>
          }
        >
          <ReservePageInner />
        </Suspense>
      </main>

      <SiteFooter
        propertyName={property.name}
        address={`${property.address}, ${property.city}, ${property.state}`}
        phone={property.phone ?? undefined}
        email={property.email ?? undefined}
      />
    </div>
  );
}
