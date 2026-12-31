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
  MessagesSquare,
  ShoppingBag,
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

export function NavBar({
  hasReview,
  view,
  onViewChange,
  presets,
  onSelectPreset,
  busy,
  disabled,
  questionCount,
  blockedCount,
  accountSlot,
  projectsSlot,
}: {
  hasReview: boolean;
  view: ViewId;
  onViewChange: (v: ViewId) => void;
  presets: readonly NavPreset[];
  onSelectPreset: (text: string) => void;
  busy: boolean;
  disabled: boolean;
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
      { value: "brief" as const, label: "Brief", icon: FileText },
      {
        value: "clarifications" as const,
        label: "Questions",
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
          <div className="flex min-w-0 items-center gap-1 sm:gap-2.5">
            {accountSlot}
            <button
              type="button"
              onClick={() => onViewChange("workspace")}
              className="br-focus flex items-center gap-2.5 rounded-xl py-1 pr-2 text-left transition-opacity hover:opacity-90"
            >
              <BrandMark className="size-7 sm:size-8 shrink-0" />
              <div className="flex flex-col leading-none">
                <span className="text-[15px] font-semibold tracking-[-0.02em] text-[#faf9f5]" translate="no">
                  BriefReady
                </span>
              </div>
            </button>
          </div>

          {/* Center: Apple-style sliding segmented pill switcher (desktop) */}
          <div className={hasReview ? "hidden xl:flex" : "hidden"}>
            <SegmentedControl
              id="primary-nav"
              ariaLabel="Primary workspace navigation"
              options={navOptions}
              value={view}
              onChange={onViewChange}
            />
          </div>

          {/* Right: Examples and projects */}
          <div className="flex items-center gap-1 sm:gap-2">
            {/* Examples Dropdown */}
            <div className="relative" ref={menuRef}>
              <Button
                variant="secondary"
                size="sm"
                className="max-sm:px-2"
                aria-label="Examples"
                aria-expanded={menuOpen}
                aria-haspopup="menu"
                disabled={disabled || busy}
                onClick={() => setMenuOpen((o) => !o)}
              >
                <BookOpenCheck aria-hidden="true" />
                <span className="hidden sm:inline">Examples</span>
                <ChevronDown
                  className={cn(
                    "hidden sm:block size-3.5 transition-transform duration-150",
                    menuOpen && "rotate-180",
                  )}
                  aria-hidden="true"
                />
              </Button>
              {menuOpen && (
                <div
                  role="menu"
                  aria-label="Reference case presets"
                  className="absolute -right-16 sm:right-0 mt-2 w-[min(18rem,90vw)] origin-top-right rounded-2xl border border-white/[0.14] bg-[#0e0e0e]/95 p-1.5 shadow-[0_22px_60px_rgba(0,0,0,0.72)] backdrop-blur-xl"
                >
                  <p className="px-3 py-1.5 text-[11px] font-medium text-[#98968e]">
                    Try an example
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
                        className="br-focus flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-accent/12"
                      >
                        <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg border border-accent/25 bg-accent/15 text-accent">
                          <Icon className="size-3.5" aria-hidden="true" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-xs font-semibold text-[#faf9f5]">
                            {p.label}
                          </span>
                          <span className="mt-0.5 block text-[11px] leading-snug text-[#bbb9b1]">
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
          </div>
        </div>

        {/* Tablet/medium segmented nav row */}
        <div className={hasReview ? "hidden border-t border-white/[0.06] px-4 py-2 md:flex md:justify-center xl:hidden" : "hidden"}>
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
      {hasReview && <nav
        aria-label="Mobile workspace navigation"
        className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 rounded-2xl border border-white/[0.14] bg-[#0c0c0c]/95 p-1 shadow-[0_18px_46px_rgba(0,0,0,0.78)] backdrop-blur-xl md:hidden"
      >
        <div className="grid grid-cols-4 gap-1">
          {mobileTabs.map((t) => {
            const active = view === t.value;
            const Icon = t.icon;
            return (
              <button
                key={t.value}
                type="button"
                aria-label={t.label}
                aria-current={active ? "page" : undefined}
                onClick={() => onViewChange(t.value)}
                className={cn(
                  "br-focus relative flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-[10px] font-medium transition-colors active:scale-[0.97]",
                  active ? "text-white" : "text-[#bbb9b1]",
                )}
              >
                {active && (
                  <motion.span
                    layoutId="br-mobile-dock-pill"
                    transition={{ type: "spring", stiffness: 460, damping: 36 }}
                    className="absolute inset-0 -z-10 rounded-xl border border-accent/35 bg-accent/15"
                  />
                )}
                <span className="relative">
                  <Icon className="size-4" aria-hidden="true" />
                  {!!t.count && t.count > 0 && (
                    <span className="br-mono absolute -top-1.5 -right-2.5 flex min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[9px] font-bold leading-[14px] text-[#060606]">
                      {t.count}
                    </span>
                  )}
                </span>
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </nav>}
    </>
  );
}
