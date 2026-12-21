"use client";

import { useState } from "react";
import { Plus, Minus } from "lucide-react";
import { cn } from "@/lib/utils";

export interface FaqItem {
  question: string;
  answer: string;
}

interface FaqSectionProps {
  eyebrow?: string;
  title?: string;
  subtitle?: string;
  items: FaqItem[];
  surface?: "mist" | "canvas";
  className?: string;
}

export function FaqSection({
  subtitle = "Clear answers on stays, deposits, multi-room reservations, and arrival at Unnayan Homes.",
  items,
  surface = "mist",
  className,
}: FaqSectionProps) {
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  return (
    <section
      className={cn(
        "border-t border-hairline py-16 sm:py-20",
        surface === "mist" ? "editorial-mist-band" : "bg-canvas",
        className
      )}
    >
      <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 space-y-10">
        {/* Centered FAQ Heading + Subheading */}
        <div className="text-center space-y-3">
          <h2 className="font-display text-2xl sm:text-3xl font-light uppercase tracking-[0.2em] text-obsidian">
            FAQ
          </h2>
          <p className="text-[13px] leading-[1.75] text-slate-ink max-w-xl mx-auto">
            {subtitle}
          </p>
        </div>

        {/* Centered Sharp Hairline Accordion */}
        <div className="bg-canvas border border-hairline divide-y divide-hairline">
          {items.map((item, idx) => {
            const isOpen = openIdx === idx;
            return (
              <div key={item.question} className="transition-colors">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenIdx(isOpen ? null : idx)}
                  className="w-full flex items-center justify-between gap-6 px-6 py-5 text-left cursor-pointer hover:bg-mist/50 transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-brass"
                >
                  <span className="flex items-baseline gap-4 min-w-0">
                    <span className="font-display text-[10px] tracking-[0.14em] text-brass-dark tabular-nums shrink-0">
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                    <span className="font-display text-xs sm:text-[13px] font-medium uppercase tracking-[0.09em] text-obsidian leading-snug">
                      {item.question}
                    </span>
                  </span>
                  <span
                    className={cn(
                      "inline-flex h-7 w-7 items-center justify-center border shrink-0 transition-colors",
                      isOpen
                        ? "border-obsidian bg-obsidian text-brass"
                        : "border-hairline text-obsidian"
                    )}
                    aria-hidden="true"
                  >
                    {isOpen ? (
                      <Minus className="h-3.5 w-3.5" />
                    ) : (
                      <Plus className="h-3.5 w-3.5" />
                    )}
                  </span>
                </button>

                {isOpen && (
                  <div className="px-6 pb-6 pl-14 pr-8">
                    <p className="text-[13px] leading-[1.85] text-slate-ink">
                      {item.answer}
                    </p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
