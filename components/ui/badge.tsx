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
        tone === "neutral" && "border-[#e4d8d0] bg-[#f2effb] text-[#503e36]",
        tone === "sandal" && "border-[#c29b80]/50 bg-[#ffefd3] text-[#291913]",
        tone === "chestnut" && "border-[#63371f] bg-[#63371f] text-[#fcfaf8]",
        tone === "outline" && "border-[#c29b80]/60 bg-transparent text-[#63371f]",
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
        status === "confirmed" && "border border-solid border-[#63371f] bg-[#f8efe7] text-[#291913] [&_svg]:text-[#63371f]",
        status === "unclear" && "border border-dotted border-[#8d4a24] bg-[#ffefd3] text-[#291913] [&_svg]:text-[#8d4a24]",
        status === "excluded" && "border border-solid border-[#c29b80] bg-[#e8edff] text-[#291913] [&_svg]:text-[#503e36]",
        status === "missing" && "border border-dashed border-[#c29b80] bg-[#f2effb] text-[#503e36] [&_svg]:text-[#695951]",
        status === "blocked" && "border border-solid border-[#8d4a24] border-l-2 bg-[#f3e9e2] text-[#291913] [&_svg]:text-[#63371f]",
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
        "br-mono inline-flex shrink-0 items-center rounded border border-[#e4d8d0] bg-[#f3e9e2] px-1.5 py-0.5 text-[10px] font-semibold leading-none text-[#503e36]",
        className,
      )}
    >
      S{lineId ?? "—"}
    </span>
  );
}
