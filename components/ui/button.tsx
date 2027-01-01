import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/ui/cn";

export const buttonVariants = cva(
  "br-focus inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl font-medium transition-[background-color,border-color,color,box-shadow,transform,opacity] duration-150 ease-out active:scale-[0.98] disabled:pointer-events-none disabled:opacity-45 [&_svg]:pointer-events-none [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary:
          "border border-[#7F5539] bg-[#7F5539] font-semibold text-[#F5EBE0] shadow-[0_4px_14px_rgba(127,85,57,0.18)] hover:border-[#9C6644] hover:bg-[#9C6644]",
        secondary:
          "border border-[#D6CCC2] bg-[#FAF5EF] text-[#2C221B] hover:border-[#B08968] hover:bg-[#EDE0D4]",
        warm:
          "border border-[#B08968]/55 bg-[#DDB892] font-semibold text-[#2C221B] hover:bg-[#E6CCB2]",
        ghost:
          "border border-transparent bg-transparent text-[#56483E] hover:bg-[#EDE0D4] hover:text-[#2C221B]",
        outline:
          "border border-[#B08968]/60 bg-transparent text-[#7F5539] hover:bg-[#EDE0D4]",
        destructive:
          "border border-[#9C6644] bg-[#E3D5CA] font-semibold text-[#7F5539] hover:bg-[#9C6644] hover:text-[#F5EBE0]",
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
