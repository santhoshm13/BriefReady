"use client";

import * as React from "react";
import { motion } from "framer-motion";
import { cn } from "@/lib/ui/cn";

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  count?: number;
  icon?: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
}

export function SegmentedControl<T extends string>({
  id,
  options,
  value,
  onChange,
  ariaLabel,
  size = "md",
  fullWidth = false,
  className,
}: {
  id: string;
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  size?: "sm" | "md";
  fullWidth?: boolean;
  className?: string;
}) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={cn(
        "relative inline-flex max-w-full flex-wrap items-center gap-0.5 rounded-2xl border border-[#e4d8d0] bg-[#f8f2ed] p-1 lg:rounded-full",
        fullWidth && "flex w-full",
        className,
      )}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        const Icon = opt.icon;
        return (
          <button
            key={opt.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(opt.value)}
            className={cn(
              "br-focus relative z-10 inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full font-medium transition-colors duration-150 active:scale-[0.98]",
              fullWidth && "flex-1",
              size === "sm"
                ? "min-h-8 px-2.5 text-xs [&_svg]:size-3.5"
                : "min-h-9 px-3.5 text-xs sm:text-[13px] [&_svg]:size-3.5",
              active ? "text-[#fcfaf8]" : "text-[#503e36] hover:text-[#291913]",
            )}
          >
            {active && (
              <motion.span
                layoutId={`br-sandal-seg-${id}`}
                transition={{ type: "spring", stiffness: 460, damping: 36, mass: 0.7 }}
                className="absolute inset-0 -z-10 rounded-full bg-[#63371f] shadow-[0_2px_8px_rgba(127,85,57,0.22)]"
              />
            )}
            {Icon && <Icon aria-hidden={true} />}
            <span>{opt.label}</span>
            {typeof opt.count === "number" && (
              <span
                className={cn(
                  "br-mono rounded-full px-1.5 py-0.5 text-[11px] leading-none",
                  active ? "bg-[#fcfaf8]/20 text-[#fcfaf8]" : "bg-[#ffffff] text-[#503e36]",
                )}
              >
                {opt.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
