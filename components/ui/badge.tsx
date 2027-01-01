import * as React from "react";
import {
  AlertTriangle,
  CircleDashed,
  HelpCircle,
  MinusCircle,
  ShieldCheck,
} from "lucide-react";
import { cn } from "@/lib/ui/cn";
import type { DisplayStatus } from "@/lib/ui/signals";

export function Pill({
  tone = "neutral",
  className,
  children,
}: {
  tone?: "neutral" | "sandal" | "chestnut" | "outline";
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-medium [&_svg]:size-3 [&_svg]:shrink-0",
        tone === "neutral" && "border-[#D6CCC2] bg-[#EDEDE9] text-[#56483E]",
        tone === "sandal" && "border-[#B08968]/50 bg-[#E6CCB2] text-[#2C221B]",
        tone === "chestnut" && "border-[#7F5539] bg-[#7F5539] text-[#F5EBE0]",
        tone === "outline" && "border-[#B08968]/60 bg-transparent text-[#7F5539]",
        className,
      )}
    >
      {children}
    </span>
  );
}

const iconMap = {
  confirmed: ShieldCheck,
  unclear: HelpCircle,
  excluded: MinusCircle,
  missing: CircleDashed,
  blocked: AlertTriangle,
};

const labelMap: Record<DisplayStatus, string> = {
  confirmed: "Confirmed",
  unclear: "Unclear",
  excluded: "Out of Scope / Later",
  missing: "Missing",
  blocked: "Blocked for Review",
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
  const Icon = iconMap[status];
  return (
    <span
      data-slot="status-badge"
      data-status={status}
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold [&_svg]:size-3 [&_svg]:shrink-0",
        status === "confirmed" && "border border-solid border-[#7F5539] bg-[#EDE0D4] text-[#2C221B] [&_svg]:text-[#7F5539]",
        status === "unclear" && "border border-dotted border-[#9C6644] bg-[#E6CCB2] text-[#2C221B] [&_svg]:text-[#9C6644]",
        status === "excluded" && "border border-solid border-[#B08968] bg-[#D5BDAF] text-[#2C221B] [&_svg]:text-[#56483E]",
        status === "missing" && "border border-dashed border-[#B08968] bg-[#EDEDE9] text-[#56483E] [&_svg]:text-[#6E6158]",
        status === "blocked" && "border border-solid border-[#9C6644] border-l-2 bg-[#E3D5CA] text-[#2C221B] [&_svg]:text-[#7F5539]",
        className,
      )}
    >
      <Icon aria-hidden="true" />
      <span>{label ?? labelMap[status]}</span>
    </span>
  );
}

export function LineBadge({
  lineId,
  className,
}: {
  lineId: number | null | undefined;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "br-mono inline-flex shrink-0 items-center rounded border border-[#D6CCC2] bg-[#E3D5CA] px-1.5 py-0.5 text-[10px] font-semibold leading-none text-[#56483E]",
        className,
      )}
    >
      S{lineId ?? "—"}
    </span>
  );
}
