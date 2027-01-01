import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/ui/cn";

export const buttonVariants = cva(
  "br-focus inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl font-medium transition-[background-color,border-color,color,box-shadow,transform,opacity] duration-150 ease-out active:scale-[0.98] disabled:pointer-events-none disabled:opacity-45 [&_svg]:pointer-events-none [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary:
          "border border-[#63371f] bg-[#63371f] font-semibold text-[#fcfaf8] shadow-[0_4px_14px_rgba(127,85,57,0.18)] hover:border-[#8d4a24] hover:bg-[#8d4a24]",
        secondary:
          "border border-[#e4d8d0] bg-[#ffffff] text-[#291913] hover:border-[#c29b80] hover:bg-[#f8efe7]",
        warm:
          "border border-[#c29b80]/55 bg-[#f3cfaa] font-semibold text-[#291913] hover:bg-[#ffefd3]",
        ghost:
          "border border-transparent bg-transparent text-[#503e36] hover:bg-[#f8efe7] hover:text-[#291913]",
        outline:
          "border border-[#c29b80]/60 bg-transparent text-[#63371f] hover:bg-[#f8efe7]",
        destructive:
          "border border-[#8d4a24] bg-[#f3e9e2] font-semibold text-[#63371f] hover:bg-[#8d4a24] hover:text-[#fcfaf8]",
      },
      size: {
        xs: "min-h-8 rounded-lg px-2.5 text-xs [&_svg]:size-3.5",
        sm: "min-h-9 rounded-lg px-3.5 text-xs [&_svg]:size-3.5",
        md: "min-h-10 rounded-xl px-4 text-sm [&_svg]:size-4",
        lg: "min-h-12 rounded-xl px-6 text-sm font-semibold [&_svg]:size-4",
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
  ({ className, variant, size, type = "button", ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      data-slot="button"
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  ),
);
Button.displayName = "Button";
