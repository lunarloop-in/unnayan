"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { ChevronLeft, ChevronRight, BedDouble, Maximize2, Users } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { GallerySection } from "@/components/gallery-section";
import { Button } from "@/components/ui/button";
import { useHomestay } from "@/lib/store-context";
import { SEED_EXPERIENCES, SEED_GALLERY, SEED_TESTIMONIALS } from "@/lib/seed-data";
import { cn, formatINR } from "@/lib/utils";

export function HomeShowcase() {
  const { property, rooms } = useHomestay();
  const activeRooms = rooms.filter((r) => r.is_active);
  const [featuredId, setFeaturedId] = useState(
    activeRooms[0]?.id ?? rooms[0]?.id
  );
  const [testimonialIdx, setTestimonialIdx] = useState(0);

  const featuredRoom =
    activeRooms.find((r) => r.id === featuredId) ?? activeRooms[0];
  const testimonial = SEED_TESTIMONIALS[testimonialIdx];

  return (
    <div className="min-h-screen flex flex-col bg-canvas">
      {/* 1. Full-bleed Architectural Hero with Overlaid Editorial Header */}
      <section className="relative h-[640px] sm:h-[700px] lg:h-[760px] w-full overflow-hidden bg-obsidian">
        <SiteHeader
          phone={property.phone ?? "+91 98640 00112"}
          email={property.email ?? "stay@unnayanhomes.com"}
          overlayHero
        />

        <Image
          src="/images/hero-exterior.jpg"
          alt="Unnayan Homes black timber and glass pavilion surrounded by pine forest"
          fill
          priority
          sizes="100vw"
          className="object-cover object-center"
        />

        {/* Subtle editorial gradient scrim for sharp legibility */}
        <div className="absolute inset-0 bg-gradient-to-r from-obsidian/80 via-obsidian/35 to-obsidian/10" />
        <div className="absolute inset-0 bg-gradient-to-t from-obsidian/45 via-transparent to-obsidian/20" />

        <div className="relative z-10 mx-auto flex h-full max-w-7xl flex-col justify-center px-4 sm:px-6 lg:px-8 pt-16">
          <div className="max-w-xl space-y-4">
            <h1 className="font-display text-3xl sm:text-4xl lg:text-[38px] font-light uppercase tracking-[0.14em] leading-[1.18] text-white">
              Switch Life To Unnayan
            </h1>

            <p className="text-[12.5px] leading-[1.75] text-white/75 max-w-md pt-0.5">
              Five architectural timber-and-glass suites nestled among the pines
              of Upper Shillong. Wake to mountain mist, slow breakfasts, and
              calm private spaces designed for unhurried stays.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-3">
              <Button asChild variant="outlineLight" size="lg">
                <Link href="/rooms">
                  <span>Explore All Suites</span>
                  <ChevronRight className="h-3.5 w-3.5" />
                </Link>
              </Button>
              <Button asChild variant="brass" size="lg">
                <Link href="/reserve">
                  <span>Reserve Now</span>
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Atmospheric Mist-Gray Intro Band with Asymmetric 3-Photo Collage */}
      <section id="about" className="editorial-mist-band py-20 lg:py-24 border-b border-hairline">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-6 space-y-6">
              <div className="space-y-2">
                <h2 className="font-display text-2xl sm:text-[28px] font-light uppercase tracking-[0.14em] leading-[1.28] text-obsidian">
                  Welcome To Your Mind!
                  <span className="block font-normal">
                    Unnayan Homes In Forest
                  </span>
                </h2>
                <div className="h-px w-14 bg-brass mt-3" />
              </div>

              <p className="text-[13.5px] leading-[1.8] text-slate-ink">
                Nestled along quiet pine ridges above Shillong, Unnayan Homes is
                designed for unhurried travel. Five distinct suites share one
                unified architectural grammar: honest timber joinery, abundant
                daylight, warm brass touches, and unobstructed green stillness.
              </p>

              <p className="text-[13.5px] leading-[1.8] text-slate-ink">
                Reserve an individual suite, pair two or three rooms together
                for family trips, or take over the entire five-suite villa in
                private. Confirm online in minutes with a compulsory 20% deposit
                and settle the remaining balance smoothly at check-in.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Button asChild>
                  <Link href="/about">
                    <span>About Our Story</span>
                    <ChevronRight className="h-3.5 w-3.5" />
                  </Link>
                </Button>
                <Button asChild variant="outline">
                  <Link href="/rooms#whole-villa">Book Whole Villa</Link>
                </Button>
              </div>
            </div>

            {/* Signature staggered 3-photo collage matching reference */}
            <div className="lg:col-span-6 grid grid-cols-12 gap-3.5 items-center">
              <div className="col-span-5 relative aspect-[3/4] overflow-hidden border border-white">
                <Image
                  src="/images/room-mist.jpg"
                  alt="Quiet minimalist corner suite lounge"
                  fill
                  sizes="(max-width: 1024px) 40vw, 22vw"
                  className="object-cover"
                />
              </div>
              <div className="col-span-7 flex flex-col gap-3.5">
                <div className="relative aspect-[16/10] overflow-hidden border border-white">
                  <Image
                    src="/images/hero-exterior.jpg"
                    alt="Modern cabin facade in pine forest"
                    fill
                    sizes="(max-width: 1024px) 55vw, 28vw"
                    className="object-cover"
                  />
                </div>
                <div className="relative aspect-[16/10] overflow-hidden border border-white">
                  <Image
                    src="/images/room-veranda.jpg"
                    alt="Minimalist oak dining room at Unnayan Homes"
                    fill
                    sizes="(max-width: 1024px) 55vw, 28vw"
                    className="object-cover"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Signature Suite Split Showcase + Dark-Overlay Room Thumbnail Strip */}
      {featuredRoom && (
        <section className="bg-canvas py-20 lg:py-24 border-b border-hairline">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
              {/* Featured Suite Photo */}
              <div className="lg:col-span-7 relative aspect-[16/10] overflow-hidden bg-mist border border-hairline">
                <Image
                  src={featuredRoom.photos[0] || "/images/room-shelter.jpg"}
                  alt={featuredRoom.name}
                  fill
                  sizes="(max-width: 1024px) 100vw, 58vw"
                  className="object-cover transition-all duration-500"
                />
                <div className="absolute top-4 left-4 room-overlay-strip px-3 py-1.5 text-[10px] font-display uppercase tracking-[0.16em] text-white">
                  Room {featuredRoom.room_number} · {featuredRoom.category}
                </div>
              </div>

              {/* Featured Suite Copy & Warm Brass Price */}
              <div className="lg:col-span-5 space-y-5">
                <div className="space-y-2">
                  <h2 className="font-display text-2xl sm:text-[26px] font-normal uppercase tracking-[0.14em] text-obsidian">
                    {featuredRoom.name}
                  </h2>
                  <p className="flex items-baseline gap-1.5 tabular-nums">
                    <span className="font-display text-lg font-medium text-brass-dark tracking-[0.06em]">
                      {formatINR(featuredRoom.price_per_night)}
                    </span>
                    <span className="text-xs text-muted-ink tracking-[0.06em]">
                      / per night · excl. GST
                    </span>
                  </p>
                </div>

                <div className="h-px w-full bg-hairline" />

                <p className="text-[13.5px] leading-[1.8] text-slate-ink">
                  {featuredRoom.description}
                </p>

                <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted-ink pt-1">
                  <span className="inline-flex items-center gap-1.5">
                    <Users className="h-3.5 w-3.5 text-brass" />
                    Up to {featuredRoom.max_guests} guests
                  </span>
                  {featuredRoom.size_sqft && (
                    <span className="inline-flex items-center gap-1.5">
                      <Maximize2 className="h-3.5 w-3.5 text-brass" />
                      {featuredRoom.size_sqft} sq ft
                    </span>
                  )}
                  {featuredRoom.bed_config && (
                    <span className="inline-flex items-center gap-1.5">
                      <BedDouble className="h-3.5 w-3.5 text-brass" />
                      {featuredRoom.bed_config}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <Button asChild>
                    <Link href={`/rooms#${featuredRoom.slug}`}>
                      <span>View Details</span>
                    </Link>
                  </Button>
                  <Button asChild variant="outline">
                    <Link href={`/reserve?rooms=${featuredRoom.id}`}>
                      <span>Reserve Suite</span>
                    </Link>
                  </Button>
                </div>
              </div>
            </div>

            {/* 5-card Thumbnail Strip with Signature Semi-Transparent Overlay Bar */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5 pt-2">
              {activeRooms.slice(0, 5).map((room) => {
                const isSelected = room.id === featuredRoom.id;
                return (
                  <button
                    key={room.id}
                    type="button"
                    onClick={() => setFeaturedId(room.id)}
                    className={cn(
                      "group relative aspect-[16/10] overflow-hidden border text-left cursor-pointer transition-all",
                      isSelected
                        ? "border-obsidian ring-1 ring-obsidian"
                        : "border-hairline hover:border-obsidian/60"
                    )}
                  >
                    <Image
                      src={room.photos[0] || "/images/room-shelter.jpg"}
                      alt={room.name}
                      fill
                      sizes="(max-width: 640px) 50vw, 20vw"
                      className={cn(
                        "object-cover transition-transform duration-500",
                        isSelected
                          ? "scale-105"
                          : "grayscale-[35%] group-hover:grayscale-0 group-hover:scale-105"
                      )}
                    />
                    <div className="absolute top-2.5 right-2.5 left-2.5 room-overlay-strip px-2.5 py-1 flex items-center justify-between gap-2.5">
                      <span className="font-display text-[8.5px] uppercase tracking-[0.1em] text-white truncate">
                        {room.name}
                      </span>
                      <span className="font-display text-[9px] font-medium text-brass tabular-nums shrink-0">
                        {formatINR(room.price_per_night)}
                      </span>
                    </div>
                    {isSelected && (
                      <span className="absolute bottom-0 left-0 right-0 h-[3px] bg-brass" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* 4. Curated Photos & Videos Gallery Preview */}
      <GallerySection
        items={[
          SEED_GALLERY[0], // Featured film: Black Timber Pavilion
          SEED_GALLERY[1], // Photo: Shelter Suite Hearth
          SEED_GALLERY[2], // Photo: Canopy Morning Light
          SEED_GALLERY[3], // Film: Walkthrough Suites & Dining Hall
          SEED_GALLERY[6], // Film: Dusk Bonfire & Kettle Tea
        ]}
        previewLimit={5}
        totalCount={SEED_GALLERY.length}
      />

      {/* 5. Editorial Guest Testimonial Band (Cormorant Garamond Italic) */}
      <section className="bg-canvas py-20 lg:py-24 border-b border-hairline">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 text-center space-y-6">
          <div className="space-y-2">
            <h2 className="font-display text-xl sm:text-2xl font-light uppercase tracking-[0.16em] text-obsidian">
              What Our Guests Say
            </h2>
            <p className="text-xs text-muted-ink max-w-md mx-auto leading-relaxed">
              Verified stays collected automatically six hours after checkout
              via our n8n WhatsApp review workflow.
            </p>
          </div>

          <div className="relative flex items-center justify-center gap-4 md:gap-8">
            <button
              type="button"
              onClick={() =>
                setTestimonialIdx(
                  (idx) => (idx - 1 + SEED_TESTIMONIALS.length) % SEED_TESTIMONIALS.length
                )
              }
              aria-label="Previous testimonial"
              className="hidden md:inline-flex h-11 w-11 shrink-0 items-center justify-center border border-hairline bg-canvas text-obsidian transition-colors hover:border-obsidian hover:bg-obsidian hover:text-white cursor-pointer focus:outline-none focus-visible:ring-1 focus-visible:ring-brass"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            <div className="relative flex-1 py-6 px-6 sm:px-14">
              <span
                className="absolute left-0 top-0 font-editorial-quote text-7xl leading-none text-stone select-none"
                aria-hidden="true"
              >
                “
              </span>
              <blockquote className="font-editorial-quote italic text-xl sm:text-2xl leading-[1.6] text-slate-ink">
                {testimonial.quote}
              </blockquote>
              <span
                className="absolute right-0 bottom-0 font-editorial-quote text-7xl leading-none text-stone select-none"
                aria-hidden="true"
              >
                ”
              </span>
            </div>

            <button
              type="button"
              onClick={() =>
                setTestimonialIdx((idx) => (idx + 1) % SEED_TESTIMONIALS.length)
              }
              aria-label="Next testimonial"
              className="hidden md:inline-flex h-11 w-11 shrink-0 items-center justify-center border border-hairline bg-canvas text-obsidian transition-colors hover:border-obsidian hover:bg-obsidian hover:text-white cursor-pointer focus:outline-none focus-visible:ring-1 focus-visible:ring-brass"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="space-y-1">
            <p className="font-display text-xs font-medium uppercase tracking-[0.14em] text-obsidian">
              {testimonial.author}
            </p>
            <p className="text-[11px] text-brass-dark tracking-[0.06em]">
              {testimonial.role}
            </p>
          </div>

          <div className="flex items-center justify-center gap-2 pt-2">
            {SEED_TESTIMONIALS.map((t, idx) => (
              <button
                key={t.author}
                type="button"
                onClick={() => setTestimonialIdx(idx)}
                aria-label={`Read testimonial from ${t.author}`}
                className={cn(
                  "h-1.5 transition-all cursor-pointer",
                  idx === testimonialIdx
                    ? "w-7 bg-obsidian"
                    : "w-2 bg-stone hover:bg-brass"
                )}
              />
            ))}
          </div>
        </div>
      </section>

      {/* 5. Editorial Curated Stays Spread — 3 Distinct Card Archetypes */}
      <section className="editorial-mist-band py-20 lg:py-28 border-b border-hairline">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="text-center space-y-3 max-w-xl mx-auto">
            <h2 className="font-display text-2xl sm:text-3xl font-light uppercase tracking-[0.16em] text-obsidian">
              Curated Stays
            </h2>
            <p className="text-[13px] text-muted-ink leading-relaxed">
              Thoughtful ways to experience Unnayan Homes — from private group
              buyouts to unhurried long-weekend retreats.
            </p>
          </div>

          <div className="space-y-6">
            {/* Archetype 1: Full-Width Architectural Split Card — Whole Villa & Multi-Room */}
            <article className="group grid grid-cols-1 lg:grid-cols-12 border border-hairline bg-canvas overflow-hidden">
              <div className="lg:col-span-7 relative min-h-[300px] sm:min-h-[380px] overflow-hidden bg-mist">
                <Image
                  src="/images/whole-villa-dusk.jpg"
                  alt="Unnayan Homes illuminated at twilight"
                  fill
                  sizes="(max-width: 1024px) 100vw, 58vw"
                  className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                />
              </div>

              <div className="lg:col-span-5 p-9 sm:p-12 lg:p-14 flex flex-col justify-between gap-8">
                <div className="space-y-5">
                  <div className="flex items-center justify-between text-[10px] font-display uppercase tracking-[0.18em]">
                    <span className="text-brass-dark font-medium">
                      Whole Villa & Groups
                    </span>
                    <span className="text-muted-ink tabular-nums">01</span>
                  </div>

                  <h3 className="font-display text-xl sm:text-2xl font-light uppercase tracking-[0.12em] leading-[1.3] text-obsidian">
                    Reserve 2–3 Suites Or The Entire Villa
                  </h3>

                  <p className="text-[13px] leading-[1.85] text-slate-ink">
                    Pair adjoining suites in a single reservation for family
                    trips, or reserve all five suites privately with exclusive
                    access to the dining pavilion and pine grounds.
                  </p>
                </div>

                <div className="border-t border-hairline pt-6 flex flex-wrap items-end justify-between gap-4">
                  <div className="tabular-nums">
                    <p className="font-display text-lg font-medium text-obsidian">
                      {formatINR(property.whole_villa_price)}
                      <span className="text-xs font-normal text-muted-ink ml-1">
                        / night
                      </span>
                    </p>
                    <p className="text-[11px] text-muted-ink mt-0.5">
                      Up to 13 guests · Private buyout
                    </p>
                  </div>
                  <Button asChild size="default">
                    <Link href="/rooms#whole-villa">
                      <span>Explore Villa</span>
                      <ChevronRight className="h-3.5 w-3.5" />
                    </Link>
                  </Button>
                </div>
              </div>
            </article>

            {/* Lower Asymmetric Row: Full-Bleed Atmospheric Card + Obsidian Stat Card */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Archetype 2: Full-Bleed Photo Card with Editorial Scrim */}
              <article className="group lg:col-span-7 relative min-h-[380px] sm:min-h-[420px] overflow-hidden border border-hairline bg-obsidian flex flex-col justify-between p-9 sm:p-12">
                <Image
                  src="/images/room-veranda.jpg"
                  alt="Warm oak dining room overlooking the forest"
                  fill
                  sizes="(max-width: 1024px) 100vw, 58vw"
                  className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-obsidian/90 via-obsidian/45 to-obsidian/20" />

                <div className="relative z-10 flex items-center justify-between text-[10px] font-display uppercase tracking-[0.18em] text-white/80">
                  <span className="text-brass">Seasonal Offer</span>
                  <span className="tabular-nums">02</span>
                </div>

                <div className="relative z-10 max-w-md space-y-4">
                  <h3 className="font-display text-xl sm:text-2xl font-light uppercase tracking-[0.12em] leading-[1.3] text-white">
                    Long Weekend Retreat & Bonfire Evening
                  </h3>
                  <p className="text-[13px] leading-[1.75] text-white/80">
                    Stay three or more nights across any suite and enjoy a
                    complimentary dusk kettle bonfire setup with seasonal local
                    snacks.
                  </p>
                  <div className="pt-2">
                    <Button asChild variant="outlineLight">
                      <Link href="/rooms">
                        <span>Check Open Dates</span>
                        <ChevronRight className="h-3.5 w-3.5" />
                      </Link>
                    </Button>
                  </div>
                </div>
              </article>

              {/* Archetype 3: Matte-Black Typographic Policy Card */}
              <article className="lg:col-span-5 min-h-[380px] sm:min-h-[420px] bg-obsidian text-white border border-obsidian p-9 sm:p-12 flex flex-col justify-between">
                <div className="flex items-center justify-between text-[10px] font-display uppercase tracking-[0.18em]">
                  <span className="text-brass">Simple Deposit Rule</span>
                  <span className="text-white/50 tabular-nums">03</span>
                </div>

                <div className="space-y-6 my-auto py-8">
                  <div className="grid grid-cols-2 gap-6 border-y border-white/15 py-6">
                    <div>
                      <p className="font-display text-4xl sm:text-5xl font-light text-brass tabular-nums leading-none">
                        {property.online_deposit_percent}%
                      </p>
                      <p className="font-display text-[10px] uppercase tracking-[0.14em] text-white/65 mt-2.5">
                        Pay Online Now
                      </p>
                    </div>
                    <div className="border-l border-white/15 pl-6">
                      <p className="font-display text-4xl sm:text-5xl font-light text-white tabular-nums leading-none">
                        {100 - property.online_deposit_percent}%
                      </p>
                      <p className="font-display text-[10px] uppercase tracking-[0.14em] text-white/65 mt-2.5">
                        Due at Check-In
                      </p>
                    </div>
                  </div>

                  <p className="text-[13px] leading-[1.8] text-white/75">
                    Lock your suites immediately online with a compulsory{" "}
                    {property.online_deposit_percent}% deposit via Razorpay.
                    Settle the balance smoothly via UPI or Cash on arrival.
                  </p>
                </div>

                <div className="flex items-center justify-between">
                  <Link
                    href="/reserve"
                    className="editorial-link text-white hover:text-brass transition-colors"
                  >
                    Reserve Your Stay
                    <ChevronRight className="h-3 w-3" />
                  </Link>
                </div>
              </article>
            </div>
          </div>
        </div>
      </section>

      {/* 6. Experiences / Journal Band */}
      <section id="experiences" className="bg-canvas py-20 lg:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="text-center space-y-2 max-w-xl mx-auto">
            <h2 className="font-display text-xl sm:text-2xl font-light uppercase tracking-[0.16em] text-obsidian">
              Experiences & Journal
            </h2>
            <p className="text-xs text-muted-ink leading-relaxed">
              Slow rituals curated around Upper Shillong’s forest light, tea
              gardens, and seasonal kitchen.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-7">
            {SEED_EXPERIENCES.map((item) => (
              <article key={item.slug} className="group flex flex-col">
                <div className="relative aspect-[4/3] overflow-hidden border border-hairline bg-mist">
                  <Image
                    src={item.image}
                    alt={item.title}
                    fill
                    sizes="(max-width: 768px) 100vw, 33vw"
                    className="object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                </div>
                <div className="pt-5 flex-1 flex flex-col space-y-2.5">
                  <h3 className="font-display text-[13px] font-medium uppercase tracking-[0.1em] leading-snug text-obsidian">
                    {item.title}
                  </h3>
                  <p className="text-[10.5px] font-display uppercase tracking-[0.12em] text-brass-dark">
                    {item.date}
                  </p>
                  <p className="text-xs leading-[1.75] text-slate-ink flex-1">
                    {item.excerpt}
                  </p>
                  <div className="pt-2">
                    <Link
                      href="/reserve"
                      className="editorial-link text-obsidian"
                    >
                      Request With Stay
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </div>

          <div className="text-center pt-4">
            <Button asChild size="lg">
              <Link href="/rooms">
                <span>Explore Rooms & Rates</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </div>
        </div>
      </section>

      <SiteFooter
        propertyName={property.name}
        address={`${property.address}, ${property.city}, ${property.state}`}
        phone={property.phone ?? undefined}
        email={property.email ?? undefined}
      />
    </div>
  );
}
