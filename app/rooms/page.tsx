"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, useMemo } from "react";
import {
  Calendar,
  Users,
  Maximize2,
  BedDouble,
  Check,
  XCircle,
  ChevronRight,
  Sparkles,
  Home,
  Plus,
} from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { FaqSection } from "@/components/faq-section";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input, Label } from "@/components/ui/input";
import { useHomestay } from "@/lib/store-context";
import { ROOMS_FAQS } from "@/lib/seed-data";
import { calculateStayPricing, computeNights, formatINR } from "@/lib/utils";

export default function RoomsPage() {
  const { property, rooms, checkRoomAvailable, checkMultipleRoomsAvailable } = useHomestay();
  const [checkIn, setCheckIn] = useState("2026-12-22");
  const [checkOut, setCheckOut] = useState("2026-12-24");
  const [guests, setGuests] = useState(2);
  const [selectedRoomIds, setSelectedRoomIds] = useState<string[]>([]);
  const [activePhotoMap, setActivePhotoMap] = useState<Record<string, number>>({});

  const activeRooms = useMemo(
    () =>
      rooms
        .filter((r) => r.is_active)
        .sort((a, b) => a.display_order - b.display_order),
    [rooms]
  );

  const nights = useMemo(() => computeNights(checkIn, checkOut), [checkIn, checkOut]);

  const wholeVillaCapacity = activeRooms.reduce((sum, r) => sum + r.max_guests, 0);
  const sumIndividualNightly = activeRooms.reduce((sum, r) => sum + r.price_per_night, 0);
  const villaSavings = Math.max(0, sumIndividualNightly - property.whole_villa_price);
  const villaAvailability = checkMultipleRoomsAvailable(
    activeRooms.map((r) => r.id),
    checkIn,
    checkOut
  );
  const villaPricing = calculateStayPricing(
    property.whole_villa_price,
    Math.max(1, nights),
    property.gst_rate,
    0,
    property.online_deposit_percent
  );

  const toggleRoomSelect = (roomId: string) => {
    setSelectedRoomIds((prev) =>
      prev.includes(roomId) ? prev.filter((id) => id !== roomId) : [...prev, roomId]
    );
  };

  const selectedRooms = activeRooms.filter((r) => selectedRoomIds.includes(r.id));
  const selectedNightlyTotal = selectedRooms.reduce((s, r) => s + r.price_per_night, 0);
  const selectedPricing = calculateStayPricing(
    selectedNightlyTotal,
    Math.max(1, nights),
    property.gst_rate,
    0,
    property.online_deposit_percent
  );

  const multiReserveHref = `/reserve?rooms=${selectedRoomIds.join(",")}&checkIn=${checkIn}&checkOut=${checkOut}&guests=${guests}`;
  const villaReserveHref = `/reserve?villa=1&checkIn=${checkIn}&checkOut=${checkOut}&guests=${Math.min(wholeVillaCapacity, Math.max(guests, 6))}`;

  return (
    <div className="min-h-screen flex flex-col bg-canvas">
      <SiteHeader
        phone={property.phone ?? undefined}
        email={property.email ?? undefined}
      />

      {/* Editorial Banner + Date Bar */}
      <section className="editorial-mist-band border-b border-hairline py-14 sm:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <div className="flex items-center gap-3">
                <span className="h-px w-8 bg-brass" />
                <span className="font-display text-[10.5px] uppercase tracking-[0.2em] text-brass-dark font-medium">
                  Individual Suites · Multi-Room · Whole Villa
                </span>
              </div>
              <h1 className="font-display text-2xl sm:text-4xl font-light uppercase tracking-[0.14em] text-obsidian">
                Rooms & Whole Villa
              </h1>
              <p className="text-[13px] leading-relaxed text-slate-ink">
                Select one suite, combine <strong>2 or 3 rooms</strong> in one
                booking, or reserve the <strong>entire private villa</strong>.
                Online reservations require a compulsory{" "}
                <strong>{property.online_deposit_percent}% deposit</strong>.
              </p>
            </div>
            <Button asChild variant="outline" size="default" className="shrink-0">
              <a href="#whole-villa">
                <Home className="h-3.5 w-3.5 text-brass" />
                <span>Jump to Whole Villa</span>
              </a>
            </Button>
          </div>

          {/* Availability Filter Bar */}
          <div className="bg-canvas border border-obsidian p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-4 items-end">
            <div className="lg:col-span-4 space-y-1.5">
              <Label htmlFor="rooms-check-in" className="inline-flex items-center gap-1.5">
                <Calendar className="h-3 w-3 text-brass" />
                Check-In Date
              </Label>
              <Input
                id="rooms-check-in"
                type="date"
                value={checkIn}
                onChange={(e) => {
                  const next = e.target.value;
                  setCheckIn(next);
                  if (next && next >= checkOut) {
                    const [y, m, d] = next.split("-").map(Number);
                    const dt = new Date(y, m - 1, d + 1);
                    const iso = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
                    setCheckOut(iso);
                  }
                }}
              />
            </div>

            <div className="lg:col-span-4 space-y-1.5">
              <Label htmlFor="rooms-check-out" className="inline-flex items-center gap-1.5">
                <Calendar className="h-3 w-3 text-brass" />
                Check-Out Date
              </Label>
              <Input
                id="rooms-check-out"
                type="date"
                min={checkIn}
                value={checkOut}
                onChange={(e) => setCheckOut(e.target.value)}
              />
            </div>

            <div className="lg:col-span-2 space-y-1.5">
              <Label htmlFor="rooms-guests" className="inline-flex items-center gap-1.5">
                <Users className="h-3 w-3 text-brass" />
                Guests
              </Label>
              <Input
                id="rooms-guests"
                type="number"
                min={1}
                max={wholeVillaCapacity}
                value={guests}
                onChange={(e) => setGuests(Math.max(1, Number(e.target.value) || 1))}
              />
            </div>

            <div className="lg:col-span-2 text-left sm:text-right">
              <p className="font-display text-[10px] uppercase tracking-[0.14em] text-muted-ink">
                Selected Stay
              </p>
              <p className="font-display text-sm font-medium uppercase tracking-[0.1em] text-obsidian tabular-nums mt-0.5">
                {nights > 0 ? `${nights} Night${nights > 1 ? "s" : ""}` : "Select dates"}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Suite Gallery with Multi-Room Selection */}
      <section className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-14 space-y-10 flex-1">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-hairline pb-4">
          <h2 className="font-display text-sm font-medium uppercase tracking-[0.16em] text-obsidian">
            Individual Suites · Click “Add to Booking” to Combine 2–3+ Rooms
          </h2>
          {selectedRoomIds.length > 0 && (
            <button
              type="button"
              onClick={() => setSelectedRoomIds([])}
              className="text-xs text-muted-ink hover:text-obsidian underline cursor-pointer text-left"
            >
              Clear selection ({selectedRoomIds.length})
            </button>
          )}
        </div>

        {activeRooms.map((room) => {
          const available =
            nights > 0 ? checkRoomAvailable(room.id, checkIn, checkOut) : true;
          const isSelected = selectedRoomIds.includes(room.id);
          const photoIdx = activePhotoMap[room.id] ?? 0;
          const currentPhoto = room.photos[photoIdx] || room.photos[0];
          const pricing = calculateStayPricing(
            room.price_per_night,
            Math.max(1, nights),
            property.gst_rate,
            0,
            property.online_deposit_percent
          );

          return (
            <article
              key={room.id}
              id={room.slug}
              className={`grid grid-cols-1 lg:grid-cols-12 border bg-canvas transition-colors ${
                isSelected ? "border-obsidian ring-1 ring-obsidian" : "border-hairline hover:border-obsidian/40"
              }`}
            >
              {/* Gallery Column */}
              <div className="lg:col-span-6 flex flex-col border-b lg:border-b-0 lg:border-r border-hairline">
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-mist">
                  <Image
                    src={currentPhoto}
                    alt={room.name}
                    fill
                    sizes="(max-width: 1024px) 100vw, 50vw"
                    className="object-cover"
                  />
                  <div className="absolute top-4 left-4 flex items-center gap-2">
                    <span className="room-overlay-strip px-3 py-1 font-display text-[9.5px] uppercase tracking-[0.14em] text-white">
                      Room {room.room_number} · {room.category}
                    </span>
                    {room.is_featured && (
                      <Badge variant="brass" className="bg-obsidian/90 text-brass border-brass/50">
                        <Sparkles className="h-2.5 w-2.5" />
                        Signature
                      </Badge>
                    )}
                  </div>
                </div>
                {room.photos.length > 1 && (
                  <div className="flex items-center gap-2 p-2.5 bg-mist border-t border-hairline">
                    {room.photos.map((photo, idx) => (
                      <button
                        key={photo}
                        type="button"
                        onClick={() =>
                          setActivePhotoMap((prev) => ({ ...prev, [room.id]: idx }))
                        }
                        className={`relative h-14 w-24 overflow-hidden border cursor-pointer ${
                          idx === photoIdx
                            ? "border-obsidian ring-1 ring-obsidian"
                            : "border-hairline opacity-70 hover:opacity-100"
                        }`}
                      >
                        <Image
                          src={photo}
                          alt={`${room.name} view ${idx + 1}`}
                          fill
                          sizes="96px"
                          className="object-cover"
                        />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Details Column */}
              <div className="lg:col-span-6 p-7 sm:p-9 flex flex-col justify-between gap-6">
                <div className="space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h3 className="font-display text-xl sm:text-2xl font-normal uppercase tracking-[0.14em] text-obsidian">
                        {room.name}
                      </h3>
                      <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted-ink mt-2">
                        <span className="inline-flex items-center gap-1.5">
                          <Users className="h-3.5 w-3.5 text-brass" />
                          Up to {room.max_guests} guests
                        </span>
                        {room.size_sqft && (
                          <span className="inline-flex items-center gap-1.5">
                            <Maximize2 className="h-3.5 w-3.5 text-brass" />
                            {room.size_sqft} sq ft
                          </span>
                        )}
                        {room.bed_config && (
                          <span className="inline-flex items-center gap-1.5">
                            <BedDouble className="h-3.5 w-3.5 text-brass" />
                            {room.bed_config}
                          </span>
                        )}
                      </div>
                    </div>

                    {available ? (
                      <Badge variant="success">
                        <Check className="h-3 w-3" />
                        Available
                      </Badge>
                    ) : (
                      <Badge variant="danger">
                        <XCircle className="h-3 w-3" />
                        Reserved
                      </Badge>
                    )}
                  </div>

                  <p className="text-[13.5px] leading-[1.75] text-slate-ink">
                    {room.description}
                  </p>

                  <div className="flex flex-wrap gap-2 pt-1">
                    {room.amenities.map((amenity) => (
                      <span
                        key={amenity}
                        className="border border-hairline bg-mist px-2.5 py-1 text-[11px] text-slate-ink"
                      >
                        {amenity}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Rate + Single/Multi Selection Footer */}
                <div className="border-t border-hairline pt-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                  <div className="space-y-1">
                    <p className="flex items-baseline gap-1.5 tabular-nums">
                      <span className="font-display text-2xl font-medium text-brass-dark tracking-[0.04em]">
                        {formatINR(room.price_per_night)}
                      </span>
                      <span className="text-xs text-muted-ink">/ night</span>
                    </p>
                    <p className="text-[11px] text-muted-ink tabular-nums">
                      {property.online_deposit_percent}% online deposit:{" "}
                      <span className="text-obsidian font-medium">
                        {formatINR(pricing.depositAmount)}
                      </span>{" "}
                      ({nights} night{nights > 1 ? "s" : ""})
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    {available ? (
                      <>
                        <Button
                          variant={isSelected ? "brass" : "outline"}
                          onClick={() => toggleRoomSelect(room.id)}
                        >
                          {isSelected ? (
                            <>
                              <Check className="h-3.5 w-3.5" />
                              <span>Added</span>
                            </>
                          ) : (
                            <>
                              <Plus className="h-3.5 w-3.5" />
                              <span>Add to Booking</span>
                            </>
                          )}
                        </Button>
                        <Button asChild>
                          <Link
                            href={`/reserve?rooms=${room.id}&checkIn=${checkIn}&checkOut=${checkOut}&guests=${Math.min(room.max_guests, guests)}`}
                          >
                            <span>Reserve</span>
                            <ChevronRight className="h-3.5 w-3.5" />
                          </Link>
                        </Button>
                      </>
                    ) : (
                      <Button disabled>Dates Reserved</Button>
                    )}
                  </div>
                </div>
              </div>
            </article>
          );
        })}

        {/* DEDICATED WHOLE VILLA BUYOUT SECTION — Calm Editorial Card */}
        <section
          id="whole-villa"
          className="scroll-mt-28 border border-hairline bg-canvas overflow-hidden grid grid-cols-1 lg:grid-cols-12 mt-20"
        >
          {/* Pure Architectural Dusk Photography — Zero overlaid clutter */}
          <div className="lg:col-span-7 relative min-h-[320px] sm:min-h-[420px] overflow-hidden bg-mist">
            <Image
              src="/images/whole-villa-dusk.jpg"
              alt="Unnayan Homes illuminated at twilight across the pine hills"
              fill
              sizes="(max-width: 1024px) 100vw, 58vw"
              className="object-cover"
            />
          </div>

          {/* Spacious Right Content Panel with Calm Hierarchy */}
          <div className="lg:col-span-5 p-9 sm:p-12 lg:p-14 flex flex-col justify-between gap-10">
            <div className="space-y-6">
              {/* Quiet single status line */}
              <div className="flex items-center gap-2.5 text-[10.5px] font-display uppercase tracking-[0.16em]">
                <span
                  className={`h-1.5 w-1.5 shrink-0 ${
                    villaAvailability.available ? "bg-[#2f5d42]" : "bg-brass"
                  }`}
                />
                <span className="text-muted-ink">
                  {villaAvailability.available
                    ? "Private Buyout · Available"
                    : "Private Buyout · Dates Unavailable"}
                </span>
              </div>

              <div className="space-y-3">
                <h2 className="font-display text-2xl sm:text-[26px] font-light uppercase tracking-[0.14em] leading-snug text-obsidian">
                  The Whole Villa
                </h2>
                <p className="text-[13.5px] leading-[1.85] text-slate-ink max-w-sm">
                  Reserve all {activeRooms.length} suites, the oak dining
                  pavilion, and the private pine grounds exclusively for your
                  stay.
                </p>
              </div>

              {/* Minimal Hairline Key Specs */}
              <div className="grid grid-cols-3 gap-4 border-y border-hairline py-5">
                <div>
                  <p className="font-display text-lg font-light text-obsidian tabular-nums">
                    {activeRooms.length}
                  </p>
                  <p className="text-[10.5px] text-muted-ink mt-0.5">Suites</p>
                </div>
                <div>
                  <p className="font-display text-lg font-light text-obsidian tabular-nums">
                    {wholeVillaCapacity}
                  </p>
                  <p className="text-[10.5px] text-muted-ink mt-0.5">Guests</p>
                </div>
                {villaSavings > 0 && (
                  <div>
                    <p className="font-display text-lg font-light text-brass-dark tabular-nums">
                      {formatINR(villaSavings)}
                    </p>
                    <p className="text-[10.5px] text-muted-ink mt-0.5">
                      Saved / night
                    </p>
                  </div>
                )}
              </div>

              {!villaAvailability.available && (
                <p className="text-xs leading-relaxed text-muted-ink">
                  {villaAvailability.conflictingRoomNames.length} of{" "}
                  {activeRooms.length} suites are booked for these dates. Choose
                  open dates above to reserve the full villa.
                </p>
              )}
            </div>

            {/* Clean Footer: Rate + Single Action */}
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 pt-2">
              <div className="space-y-1 tabular-nums">
                <p className="flex items-baseline gap-1.5">
                  <span className="font-display text-2xl font-medium text-obsidian tracking-[0.02em]">
                    {formatINR(property.whole_villa_price)}
                  </span>
                  <span className="text-xs text-muted-ink">/ night</span>
                </p>
                <p className="text-[11px] text-muted-ink">
                  {property.online_deposit_percent}% deposit ·{" "}
                  <span className="text-obsidian font-medium">
                    {formatINR(villaPricing.depositAmount)}
                  </span>
                </p>
              </div>

              {villaAvailability.available && nights > 0 ? (
                <Button asChild size="lg" className="shrink-0">
                  <Link href={villaReserveHref}>
                    <span>Reserve Villa</span>
                    <ChevronRight className="h-3.5 w-3.5" />
                  </Link>
                </Button>
              ) : (
                <Button
                  asChild
                  variant="outline"
                  size="lg"
                  className="shrink-0"
                >
                  <a href="#rooms-check-in">
                    <span>Change Dates</span>
                  </a>
                </Button>
              )}
            </div>
          </div>
        </section>
      </section>

      <FaqSection
        eyebrow="Rooms & Booking FAQ"
        title="Booking, Multi-Room & Villa Questions"
        subtitle="Everything to know about selecting multiple suites, Whole Villa buyouts, and the compulsory 20% online deposit."
        items={ROOMS_FAQS}
        surface="mist"
      />

      {/* Sticky Multi-Room Reservation Bar when 1+ suites selected */}
      {selectedRoomIds.length > 0 && (
        <div className="sticky bottom-0 z-30 border-t-2 border-brass bg-obsidian text-white shadow-2xl">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-0.5 min-w-0">
              <p className="font-display text-[10.5px] uppercase tracking-[0.16em] text-brass">
                {selectedRoomIds.length} Suite{selectedRoomIds.length > 1 ? "s" : ""} Selected · {nights} Night{nights > 1 ? "s" : ""}
              </p>
              <p className="text-xs text-white/85 truncate">
                {selectedRooms.map((r) => r.name).join(" + ")}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-5 shrink-0">
              <div className="text-left sm:text-right tabular-nums">
                <p className="text-[10.5px] text-white/60">
                  Total incl. GST: <span className="text-white font-medium">{formatINR(selectedPricing.total)}</span>
                </p>
                <p className="font-display text-xs text-brass font-medium uppercase tracking-[0.08em]">
                  Pay {property.online_deposit_percent}% Deposit Now: {formatINR(selectedPricing.depositAmount)}
                </p>
              </div>
              <Button asChild variant="brass" size="lg">
                <Link href={multiReserveHref}>
                  <span>Continue to Reserve</span>
                  <ChevronRight className="h-3.5 w-3.5" />
                </Link>
              </Button>
            </div>
          </div>
        </div>
      )}

      <SiteFooter
        propertyName={property.name}
        address={`${property.address}, ${property.city}, ${property.state}`}
        phone={property.phone ?? undefined}
        email={property.email ?? undefined}
      />
    </div>
  );
}
