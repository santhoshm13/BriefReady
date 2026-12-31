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
        neutral: "border-white/[0.12] bg-white/[0.06] text-[#CBD5E1]",
        sapphire: "border-blue-400/35 bg-blue-500/16 text-sky-200",
        indigo: "border-indigo-400/35 bg-indigo-500/16 text-indigo-200",
        confirmed: "border-sky-400/35 bg-sky-500/16 text-[#7DD3FC]",
        unclear: "border-amber-400/35 bg-amber-500/16 text-[#FCD34D]",
        excluded: "border-violet-400/35 bg-violet-500/16 text-[#C4B5FD]",
        missing: "border-rose-400/35 bg-rose-500/16 text-[#FDA4AF]",
        blocked: "border-rose-400/45 bg-rose-500/20 text-[#FDA4AF]",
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
        tone === "confirmed" && "border-sky-400/35 bg-sky-500/16 text-[#7DD3FC]",
        tone === "unclear" && "border-amber-400/35 bg-amber-500/16 text-[#FCD34D]",
        tone === "excluded" && "border-violet-400/35 bg-violet-500/16 text-[#C4B5FD]",
        (tone === "missing" || tone === "blocked") && "border-rose-400/35 bg-rose-500/16 text-[#FDA4AF]",
        tone === "sapphire" && "border-blue-400/35 bg-blue-500/16 text-sky-200",
        tone === "indigo" && "border-indigo-400/35 bg-indigo-500/16 text-indigo-200",
        tone === "neutral" && "border-white/[0.12] bg-white/[0.06] text-[#CBD5E1]",
        className,
      )}
    >
      S{lineId ?? "—"}
    </span>
  );
}
