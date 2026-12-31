import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/ui/cn";

export const buttonVariants = cva(
  "br-focus inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl font-medium transition-[background-color,border-color,color,box-shadow,transform,opacity] duration-150 ease-out active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary: "br-cta font-semibold text-black",
        secondary:
          "border border-white/[0.12] bg-[#171717] text-[#faf9f5] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] hover:border-white/[0.22] hover:bg-[#1e1e1e]",
        sapphire:
          "border border-accent/35 bg-accent/20 text-accent shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] hover:border-accent/55 hover:bg-accent/30",
        ghost:
          "border border-transparent bg-transparent text-[#bbb9b1] hover:bg-white/[0.06] hover:text-[#faf9f5]",
        destructive:
          "border border-transparent bg-transparent text-rose-300 hover:border-rose-400/30 hover:bg-rose-500/15 hover:text-rose-200",
        destructiveSolid:
          "border border-rose-400/40 bg-rose-600/90 font-semibold text-white shadow-[0_8px_20px_rgba(225,29,72,0.28)] hover:bg-rose-500",
        outline:
          "border border-white/[0.12] bg-[#101010]/80 text-[#eae7e0] hover:border-accent/40 hover:bg-accent/10 hover:text-white",
      },
      size: {
        xs: "min-h-8 rounded-lg px-2.5 text-xs [&_svg]:size-3.5",
        sm: "min-h-9 rounded-lg px-3 text-xs [&_svg]:size-3.5",
        md: "min-h-10 rounded-xl px-4 text-sm [&_svg]:size-4",
        lg: "min-h-12 rounded-xl px-5 text-sm font-semibold [&_svg]:size-4",
        icon: "size-9 rounded-lg [&_svg]:size-4",
      },
    },
    defaultVariants: {
      variant: "secondary",
      size: "md",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, type = "button", ...props }, ref) => {
    return (
      <button
        ref={ref}
        type={type}
        data-slot="button"
        data-variant={variant ?? "secondary"}
        className={cn(buttonVariants({ variant, size }), className)}
        {...props}
      />
    );
  },
);
Button.displayName = "Button";
