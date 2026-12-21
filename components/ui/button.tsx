import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap font-display text-[11px] font-medium uppercase tracking-[0.14em] transition-all duration-200 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-brass disabled:pointer-events-none disabled:opacity-45 cursor-pointer rounded-none",
  {
    variants: {
      variant: {
        default:
          "bg-obsidian text-white border border-obsidian hover:bg-[#232321] hover:border-[#232321]",
        outline:
          "bg-transparent text-obsidian border border-obsidian hover:bg-obsidian hover:text-white",
        outlineLight:
          "bg-transparent text-white border border-white/80 hover:bg-white hover:text-obsidian",
        brass:
          "bg-brass text-white border border-brass hover:bg-brass-dark hover:border-brass-dark",
        subtle:
          "bg-mist text-obsidian border border-hairline hover:border-obsidian",
        ghost:
          "bg-transparent text-obsidian hover:bg-mist border border-transparent",
        destructive:
          "bg-[#991b1b] text-white border border-[#991b1b] hover:bg-[#7f1d1d]",
        link: "text-obsidian underline-offset-4 hover:underline p-0 h-auto tracking-[0.12em]",
      },
      size: {
        default: "h-10 px-6",
        sm: "h-8 px-3.5 text-[10px] tracking-[0.13em]",
        lg: "h-12 px-8 text-[11px]",
        icon: "h-9 w-9 p-0",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export { Button, buttonVariants };
