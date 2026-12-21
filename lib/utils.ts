import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";
import { differenceInCalendarDays, format, parseISO, isValid } from "date-fns";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatINR(amount: number, showDecimals = false): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  }).format(amount);
}

export function formatShortDate(dateStr: string | null | undefined): string {
  if (!dateStr) return "—";
  const parsed = parseISO(dateStr);
  if (!isValid(parsed)) return dateStr;
  return format(parsed, "dd MMM yyyy");
}

export function formatDayMonth(dateStr: string | null | undefined): string {
  if (!dateStr) return "—";
  const parsed = parseISO(dateStr);
  if (!isValid(parsed)) return dateStr;
  return format(parsed, "dd MMM");
}

export function computeNights(checkIn: string, checkOut: string): number {
  const start = parseISO(checkIn);
  const end = parseISO(checkOut);
  if (!isValid(start) || !isValid(end)) return 0;
  return Math.max(0, differenceInCalendarDays(end, start));
}

export function calculateStayPricing(
  nightlyTotal: number,
  nights: number,
  gstRate = 12,
  discountAmount = 0,
  depositPercent = 20
) {
  const safeNights = Math.max(0, nights);
  const subtotal = Math.round(nightlyTotal * safeNights);
  const discountedSubtotal = Math.max(0, subtotal - discountAmount);
  const gst = Math.round((discountedSubtotal * gstRate) / 100);
  const total = discountedSubtotal + gst;
  const depositAmount = Math.round((total * depositPercent) / 100);
  const balanceDue = Math.max(0, total - depositAmount);
  return {
    nights: safeNights,
    subtotal,
    discount: discountAmount,
    gstRate,
    gst,
    total,
    depositPercent,
    depositAmount,
    balanceDue,
  };
}

export function generateBookingCode(prefix = "UH"): string {
  const year = new Date().getFullYear();
  const suffix = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}-${year}-${suffix}`;
}

export function generatePaymentRef(prefix: string, len = 6): string {
  return `${prefix}-${Date.now().toString().slice(-len)}`;
}

export function rangesOverlap(
  aStart: string,
  aEnd: string,
  bStart: string,
  bEnd: string
): boolean {
  // Half-open [check_in, check_out) matching Postgres daterange('[)')
  return aStart < bEnd && bStart < aEnd;
}

export function toIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getInitials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}
