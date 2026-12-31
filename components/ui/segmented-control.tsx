"use client";

import * as React from "react";
import { motion } from "framer-motion";
import { cn } from "@/lib/ui/cn";

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  count?: number;
  icon?: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  tone?: "default" | "confirmed" | "unclear" | "excluded" | "missing";
}

interface SegmentedControlProps<T extends string> {
  id: string;
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  size?: "sm" | "md";
  className?: string;
  fullWidth?: boolean;
  pillClassName?: string;
}

export function SegmentedControl<T extends string>({
  id,
  options,
  value,
  onChange,
  ariaLabel,
  size = "md",
  className,
  fullWidth = false,
  pillClassName,
}: SegmentedControlProps<T>) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      data-slot="segmented-control"
      className={cn(
        "relative inline-flex items-center gap-0.5 rounded-full border border-white/[0.10] bg-[#0B0E15]/90 p-1 shadow-[inset_0_1px_2px_rgba(0,0,0,0.45)]",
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
              "br-focus relative z-10 inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full font-medium transition-colors duration-150 ease-out active:scale-[0.98]",
              fullWidth && "flex-1",
              size === "sm"
                ? "min-h-8 px-2.5 text-xs [&_svg]:size-3.5"
                : "min-h-9 px-3.5 text-xs sm:text-[13px] [&_svg]:size-3.5",
              active ? "text-white" : "text-[#A8B3C5] hover:text-[#F5F7FA]",
            )}
          >
            {active && (
              <motion.span
                layoutId={`br-seg-${id}`}
                transition={{ type: "spring", stiffness: 460, damping: 36, mass: 0.7 }}
                className={cn(
                  "absolute inset-0 -z-10 rounded-full border border-blue-400/35 bg-gradient-to-b from-blue-500/30 to-indigo-600/35 shadow-[0_2px_10px_rgba(37,99,235,0.28),inset_0_1px_0_rgba(255,255,255,0.16)]",
                  pillClassName,
                )}
              />
            )}
            {Icon && <Icon className="shrink-0" aria-hidden={true} />}
            <span>{opt.label}</span>
            {typeof opt.count === "number" && (
              <span
                className={cn(
                  "br-mono rounded-full px-1.5 py-0.5 text-[10px] leading-none",
                  active
                    ? "bg-white/16 text-white"
                    : opt.tone === "confirmed"
                      ? "bg-sky-500/18 text-[#7DD3FC]"
                      : opt.tone === "unclear"
                        ? "bg-amber-500/18 text-[#FCD34D]"
                        : opt.tone === "excluded"
                          ? "bg-violet-500/18 text-[#C4B5FD]"
                          : opt.tone === "missing"
                            ? "bg-rose-500/18 text-[#FDA4AF]"
                            : "bg-white/[0.08] text-[#A8B3C5]",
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
