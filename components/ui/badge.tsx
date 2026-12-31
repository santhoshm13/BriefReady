import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import {
  Ban,
  CircleAlert,
  CircleCheck,
  CircleDashed,
  CircleMinus,
  ShieldCheck,
} from "lucide-react";
import { cn } from "@/lib/ui/cn";
import type { DisplayStatus } from "@/lib/ui/present";

export const badgeVariants = cva(
  "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-medium tracking-wide [&_svg]:size-3 [&_svg]:shrink-0",
  {
    variants: {
      tone: {
        neutral: "border-white/[0.12] bg-white/[0.06] text-[#d9d7cf]",
        sapphire: "border-accent/35 bg-accent/16 text-accent",
        indigo: "border-white/15 bg-white/5 text-[#d9d7cf]",
        confirmed: "border-white/20 bg-white/8 text-[#d9d7cf]",
        unclear: "border-accent/35 bg-accent/16 text-accent",
        excluded: "border-white/15 bg-transparent text-[#bbb9b1]",
        missing: "border-dashed border-white/35 bg-white/5 text-[#d9d7cf]",
        blocked: "border-accent/45 bg-accent/10 text-accent",
      },
    },
    defaultVariants: {
      tone: "neutral",
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, tone, ...props }: BadgeProps) {
  return (
    <span
      data-slot="badge"
      data-tone={tone ?? "neutral"}
      className={cn(badgeVariants({ tone }), className)}
      {...props}
    />
  );
}

const statusIconMap: Record<DisplayStatus, typeof CircleCheck> = {
  confirmed: ShieldCheck,
  unclear: CircleAlert,
  excluded: CircleMinus,
  missing: CircleDashed,
  blocked: Ban,
};

export function StatusBadge({
  status,
  label,
  className,
}: {
  status: DisplayStatus;
  label?: string;
  className?: string;
}) {
  const Icon = statusIconMap[status];
  const defaultLabel: Record<DisplayStatus, string> = {
    confirmed: "Confirmed",
    unclear: "Unclear",
    excluded: "Out of Scope",
    missing: "Missing",
    blocked: "Blocked for Review",
  };
  return (
    <Badge tone={status} className={className}>
      <Icon aria-hidden="true" />
      <span>{label ?? defaultLabel[status]}</span>
    </Badge>
  );
}

export function LineBadge({
  lineId,
  tone = "neutral",
  className,
}: {
  lineId: number | null | undefined;
  tone?: VariantProps<typeof badgeVariants>["tone"];
  className?: string;
}) {
  return (
    <span
      data-slot="line-badge"
      className={cn(
        "br-mono inline-flex shrink-0 items-center rounded-md border px-1.5 py-0.5 text-[11px] font-semibold leading-none",
        tone === "confirmed" && "border-white/20 bg-white/8 text-[#d9d7cf]",
        tone === "unclear" && "border-accent/35 bg-accent/16 text-accent",
        tone === "excluded" && "border-white/20 bg-white/8 text-[#d9d7cf]",
        (tone === "missing" || tone === "blocked") && "border-accent/35 bg-accent/16 text-accent",
        tone === "sapphire" && "border-accent/35 bg-accent/16 text-accent",
        tone === "indigo" && "border-accent/35 bg-accent/16 text-accent",
        tone === "neutral" && "border-white/[0.12] bg-white/[0.06] text-[#d9d7cf]",
        className,
      )}
    >
      S{lineId ?? "—"}
    </span>
  );
}
