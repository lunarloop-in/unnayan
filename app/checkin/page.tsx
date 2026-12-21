"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { BookingCheckinForm } from "@/components/booking-checkin-form";
import { useHomestay } from "@/lib/store-context";

function CheckInInner() {
  const searchParams = useSearchParams();
  const room = searchParams.get("room") ?? undefined;
  return (
    <BookingCheckinForm
      mode="walkin_qr"
      initialRoomId={room}
      initialCheckIn="2026-12-21"
      initialCheckOut="2026-12-23"
      initialGuests={2}
    />
  );
}

export default function CheckInPage() {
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
              Front-Desk QR Check-In
            </span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-light uppercase tracking-[0.14em] text-obsidian">
            Walk-In Guest Registration
          </h1>
          <p className="text-xs text-slate-ink max-w-xl leading-relaxed">
            Welcome to Unnayan Homes. Complete your guest registry and ID upload
            once, then pay the full stay amount via UPI or Cash at reception.
          </p>
        </div>
      </section>

      <main className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-12 flex-1">
        <Suspense
          fallback={
            <div className="border border-hairline p-10 text-center text-xs uppercase tracking-[0.14em] text-muted-ink">
              Loading check-in form…
            </div>
          }
        >
          <CheckInInner />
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
