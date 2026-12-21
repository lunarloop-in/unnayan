"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Menu, X, ArrowUpRight } from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import { cn } from "@/lib/utils";

const PUBLIC_NAV = [
  { href: "/", label: "Home" },
  { href: "/rooms", label: "Rooms" },
  { href: "/gallery", label: "Gallery" },
  { href: "/about", label: "About Us" },
];

export function SiteHeader({
  overlayHero = false,
}: {
  phone?: string;
  email?: string;
  overlayHero?: boolean;
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header
      className={cn(
        "w-full z-40 transition-colors",
        overlayHero
          ? "absolute top-0 left-0 right-0 bg-obsidian/80 backdrop-blur-[2px] border-b border-white/10"
          : "sticky top-0 bg-obsidian border-b border-white/10"
      )}
    >
      {/* Main Navigation Bar — Strictly Home, Rooms, Gallery, About Us + Single Primary "Reserve" Button */}
      <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href="/" className="shrink-0">
          <BrandMark variant="light" />
        </Link>

        <nav className="hidden md:flex items-center gap-9">
          {PUBLIC_NAV.map((item) => {
            const isActive =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "font-display text-[11px] font-medium uppercase tracking-[0.16em] transition-colors relative py-1",
                  isActive ? "text-white" : "text-white/75 hover:text-white"
                )}
              >
                {item.label}
                {isActive && (
                  <span className="absolute bottom-0 left-0 right-0 h-[1.5px] bg-brass" />
                )}
              </Link>
            );
          })}
        </nav>

        {/* Single Primary CTA Button */}
        <div className="hidden md:flex items-center">
          <Link
            href="/reserve"
            className="inline-flex h-10 items-center gap-2 border border-brass bg-brass px-6 font-display text-[11px] font-semibold uppercase tracking-[0.16em] text-obsidian transition-colors hover:bg-white hover:border-white"
          >
            <span>Reserve</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {/* Mobile menu button */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          className="md:hidden inline-flex h-9 w-9 items-center justify-center border border-white/25 text-white hover:bg-white/10 cursor-pointer"
          aria-label="Toggle navigation menu"
        >
          {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-white/10 bg-obsidian px-4 py-5">
          <div className="flex flex-col space-y-1">
            {PUBLIC_NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="py-2.5 border-b border-white/10 font-display text-[11px] uppercase tracking-[0.16em] text-white/85 hover:text-white"
              >
                {item.label}
              </Link>
            ))}
            <Link
              href="/reserve"
              onClick={() => setMobileOpen(false)}
              className="mt-4 inline-flex h-11 items-center justify-center gap-2 bg-brass font-display text-[11px] font-semibold uppercase tracking-[0.16em] text-obsidian"
            >
              <span>Reserve</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
