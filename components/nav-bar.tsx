"use client";

import * as React from "react";
import {
  BarChart3,
  BookOpenCheck,
  BriefcaseBusiness,
  ChevronDown,
  Coffee,
  FileText,
  LayoutGrid,
  LoaderCircle,
  MessagesSquare,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Trash2,
} from "lucide-react";
import { motion } from "framer-motion";
import { BrandMark } from "./ui/brand-mark";
import { Button } from "./ui/button";
import { SegmentedControl } from "./ui/segmented-control";
import { cn } from "@/lib/ui/cn";

export type ViewId = "workspace" | "insights" | "brief" | "clarifications";

export interface NavPreset {
  label: string;
  subtitle: string;
  text: string;
  iconKey: "bakery" | "store" | "portfolio";
}

const presetIcons = {
  bakery: Coffee,
  store: ShoppingBag,
  portfolio: BriefcaseBusiness,
};

export interface NavStatus {
  tone: "idle" | "busy" | "verified" | "flagged" | "error";
  label: string;
}

export function NavBar({
  view,
  onViewChange,
  presets,
  onSelectPreset,
  onClearDraft,
  hasDraft,
  busy,
  disabled,
  status,
  questionCount,
  blockedCount,
  accountSlot,
  projectsSlot,
}: {
  view: ViewId;
  onViewChange: (v: ViewId) => void;
  presets: readonly NavPreset[];
  onSelectPreset: (text: string) => void;
  onClearDraft: () => void;
  hasDraft: boolean;
  busy: boolean;
  disabled: boolean;
  status: NavStatus;
  questionCount: number;
  blockedCount: number;
  accountSlot: React.ReactNode;
  projectsSlot?: React.ReactNode;
}) {
  const [menuOpen, setMenuOpen] = React.useState(false);
  const menuRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!menuOpen) return;
    function onDown(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setMenuOpen(false);
    }
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  const navOptions = React.useMemo(
    () => [
      { value: "workspace" as const, label: "Workspace", icon: LayoutGrid },
      {
        value: "insights" as const,
        label: "Insights",
        icon: BarChart3,
        count: blockedCount > 0 ? blockedCount : undefined,
        tone: "missing" as const,
      },
      { value: "brief" as const, label: "Brief & Checklist", icon: FileText },
      {
        value: "clarifications" as const,
        label: "Clarifications",
        icon: MessagesSquare,
        count: questionCount > 0 ? questionCount : undefined,
        tone: "unclear" as const,
      },
    ],
    [blockedCount, questionCount],
  );

  const mobileTabs = [
    { value: "workspace" as const, label: "Workspace", icon: LayoutGrid },
    { value: "insights" as const, label: "Insights", icon: BarChart3, count: blockedCount },
    { value: "brief" as const, label: "Brief", icon: FileText },
    { value: "clarifications" as const, label: "Questions", icon: MessagesSquare, count: questionCount },
  ];

  return (
    <>
      <header className="br-glass sticky top-0 z-40 border-b">
        <div className="mx-auto flex h-16 w-full max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-6">
          {/* Left: Account drawer trigger + Brand mark */}
          <div className="flex min-w-0 items-center gap-2.5">
            {accountSlot}
            <button
              type="button"
              onClick={() => onViewChange("workspace")}
              className="br-focus flex items-center gap-2.5 rounded-xl py-1 pr-2 text-left transition-opacity hover:opacity-90"
            >
              <BrandMark className="size-8 shrink-0" />
              <div className="flex flex-col leading-none">
                <span className="text-[15px] font-semibold tracking-[-0.02em] text-[#F5F7FA]" translate="no">
                  BriefReady
                </span>
                <span className="hidden text-[10px] font-medium text-[#748096] sm:block">
                  Scope Verification
                </span>
              </div>
            </button>
          </div>

          {/* Center: Apple-style sliding segmented pill switcher (desktop) */}
          <div className="hidden xl:flex">
            <SegmentedControl
              id="primary-nav"
              ariaLabel="Primary workspace navigation"
              options={navOptions}
              value={view}
              onChange={onViewChange}
            />
          </div>

          {/* Right: Dynamic Island status pill + Reference Cases + Clear Draft */}
          <div className="flex items-center gap-2">
            {/* Dynamic Island status pill */}
            <motion.div
              layout
              transition={{ type: "spring", stiffness: 420, damping: 34 }}
              role="status"
              aria-live="polite"
              data-slot="status-island"
              className={cn(
                "hidden items-center gap-2 rounded-full border px-3 py-1.5 text-[11px] font-medium md:inline-flex",
                status.tone === "busy" && "border-blue-400/40 bg-blue-500/18 text-sky-200",
                status.tone === "verified" && "border-sky-400/35 bg-sky-500/14 text-[#7DD3FC]",
                status.tone === "flagged" && "border-amber-400/35 bg-amber-500/14 text-[#FCD34D]",
                status.tone === "error" && "border-rose-400/40 bg-rose-500/18 text-[#FDA4AF]",
                status.tone === "idle" && "border-white/[0.10] bg-[#11151E] text-[#A8B3C5]",
              )}
            >
              {status.tone === "busy" ? (
                <LoaderCircle className="size-3.5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
              ) : status.tone === "verified" ? (
                <ShieldCheck className="size-3.5" aria-hidden="true" />
              ) : status.tone === "flagged" || status.tone === "error" ? (
                <ShieldAlert className="size-3.5" aria-hidden="true" />
              ) : (
                <span className="size-1.5 rounded-full bg-blue-400" aria-hidden="true" />
              )}
              <span className="whitespace-nowrap">{status.label}</span>
            </motion.div>

            {/* Reference Cases Dropdown */}
            <div className="relative" ref={menuRef}>
              <Button
                variant="secondary"
                size="sm"
                aria-expanded={menuOpen}
                aria-haspopup="menu"
                disabled={disabled || busy}
                onClick={() => setMenuOpen((o) => !o)}
              >
                <BookOpenCheck aria-hidden="true" />
                <span className="hidden sm:inline">Reference Cases</span>
                <ChevronDown
                  className={cn(
                    "size-3.5 transition-transform duration-150",
                    menuOpen && "rotate-180",
                  )}
                  aria-hidden="true"
                />
              </Button>
              {menuOpen && (
                <div
                  role="menu"
                  aria-label="Reference case presets"
                  className="absolute right-0 mt-2 w-72 origin-top-right rounded-2xl border border-white/[0.14] bg-[#0D1119]/95 p-1.5 shadow-[0_22px_60px_rgba(0,0,0,0.72)] backdrop-blur-xl"
                >
                  <p className="px-3 py-1.5 text-[11px] font-medium text-[#748096]">
                    Load Reference Case
                  </p>
                  {presets.map((p) => {
                    const Icon = presetIcons[p.iconKey];
                    return (
                      <button
                        key={p.label}
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMenuOpen(false);
                          onSelectPreset(p.text);
                        }}
                        className="br-focus flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-blue-500/12"
                      >
                        <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg border border-blue-400/25 bg-blue-500/15 text-sky-300">
                          <Icon className="size-3.5" aria-hidden="true" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-xs font-semibold text-[#F5F7FA]">
                            {p.label}
                          </span>
                          <span className="mt-0.5 block text-[11px] leading-snug text-[#A8B3C5]">
                            {p.subtitle}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {projectsSlot}

            <Button
              variant="ghost"
              size="sm"
              disabled={disabled || busy || !hasDraft}
              onClick={onClearDraft}
              aria-label="Clear Draft"
              className="hidden sm:inline-flex"
            >
              <Trash2 aria-hidden="true" />
              <span>Clear Draft</span>
            </Button>
          </div>
        </div>

        {/* Tablet/medium segmented nav row */}
        <div className="hidden border-t border-white/[0.06] px-4 py-2 md:flex md:justify-center xl:hidden">
          <SegmentedControl
            id="tablet-nav"
            ariaLabel="Primary workspace navigation"
            options={navOptions}
            value={view}
            onChange={onViewChange}
            size="sm"
          />
        </div>
      </header>

      {/* Mobile iOS-style frosted bottom tab dock */}
      <nav
        aria-label="Mobile workspace navigation"
        className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 rounded-2xl border border-white/[0.14] bg-[#0B0E15]/95 p-1 shadow-[0_18px_46px_rgba(0,0,0,0.78)] backdrop-blur-xl md:hidden"
      >
        <div className="grid grid-cols-4 gap-1">
          {mobileTabs.map((t) => {
            const active = view === t.value;
            const Icon = t.icon;
            return (
              <button
                key={t.value}
                type="button"
                aria-current={active ? "page" : undefined}
                onClick={() => onViewChange(t.value)}
                className={cn(
                  "br-focus relative flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-[10px] font-medium transition-colors active:scale-[0.97]",
                  active ? "text-white" : "text-[#A8B3C5]",
                )}
              >
                {active && (
                  <motion.span
                    layoutId="br-mobile-dock-pill"
                    transition={{ type: "spring", stiffness: 460, damping: 36 }}
                    className="absolute inset-0 -z-10 rounded-xl border border-blue-400/35 bg-gradient-to-b from-blue-500/30 to-indigo-600/35"
                  />
                )}
                <span className="relative">
                  <Icon className="size-4" aria-hidden="true" />
                  {!!t.count && t.count > 0 && (
                    <span className="br-mono absolute -top-1.5 -right-2.5 flex min-w-4 items-center justify-center rounded-full bg-amber-500 px-1 text-[9px] font-bold leading-[14px] text-[#050608]">
                      {t.count}
                    </span>
                  )}
                </span>
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
