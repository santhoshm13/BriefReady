import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/ui/cn";

export const cardVariants = cva("rounded-2xl transition-[border-color,background-color] duration-200 ease-out", {
  variants: {
    surface: {
      obsidian: "br-panel",
      elevated: "br-card",
      sapphire: "br-surface-sapphire",
      indigo: "br-surface-indigo",
      confirmed: "border border-sky-400/30 bg-sky-500/[0.09] shadow-[inset_0_1px_0_rgba(125,211,252,0.12)]",
      unclear: "border border-amber-400/30 bg-amber-500/[0.09] shadow-[inset_0_1px_0_rgba(252,211,77,0.12)]",
      excluded: "border border-violet-400/30 bg-violet-500/[0.09] shadow-[inset_0_1px_0_rgba(196,181,253,0.12)]",
      missing: "border border-rose-400/30 bg-rose-500/[0.09] shadow-[inset_0_1px_0_rgba(253,164,175,0.12)]",
    },
  },
  defaultVariants: {
    surface: "obsidian",
  },
});

export interface CardProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof cardVariants> {}

export function Card({ className, surface, ...props }: CardProps) {
  return (
    <div
      data-slot="card"
      data-surface={surface ?? "obsidian"}
      className={cn(cardVariants({ surface }), className)}
      {...props}
    />
  );
}

export function CardHeader({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      data-slot="card-header"
      className={cn("flex flex-col gap-1 px-5 pt-5 pb-3", className)}
      {...props}
    />
  );
}

export function CardTitle({ className, ...props }: React.HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h3
      data-slot="card-title"
      className={cn("text-sm font-semibold tracking-[-0.01em] text-[#F5F7FA]", className)}
      {...props}
    />
  );
}

export function CardDescription({ className, ...props }: React.HTMLAttributes<HTMLParagraphElement>) {
  return (
    <p
      data-slot="card-description"
      className={cn("text-xs leading-relaxed text-[#A8B3C5]", className)}
      {...props}
    />
  );
}

export function CardContent({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div data-slot="card-content" className={cn("px-5 pb-5", className)} {...props} />;
}
