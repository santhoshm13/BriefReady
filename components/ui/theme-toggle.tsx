"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "../theme-provider";
import { cn } from "@/lib/ui/cn";

export function ThemeToggle({ className }: { className?: string }) {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";

  return (
    <button
      type="button"
      data-slot="theme-toggle"
      onClick={toggleTheme}
      aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
      aria-pressed={isDark}
      title={isDark ? "Light mode" : "Dark mode"}
      className={cn(
        "br-focus br-theme-toggle inline-flex size-9 shrink-0 items-center justify-center rounded-xl border border-[#e4d8d0] bg-[#ffffff] text-[#503e36] transition-[background-color,border-color,color,transform] duration-150 ease-out hover:border-[#c29b80] hover:bg-[#f8efe7] hover:text-[#291913] active:scale-[0.96]",
        className,
      )}
    >
      <Moon className="br-icon-moon size-4" aria-hidden="true" />
      <Sun className="br-icon-sun size-4" aria-hidden="true" />
    </button>
  );
}
