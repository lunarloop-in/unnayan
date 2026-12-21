"use client";

import Image from "next/image";
import Link from "next/link";
import {
  MapPin,
  Clock,
  ShieldCheck,
  Trees,
  Coffee,
  Sparkles,
  ChevronRight,
  Phone,
  Mail,
} from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { FaqSection } from "@/components/faq-section";
import { Button } from "@/components/ui/button";
import { useHomestay } from "@/lib/store-context";
import { ABOUT_FAQS } from "@/lib/seed-data";

const PILLARS = [
  {
    icon: Trees,
    title: "Quiet Architecture",
    description:
      "Smoked timber, limewashed plaster, floor-to-ceiling glazing, and warm brass accents built to let pine mist and daylight take center stage.",
  },
  {
    icon: Coffee,
    title: "Slow Hospitality",
    description:
      "Unhurried mornings with single-estate pour-over coffee, farm-to-table veranda breakfasts, and evening kettle bonfires under clear mountain skies.",
  },
  {
    icon: Sparkles,
    title: "Private Group Stays",
    description:
      "Book a single suite for restorative solitude, combine 2–3 adjoining rooms for family gatherings, or take over the entire five-suite villa privately.",
  },
  {
    icon: ShieldCheck,
    title: "Transparent Booking",
    description:
      "Lock any suite online instantly with a compulsory 20% deposit via Razorpay. Complete check-in smoothly and pay the remaining 80% on arrival.",
  },
];

export default function AboutPage() {
  const { property, rooms } = useHomestay();
  const activeCount = rooms.filter((r) => r.is_active).length;

  return (
    <div className="min-h-screen flex flex-col bg-canvas">
      <SiteHeader
        phone={property.phone ?? undefined}
        email={property.email ?? undefined}
      />

      {/* Editorial Hero Banner */}
      <section className="relative h-[420px] sm:h-[480px] w-full overflow-hidden bg-obsidian">
        <Image
          src="/images/room-shelter.jpg"
          alt="Inside Unnayan Homes Shelter Suite"
          fill
          priority
          sizes="100vw"
          className="object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-obsidian/85 via-obsidian/45 to-obsidian/30" />
        <div className="relative z-10 mx-auto flex h-full max-w-7xl flex-col justify-end px-4 sm:px-6 lg:px-8 pb-14 space-y-4">
          <div className="flex items-center gap-3">
            <span className="h-px w-8 bg-brass" />
            <span className="font-display text-[10.5px] uppercase tracking-[0.22em] text-brass">
              Our Story · Upper Shillong
            </span>
          </div>
          <h1 className="font-display text-3xl sm:text-5xl font-light uppercase tracking-[0.14em] text-white max-w-2xl leading-[1.18]">
            About Unnayan Homes
          </h1>
          <p className="text-[13.5px] leading-relaxed text-white/80 max-w-xl">
            Conceived as a calm architectural refuge away from hurried city
            itineraries — pairing minimalist timber craft with deeply personal
            hospitality.
          </p>
        </div>
      </section>

      {/* Philosophy Split */}
      <section className="editorial-mist-band py-20 lg:py-24 border-b border-hairline">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-6 space-y-6">
            <div className="space-y-2">
              <p className="font-display text-[10px] uppercase tracking-[0.18em] text-brass-dark font-medium">
                Architecture & Intent
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-light uppercase tracking-[0.14em] text-obsidian leading-snug">
                Built For Stillness,
                <span className="block font-normal">Shared In Warmth</span>
              </h2>
              <div className="h-px w-14 bg-brass mt-3" />
            </div>

            <p className="text-[13.5px] leading-[1.85] text-slate-ink">
              Tucked along {property.address}, Unnayan Homes brings together{" "}
              {activeCount} thoughtfully proportioned suites across one cohesive
              hillside residence. Rather than crowding our grounds with excess
              rooms, every suite enjoys wide views, generous natural light, and
              calm acoustic privacy.
            </p>
            <p className="text-[13.5px] leading-[1.85] text-slate-ink">
              Whether you are arriving as a couple seeking a quiet fireplace
              escape, booking two or three rooms side-by-side for family, or
              reserving the entire villa for a private celebration, our team
              prepares every space with quiet attention to detail before you
              step through the door.
            </p>

            <div className="grid grid-cols-3 gap-6 pt-4 border-t border-hairline">
              <div>
                <p className="font-display text-2xl font-light text-obsidian tabular-nums">
                  {activeCount}
                </p>
                <p className="font-display text-[9.5px] uppercase tracking-[0.14em] text-muted-ink mt-1">
                  Designer Suites
                </p>
              </div>
              <div>
                <p className="font-display text-2xl font-light text-obsidian tabular-nums">
                  13
                </p>
                <p className="font-display text-[9.5px] uppercase tracking-[0.14em] text-muted-ink mt-1">
                  Max Villa Guests
                </p>
              </div>
              <div>
                <p className="font-display text-2xl font-light text-brass-dark tabular-nums">
                  20%
                </p>
                <p className="font-display text-[9.5px] uppercase tracking-[0.14em] text-muted-ink mt-1">
                  Online Deposit
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 grid grid-cols-12 gap-4">
            <div className="col-span-7 relative aspect-[4/3] overflow-hidden border border-white">
              <Image
                src="/images/hero-exterior.jpg"
                alt="Unnayan Homes exterior"
                fill
                sizes="(max-width: 1024px) 60vw, 30vw"
                className="object-cover"
              />
            </div>
            <div className="col-span-5 relative aspect-[3/4] overflow-hidden border border-white">
              <Image
                src="/images/exp-dining.jpg"
                alt="Breakfast on the veranda"
                fill
                sizes="(max-width: 1024px) 40vw, 22vw"
                className="object-cover"
              />
            </div>
            <div className="col-span-5 relative aspect-[4/3] overflow-hidden border border-white">
              <Image
                src="/images/exp-bonfire.jpg"
                alt="Evening pine bonfire"
                fill
                sizes="(max-width: 1024px) 40vw, 22vw"
                className="object-cover"
              />
            </div>
            <div className="col-span-7 relative aspect-[4/3] overflow-hidden border border-white">
              <Image
                src="/images/room-veranda.jpg"
                alt="Minimalist oak dining room"
                fill
                sizes="(max-width: 1024px) 60vw, 30vw"
                className="object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Four Pillars */}
      <section className="bg-canvas py-20 lg:py-24 border-b border-hairline">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="text-center max-w-xl mx-auto space-y-2">
            <h2 className="font-display text-xl sm:text-2xl font-light uppercase tracking-[0.16em] text-obsidian">
              The Unnayan Standard
            </h2>
            <p className="text-xs text-muted-ink leading-relaxed">
              Four principles guiding every architectural line, meal, and guest
              arrival.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border border-hairline divide-y sm:divide-y-0 sm:divide-x divide-hairline">
            {PILLARS.map((pillar) => {
              const Icon = pillar.icon;
              return (
                <div key={pillar.title} className="p-7 space-y-4">
                  <div className="inline-flex h-10 w-10 items-center justify-center border border-brass/50 bg-brass-soft text-brass-dark">
                    <Icon className="h-4 w-4" />
                  </div>
                  <h3 className="font-display text-xs font-medium uppercase tracking-[0.14em] text-obsidian">
                    {pillar.title}
                  </h3>
                  <p className="text-xs leading-[1.8] text-slate-ink">
                    {pillar.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* House Guidelines & Location */}
      <section className="editorial-mist-band py-20 lg:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-7 bg-canvas border border-hairline p-8 sm:p-10 space-y-6">
            <h2 className="font-display text-lg font-normal uppercase tracking-[0.14em] text-obsidian border-b border-hairline pb-4">
              House Policies & Arrival Details
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-xs">
              <div className="space-y-1.5">
                <p className="font-display text-[10px] uppercase tracking-[0.14em] text-brass-dark flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5" /> Check-In / Check-Out
                </p>
                <p className="text-slate-ink leading-relaxed">
                  Standard check-in from <strong>{property.check_in_time}</strong>{" "}
                  and check-out by <strong>{property.check_out_time}</strong>.
                  Early arrivals accommodated subject to room readiness.
                </p>
              </div>
              <div className="space-y-1.5">
                <p className="font-display text-[10px] uppercase tracking-[0.14em] text-brass-dark flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5" /> Deposit & Settlement
                </p>
                <p className="text-slate-ink leading-relaxed">
                  Online reservations require a compulsory{" "}
                  <strong>{property.online_deposit_percent}% deposit</strong>.
                  The remaining balance is collected via UPI or Cash at check-in.
                </p>
              </div>
              <div className="space-y-1.5">
                <p className="font-display text-[10px] uppercase tracking-[0.14em] text-obsidian font-medium">
                  Valid Government ID
                </p>
                <p className="text-slate-ink leading-relaxed">
                  Aadhaar, Passport, Driving License, or Voter ID is required
                  for all adult guests during online check-in.
                </p>
              </div>
              <div className="space-y-1.5">
                <p className="font-display text-[10px] uppercase tracking-[0.14em] text-obsidian font-medium">
                  Quiet Hours & Atmosphere
                </p>
                <p className="text-slate-ink leading-relaxed">
                  We maintain peaceful quiet hours from 22:30 to 07:00 so every
                  guest wakes rested to birdsong and mountain air.
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 bg-obsidian text-white p-8 sm:p-10 flex flex-col justify-between gap-8">
            <div className="space-y-4">
              <p className="font-display text-[10px] uppercase tracking-[0.18em] text-brass">
                Visit & Reach Out
              </p>
              <h2 className="font-display text-xl font-light uppercase tracking-[0.14em] leading-snug">
                {property.city}, {property.state}
              </h2>
              <div className="space-y-2.5 text-xs text-white/75 pt-2">
                <p className="flex items-start gap-2.5">
                  <MapPin className="h-4 w-4 text-brass shrink-0 mt-0.5" />
                  <span>
                    {property.address}, {property.city}, {property.state}
                  </span>
                </p>
                <p className="flex items-center gap-2.5 tabular-nums">
                  <Phone className="h-4 w-4 text-brass shrink-0" />
                  <span>{property.phone}</span>
                </p>
                <p className="flex items-center gap-2.5">
                  <Mail className="h-4 w-4 text-brass shrink-0" />
                  <span>{property.email}</span>
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              <Button asChild variant="brass" size="lg">
                <Link href="/reserve">
                  <span>Reserve Stay</span>
                  <ChevronRight className="h-3.5 w-3.5" />
                </Link>
              </Button>
              <Button asChild variant="outlineLight" size="lg">
                <Link href="/rooms">Explore Rooms</Link>
              </Button>
            </div>
          </div>
        </div>
      </section>

      <FaqSection
        eyebrow="About & Stay FAQ"
        title="Getting Here, Policies & Experiences"
        subtitle="Helpful answers about Upper Shillong directions, valid check-in IDs, quiet hours, and direct contact."
        items={ABOUT_FAQS}
        surface="canvas"
      />

      <SiteFooter
        propertyName={property.name}
        address={`${property.address}, ${property.city}, ${property.state}`}
        phone={property.phone ?? undefined}
        email={property.email ?? undefined}
      />
    </div>
  );
}
