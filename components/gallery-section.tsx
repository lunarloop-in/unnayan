"use client";

import Link from "next/link";
import Image from "next/image";
import { useState, useEffect, useCallback } from "react";
import {
  Play,
  Pause,
  ChevronLeft,
  ChevronRight,
  X,
  Film,
  Camera,
  Maximize2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { GalleryItem } from "@/lib/types";

type FilterKey = "all" | "photo" | "video" | "Architecture" | "Suites" | "Nature" | "Experiences";

const FILTERS: Array<{ key: FilterKey; label: string }> = [
  { key: "all", label: "All Media" },
  { key: "photo", label: "Photos" },
  { key: "video", label: "Videos" },
  { key: "Architecture", label: "Architecture" },
  { key: "Suites", label: "Suites" },
  { key: "Experiences", label: "Experiences" },
];

export function GallerySection({
  items,
  showPageLink = false,
  previewLimit,
  totalCount,
}: {
  items: GalleryItem[];
  showPageLink?: boolean;
  previewLimit?: number;
  totalCount?: number;
}) {
  const [filter, setFilter] = useState<FilterKey>("all");
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [isPlaying, setIsPlaying] = useState(true);

  const isPreview = typeof previewLimit === "number";
  const baseItems = isPreview ? items.slice(0, previewLimit) : items;

  const visibleItems = isPreview
    ? baseItems
    : baseItems.filter((item) => {
        if (filter === "all") return true;
        if (filter === "photo" || filter === "video") return item.type === filter;
        return item.category === filter;
      });

  const activeItem = activeIndex !== null ? visibleItems[activeIndex] ?? null : null;

  const goPrev = useCallback(() => {
    setActiveIndex((idx) => {
      if (idx === null || visibleItems.length === 0) return null;
      return (idx - 1 + visibleItems.length) % visibleItems.length;
    });
    setIsPlaying(true);
  }, [visibleItems.length]);

  const goNext = useCallback(() => {
    setActiveIndex((idx) => {
      if (idx === null || visibleItems.length === 0) return null;
      return (idx + 1) % visibleItems.length;
    });
    setIsPlaying(true);
  }, [visibleItems.length]);

  useEffect(() => {
    if (activeIndex === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setActiveIndex(null);
      if (e.key === "ArrowLeft") goPrev();
      if (e.key === "ArrowRight") goNext();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeIndex, goPrev, goNext]);

  const photoCount = items.filter((i) => i.type === "photo").length;
  const videoCount = items.filter((i) => i.type === "video").length;
  const fullCount = totalCount ?? items.length;

  return (
    <section
      id="gallery"
      className="bg-canvas py-20 lg:py-24 border-b border-hairline scroll-mt-20"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-10">
        {/* Section Header + Minimal Editorial Filters */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-hairline pb-7">
          <div className="space-y-2 max-w-xl">
            <div className="flex items-center gap-3">
              <span className="h-px w-8 bg-brass" />
              <span className="font-display text-[10.5px] uppercase tracking-[0.2em] text-brass-dark font-medium">
                {isPreview
                  ? `Curated Preview · ${visibleItems.length} of ${fullCount} Photos & Films`
                  : `Visual Archive · ${photoCount} Photos · ${videoCount} Films`}
              </span>
            </div>
            <h2 className="font-display text-2xl sm:text-[28px] font-light uppercase tracking-[0.14em] text-obsidian">
              Homestay & Villa Gallery
            </h2>
            <p className="text-[13px] leading-relaxed text-slate-ink">
              Step inside Unnayan Homes through quiet architectural stills and
              short walkthrough films of our suites, pine grounds, and evening
              rituals.
            </p>
            {showPageLink && (
              <div className="pt-1">
                <div className="flex flex-wrap items-center gap-4 pt-1">
                  <Link href="/gallery" className="editorial-link text-obsidian">
                    Open Full Gallery Page
                    <ChevronRight className="h-3 w-3" />
                  </Link>
                </div>
              </div>
            )}
          </div>

          {!isPreview && (
            <>
              {/* Phone View: Crisp Dropdown Menu */}
              <div className="sm:hidden w-full">
                <Select
                  value={filter}
                  onValueChange={(value) => {
                    setFilter(value as FilterKey);
                    setActiveIndex(null);
                  }}
                >
                  <SelectTrigger
                    aria-label="Filter gallery media"
                    className="h-11 w-full border-obsidian font-display text-[10.5px] font-medium uppercase tracking-[0.14em]"
                  >
                    <SelectValue placeholder="Filter media" />
                  </SelectTrigger>
                  <SelectContent>
                    {FILTERS.map((f) => (
                      <SelectItem
                        key={f.key}
                        value={f.key}
                        className="font-display text-[10.5px] uppercase tracking-[0.14em]"
                      >
                        {f.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Desktop / Tablet View: Horizontal Filter Tabs */}
              <div className="hidden sm:flex flex-wrap items-center gap-1.5">
                {FILTERS.map((f) => {
                  const active = filter === f.key;
                  return (
                    <button
                      key={f.key}
                      type="button"
                      onClick={() => {
                        setFilter(f.key);
                        setActiveIndex(null);
                      }}
                      className={cn(
                        "px-3.5 py-2 border font-display text-[10px] font-medium uppercase tracking-[0.14em] transition-colors cursor-pointer",
                        active
                          ? "border-obsidian bg-obsidian text-white"
                          : "border-hairline bg-canvas text-slate-ink hover:border-obsidian hover:text-obsidian"
                      )}
                    >
                      {f.label}
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>

        {/* Architectural Gallery Layout — Full-Width Featured Film + Balanced Grid (zero orphans!) */}
        {(() => {
          const showFeaturedBanner =
            filter === "all" && visibleItems.length > 1 && visibleItems[0]?.featured;
          const bannerItem = showFeaturedBanner ? visibleItems[0] : null;
          const gridItems = showFeaturedBanner ? visibleItems.slice(1) : visibleItems;
          const gridOffset = showFeaturedBanner ? 1 : 0;

          return (
            <div className="space-y-4">
              {bannerItem && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveIndex(0);
                    setIsPlaying(true);
                  }}
                  className="group relative w-full h-[320px] sm:h-[420px] lg:h-[480px] overflow-hidden border border-hairline bg-obsidian text-left cursor-pointer focus:outline-none focus-visible:ring-1 focus-visible:ring-brass"
                >
                  <Image
                    src={bannerItem.poster || bannerItem.src}
                    alt={bannerItem.title}
                    fill
                    sizes="(max-width: 1280px) 100vw, 1216px"
                    className="object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-obsidian/80 via-obsidian/20 to-transparent" />
                  <div className="absolute top-4 left-4 right-4 flex items-center justify-between gap-2">
                    <span className="room-overlay-strip inline-flex items-center gap-1.5 px-3 py-1.5 font-display text-[9.5px] uppercase tracking-[0.16em] text-white">
                      <Film className="h-3 w-3 text-brass" />
                      <span>Featured Film · {bannerItem.duration}</span>
                    </span>
                    <span className="inline-flex h-8 w-8 items-center justify-center bg-obsidian/70 border border-white/25 text-white opacity-0 transition-opacity duration-300 group-hover:opacity-100">
                      <Maximize2 className="h-3.5 w-3.5" />
                    </span>
                  </div>
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <span className="inline-flex h-16 w-16 items-center justify-center border border-white/85 bg-obsidian/60 text-white transition-all duration-300 group-hover:bg-brass group-hover:border-brass group-hover:text-obsidian group-hover:scale-105">
                      <Play className="h-6 w-6 fill-current ml-0.5" />
                    </span>
                  </div>
                  <div className="absolute bottom-0 left-0 right-0 p-5 sm:p-8 space-y-1.5">
                    <p className="font-display text-sm sm:text-lg font-light uppercase tracking-[0.16em] text-white">
                      {bannerItem.title}
                    </p>
                    <p className="text-xs sm:text-[13px] text-white/80 max-w-xl">
                      {bannerItem.caption}
                    </p>
                  </div>
                </button>
              )}

              <div
                className={cn(
                  "grid grid-cols-1 sm:grid-cols-2 gap-4",
                  showFeaturedBanner ? "lg:grid-cols-4" : "lg:grid-cols-3"
                )}
              >
                {gridItems.map((item, idx) => {
                  const thumbSrc =
                    item.type === "video" ? item.poster || item.src : item.src;

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveIndex(idx + gridOffset);
                        setIsPlaying(true);
                      }}
                      className="group relative aspect-[4/3] overflow-hidden border border-hairline bg-obsidian text-left cursor-pointer focus:outline-none focus-visible:ring-1 focus-visible:ring-brass"
                    >
                      <Image
                        src={thumbSrc}
                        alt={item.title}
                        fill
                        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                        className="object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                      />

                      <div className="absolute inset-0 bg-gradient-to-t from-obsidian/80 via-obsidian/10 to-transparent opacity-90 transition-opacity duration-300 group-hover:opacity-100" />

                      <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
                        <span className="room-overlay-strip inline-flex items-center gap-1.5 px-2.5 py-1 font-display text-[9px] uppercase tracking-[0.14em] text-white">
                          {item.type === "video" ? (
                            <>
                              <Film className="h-3 w-3 text-brass" />
                              <span>Film · {item.duration}</span>
                            </>
                          ) : (
                            <>
                              <Camera className="h-3 w-3 text-brass" />
                              <span>{item.category}</span>
                            </>
                          )}
                        </span>

                        <span className="inline-flex h-7 w-7 items-center justify-center bg-obsidian/70 border border-white/25 text-white opacity-0 transition-opacity duration-300 group-hover:opacity-100">
                          <Maximize2 className="h-3.5 w-3.5" />
                        </span>
                      </div>

                      {item.type === "video" && (
                        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                          <span className="inline-flex h-12 w-12 items-center justify-center border border-white/80 bg-obsidian/65 text-white transition-all duration-300 group-hover:bg-brass group-hover:border-brass group-hover:text-obsidian group-hover:scale-105">
                            <Play className="h-4 w-4 fill-current ml-0.5" />
                          </span>
                        </div>
                      )}

                      <div className="absolute bottom-0 left-0 right-0 p-3.5 sm:p-4 space-y-0.5">
                        <p className="font-display text-[11px] sm:text-xs font-medium uppercase tracking-[0.1em] text-white leading-snug">
                          {item.title}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })()}

        {isPreview && (
          <div className="flex justify-center pt-2">
            <Link
              href="/gallery"
              className="inline-flex h-11 items-center gap-2 border border-obsidian bg-transparent px-8 font-display text-[11px] font-medium uppercase tracking-[0.14em] text-obsidian transition-colors hover:bg-obsidian hover:text-white"
            >
              <span>
                Explore All {fullCount} Photos & Videos in Gallery
              </span>
              <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        )}
      </div>

      {/* Full-Screen Architectural Lightbox Modal */}
      {activeItem && activeIndex !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activeItem.title}
          className="fixed inset-0 z-50 bg-obsidian/95 backdrop-blur-sm flex flex-col justify-between p-4 sm:p-8"
        >
          {/* Top Bar */}
          <div className="flex items-center justify-between text-white border-b border-white/10 pb-4">
            <div className="flex items-center gap-3 min-w-0">
              <span className="font-display text-[10px] uppercase tracking-[0.16em] text-brass tabular-nums">
                {activeIndex + 1} / {visibleItems.length}
              </span>
              <span className="h-3.5 w-px bg-white/20" />
              <span className="font-display text-[11px] uppercase tracking-[0.14em] text-white truncate">
                {activeItem.title}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setActiveIndex(null)}
              aria-label="Close gallery viewer"
              className="inline-flex h-9 w-9 items-center justify-center border border-white/25 text-white hover:bg-white hover:text-obsidian transition-colors cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Stage */}
          <div className="relative flex-1 flex items-center justify-center my-4 min-h-0">
            <button
              type="button"
              onClick={goPrev}
              aria-label="Previous item"
              className="absolute left-0 sm:left-2 z-10 inline-flex h-11 w-11 items-center justify-center border border-white/25 bg-obsidian/70 text-white hover:bg-white hover:text-obsidian transition-colors cursor-pointer"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>

            <div className="relative w-full max-w-5xl aspect-[16/10] bg-black border border-white/15 overflow-hidden">
              {activeItem.type === "video" && activeItem.src ? (
                <video
                  key={activeItem.id}
                  src={activeItem.src}
                  poster={activeItem.poster}
                  controls
                  autoPlay
                  className="h-full w-full object-cover"
                />
              ) : activeItem.type === "video" ? (
                /* Cinematic film reel preview when no MP4 file is uploaded yet */
                <div className="relative h-full w-full overflow-hidden">
                  <Image
                    src={activeItem.poster || "/images/hero-exterior.jpg"}
                    alt={activeItem.title}
                    fill
                    sizes="90vw"
                    className={cn(
                      "object-cover transition-transform duration-[9000ms] ease-linear",
                      isPlaying ? "scale-110" : "scale-100"
                    )}
                  />
                  <div className="absolute inset-0 bg-obsidian/30" />
                  <div className="absolute bottom-5 left-5 right-5 flex items-center justify-between gap-4 bg-obsidian/80 border border-white/15 px-4 py-3">
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => setIsPlaying((p) => !p)}
                        className="inline-flex h-9 w-9 items-center justify-center border border-brass bg-brass text-obsidian cursor-pointer"
                        aria-label={isPlaying ? "Pause reel preview" : "Play reel preview"}
                      >
                        {isPlaying ? (
                          <Pause className="h-4 w-4" />
                        ) : (
                          <Play className="h-4 w-4 ml-0.5" />
                        )}
                      </button>
                      <div>
                        <p className="font-display text-[10px] uppercase tracking-[0.14em] text-brass">
                          Villa Film Preview · {activeItem.duration}
                        </p>
                        <p className="text-[11px] text-white/75">
                          Ambient reel ready — connect your MP4 or video link to stream full video.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <Image
                  src={activeItem.src}
                  alt={activeItem.title}
                  fill
                  sizes="90vw"
                  className="object-contain"
                />
              )}
            </div>

            <button
              type="button"
              onClick={goNext}
              aria-label="Next item"
              className="absolute right-0 sm:right-2 z-10 inline-flex h-11 w-11 items-center justify-center border border-white/25 bg-obsidian/70 text-white hover:bg-white hover:text-obsidian transition-colors cursor-pointer"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>

          {/* Bottom Caption Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-t border-white/10 pt-4 text-white">
            <p className="text-xs text-white/80 max-w-2xl leading-relaxed">
              {activeItem.caption}
            </p>
            <span className="font-display text-[10px] uppercase tracking-[0.16em] text-brass shrink-0">
              {activeItem.type === "video" ? "Film" : "Photo"} · {activeItem.category}
            </span>
          </div>
        </div>
      )}
    </section>
  );
}
