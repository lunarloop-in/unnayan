import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 border px-2.5 py-0.5 font-display text-[9.5px] font-medium uppercase tracking-[0.13em] transition-colors rounded-none whitespace-nowrap",
  {
    variants: {
      variant: {
        default: "border-obsidian bg-obsidian text-white",
        outline: "border-hairline bg-transparent text-slate-ink",
        brass: "border-brass/40 bg-brass-soft text-brass-dark",
        success: "border-[#2f5d42]/30 bg-[#edf5f0] text-[#1e462f]",
        warning: "border-[#a16207]/30 bg-[#fef8e7] text-[#854d0e]",
        danger: "border-[#991b1b]/30 bg-[#fdf2f2] text-[#991b1b]",
        info: "border-[#1e3a5f]/25 bg-[#eef3f8] text-[#1e3a5f]",
        mist: "border-hairline bg-mist text-obsidian",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };
