"use client";

import Image from "next/image";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { GallerySection } from "@/components/gallery-section";
import { FaqSection } from "@/components/faq-section";
import { Button } from "@/components/ui/button";
import { useHomestay } from "@/lib/store-context";
import { SEED_GALLERY, GALLERY_FAQS } from "@/lib/seed-data";

export default function GalleryPage() {
  const { property } = useHomestay();
  const photoCount = SEED_GALLERY.filter((i) => i.type === "photo").length;
  const videoCount = SEED_GALLERY.filter((i) => i.type === "video").length;

  return (
    <div className="min-h-screen flex flex-col bg-canvas">
      <SiteHeader
        phone={property.phone ?? undefined}
        email={property.email ?? undefined}
      />

      {/* Editorial Hero Banner */}
      <section className="relative h-[380px] sm:h-[440px] w-full overflow-hidden bg-obsidian">
        <Image
          src="/images/hero-exterior.jpg"
          alt="Unnayan Homes architecture and pine forest"
          fill
          priority
          sizes="100vw"
          className="object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-obsidian/85 via-obsidian/45 to-obsidian/30" />
        <div className="relative z-10 mx-auto flex h-full max-w-7xl flex-col justify-end px-4 sm:px-6 lg:px-8 pb-12 space-y-3">
          <div className="flex items-center gap-3">
            <span className="h-px w-8 bg-brass" />
            <span className="font-display text-[10.5px] uppercase tracking-[0.22em] text-brass">
              {photoCount} Photographs · {videoCount} Walkthrough Films
            </span>
          </div>
          <h1 className="font-display text-3xl sm:text-5xl font-light uppercase tracking-[0.14em] text-white">
            Gallery
          </h1>
          <p className="text-[13.5px] leading-relaxed text-white/80 max-w-xl">
            Explore the architecture, five designer suites, forest grounds, and
            slow evening rituals of Unnayan Homes through curated photos and
            videos.
          </p>
        </div>
      </section>

      {/* Reusable Photos & Videos Gallery Grid with Lightbox */}
      <GallerySection items={SEED_GALLERY} />

      {/* Gallery FAQ Section */}
      <FaqSection
        eyebrow="Gallery FAQ"
        title="Questions About Our Spaces & Media"
        subtitle="Details on suite photography, film walkthroughs, seasonal views, and private shoots at Unnayan Homes."
        items={GALLERY_FAQS}
        surface="canvas"
      />

      {/* Bottom Reserve CTA Band */}
      <section className="editorial-mist-band py-16 border-b border-hairline">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 text-center space-y-5">
          <h2 className="font-display text-xl sm:text-2xl font-light uppercase tracking-[0.14em] text-obsidian">
            Experience Unnayan Homes In Person
          </h2>
          <p className="text-xs text-slate-ink max-w-lg mx-auto leading-relaxed">
            Reserve an individual suite, combine 2–3 rooms for family trips, or
            take over the entire private villa with a compulsory{" "}
            {property.online_deposit_percent}% online deposit.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <Button asChild variant="brass" size="lg">
              <Link href="/reserve">
                <span>Reserve Your Stay</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
            <Button asChild variant="outline" size="lg">
              <Link href="/rooms">Explore Rooms & Villa</Link>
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
