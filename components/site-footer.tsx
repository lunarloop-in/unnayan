import Link from "next/link";
import { Camera, MessageCircle, MapPin, ArrowRight } from "lucide-react";
import { BrandMark } from "@/components/brand-mark";

export function SiteFooter({
  propertyName = "Unnayan Homes",
  address = "Pine Crest Lane, Upper Shillong Road, Meghalaya",
  phone = "+91 98640 00112",
  email = "lunarloop.in@gmail.com",
}: {
  propertyName?: string;
  address?: string;
  phone?: string;
  email?: string;
}) {
  return (
    <footer className="bg-obsidian text-white border-t border-white/10 mt-auto no-print">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10">
          {/* Brand Column */}
          <div className="md:col-span-4 space-y-5">
            <BrandMark variant="light" showSubtitle />
            <p className="text-xs leading-relaxed text-white/60 max-w-xs">
              {propertyName} — a quiet five-suite architectural sanctuary in
              Upper Shillong available by individual suite, multi-room group, or
              private whole-villa buyout.
            </p>
            <div className="space-y-1.5 text-xs text-white/70">
              <p className="flex items-start gap-2">
                <MapPin className="h-3.5 w-3.5 text-brass shrink-0 mt-0.5" />
                <span>{address}</span>
              </p>
              <p className="tabular-nums pl-5.5">{phone}</p>
              <p className="pl-5.5">{email}</p>
            </div>
          </div>

          {/* Guest Links */}
          <div className="md:col-span-2 space-y-3">
            <h4 className="font-display text-[10.5px] font-medium uppercase tracking-[0.16em] text-brass">
              Explore
            </h4>
            <ul className="space-y-2.5 text-xs text-white/70">
              <li>
                <Link href="/" className="hover:text-white transition-colors">
                  Home
                </Link>
              </li>
              <li>
                <Link href="/rooms" className="hover:text-white transition-colors">
                  Rooms & Villa
                </Link>
              </li>
              <li>
                <Link href="/gallery" className="hover:text-white transition-colors">
                  Photo & Video Gallery
                </Link>
              </li>
              <li>
                <Link href="/about" className="hover:text-white transition-colors">
                  About Us
                </Link>
              </li>
              <li>
                <Link href="/reserve" className="hover:text-white transition-colors">
                  Reserve Stay
                </Link>
              </li>
            </ul>
          </div>

          {/* Staff Portal Links (discreet) */}
          <div className="md:col-span-2 space-y-3">
            <h4 className="font-display text-[10.5px] font-medium uppercase tracking-[0.16em] text-brass">
              Staff Access
            </h4>
            <ul className="space-y-2.5 text-xs text-white/60">
              <li>
                <Link href="/frontdesk" className="hover:text-white transition-colors">
                  Caretaker Desk
                </Link>
              </li>
              <li>
                <Link href="/admin" className="hover:text-white transition-colors">
                  Owner Admin
                </Link>
              </li>
            </ul>
          </div>

          {/* Concierge */}
          <div className="md:col-span-4 space-y-4">
            <h4 className="font-display text-[10.5px] font-medium uppercase tracking-[0.16em] text-brass">
              Direct Reservations
            </h4>
            <p className="text-xs text-white/60 leading-relaxed">
              Lock single suites, multiple rooms, or the entire villa online
              with a compulsory 20% deposit. Settle the remaining 80% upon
              arrival.
            </p>
            <div className="flex items-center gap-2">
              <Link
                href="/reserve"
                className="flex h-10 flex-1 items-center justify-between border border-white/25 bg-white/5 px-3.5 text-xs text-white/80 hover:border-brass hover:text-white transition-colors"
              >
                <span>Check live dates & reserve</span>
                <ArrowRight className="h-3.5 w-3.5 text-brass" />
              </Link>
            </div>
            <div className="flex items-center gap-3 pt-1">
              <a
                href="#social"
                aria-label="Gallery"
                className="inline-flex h-8 w-8 items-center justify-center border border-white/20 text-white/70 hover:border-white hover:text-white transition-colors"
              >
                <Camera className="h-3.5 w-3.5" />
              </a>
              <a
                href="#whatsapp"
                aria-label="WhatsApp"
                className="inline-flex h-8 w-8 items-center justify-center border border-white/20 text-white/70 hover:border-white hover:text-white transition-colors"
              >
                <MessageCircle className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        </div>

        <div className="mt-12 pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3 text-[10.5px] text-white/45 tracking-[0.08em]">
          <span>© 2026 {propertyName.toUpperCase()} · UPPER SHILLONG</span>
          <span>CURATED HOSPITALITY</span>
        </div>
      </div>
    </footer>
  );
}
