import { cn } from "@/lib/utils";

interface BrandMarkProps {
  variant?: "light" | "dark";
  showSubtitle?: boolean;
  className?: string;
}

export function BrandMark({
  variant = "light",
  showSubtitle = false,
  className,
}: BrandMarkProps) {
  const stroke = variant === "light" ? "#FFFFFF" : "#0D0D0D";
  const textClass = variant === "light" ? "text-white" : "text-obsidian";
  const subClass =
    variant === "light" ? "text-white/60" : "text-muted-ink";

  return (
    <div className={cn("inline-flex items-center gap-3", className)}>
      {/* Minimalist architectural gable / evergreen crest */}
      <svg
        width="30"
        height="30"
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0"
        aria-hidden="true"
      >
        <rect x="2" y="2" width="32" height="32" stroke={stroke} strokeWidth="1.2" />
        <path
          d="M8 25L18 11L28 25"
          stroke={stroke}
          strokeWidth="1.4"
          strokeLinecap="square"
        />
        <path
          d="M14 25V19H22V25"
          stroke="#B59449"
          strokeWidth="1.4"
          strokeLinecap="square"
        />
        <line x1="6" y1="25" x2="30" y2="25" stroke={stroke} strokeWidth="1.2" />
      </svg>
      <div className="flex flex-col leading-none">
        <span
          className={cn(
            "font-display text-[13px] font-medium uppercase tracking-[0.26em]",
            textClass
          )}
        >
          UNNAYAN
        </span>
        <span
          className={cn(
            "font-display text-[8.5px] uppercase tracking-[0.32em] mt-1",
            showSubtitle ? subClass : "text-brass"
          )}
        >
          HOMES
        </span>
      </div>
    </div>
  );
}
