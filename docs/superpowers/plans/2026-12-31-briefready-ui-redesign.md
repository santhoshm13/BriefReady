# BriefReady Frontend Overhaul Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deliver a complete Obsidian × Electric Sapphire × Indigo frontend overhaul of BriefReady (Supabase structural precision × Apple frosted navigation and tactile micro-interactions, strictly zero green) inside the isolated `ui-redesign` git worktree while keeping **zero frozen backend files** modified.

**Architecture:** All visual changes live purely in presentation files (`app/globals.css`, `app/layout.tsx`, `app/icon.svg`, `app/confirm/page.tsx`, `components/**`, `lib/ui/**`) consuming the existing frozen types (`lib/contracts.ts`, `lib/rules/**`, `lib/ai/audit.ts`, `lib/outputs/**`, `lib/workspace/**`). Four top-level workspace views (`Workspace`, `Insights`, `Brief & Checklist`, `Clarifications`) replace the single narrow tab card while preserving 100% of BriefReady workflows, API routes, and the `"briefready.draft.v1"` `localStorage` contract.

**Tech Stack:** Next.js 16.5.3 App Router, React 19, TypeScript 5, Tailwind CSS v4 (`@tailwindcss/turbopack`), Framer Motion, Recharts, Lucide React, `clsx` + `tailwind-merge` + `class-variance-authority`, `@fontsource-variable/inter`, `@fontsource-variable/jetbrains-mono`.

**Spec:** User brief (attached reference video `WhatsApp Video 2026-12-31 at 6.49.53 PM.mp4` — FleetX dark SaaS walkthrough).

## Global Constraints

- **Isolated branch:** All edits happen exclusively in `d:\MEET AND HAACK\briefready-ui-redesign` (branch `ui-redesign`, baseline commit `74802a55169d045ffe30d2d0357f593cbedd4faa`). Original `d:\MEET AND HAACK\briefready` (`feature/ai-frontend`) remains untouched.
- **Strict backend freeze:** Zero edits, renames, moves, or formatting changes to `app/api/**`, `app/workspace.ts`, `lib/contracts.ts`, `lib/imports.ts`, `lib/ai/**`, `lib/analysis/**`, `lib/outputs/**`, `lib/rules/**`, `lib/verifier/**`, `lib/workspace/**`, `supabase/**`, `scripts/**`, `tests/**`, `.env*`, `next.config.ts`, `tsconfig.json`, `eslint.config.mjs`.
- **Storage compatibility:** Preserve `localStorage` key `"briefready.draft.v1"` and JSON shape `{ text, source, result, origins?, reviewOrigins?, project? }`.
- **Zero green:** No emerald/green (`#3ECF8E`, `green-*`, `emerald-*`, teal-green) anywhere in brand marks, CTAs, status pills, charts, borders, or illustrations.
- **Rich color coverage over obsidian base:** Base void `#050608`, surfaces `#0B0D12` / `#11151E` / `#161B26`, with deliberate sapphire/indigo gradient banners, color-tinted KPI summary cards, semantic insight panels, chart fills, evidence highlights, and explainability callouts.
- **Formal institutional English:** No slang, casual banter, emojis, or hype ("magic", "zero hallucination") in UI copy, controls, tooltips, alerts, or explainability boxes.
- **Motion discipline:** Tactile springs via Framer Motion + fast CSS transitions (`150–240ms`, `cubic-bezier(0.22, 1, 0.36, 1)`), `active:scale-[0.98]`, no `transition: all`, honor `prefers-reduced-motion`. No Three.js/R3F and no heavy scroll choreography.
- **Accessibility & responsiveness:** Visible focus rings (`ring-2 ring-blue-500/60`), icons + labels accompanying all status colors, WCAG AA contrast on dark and color-filled surfaces, `44px` tap targets on mobile (`390px`), zero horizontal overflow at `1440px` and `390px`.

## Review Focus

1. **Corrupted or legacy `localStorage` drafts:** Reloading with partial/corrupt `"briefready.draft.v1"` recovers text gracefully and shows a formal recovery notice without crashing.
2. **Bidirectional highlight mismatch:** Clicking a finding whose quote is ambiguous/blocked or has multi-line offsets focuses safely without crashing or hiding the notice.
3. **Manual edit overwrite protection:** Re-running analysis, loading a sample preset, clearing the draft, or opening a cloud project while manual decisions exist opens a formal confirmation modal (cancelling preserves edits untouched).
4. **Empty, loading, invalid-length, timeout, and API error states:** Short (<8 chars), oversized (>5,000 chars), greeting/422, 429/503, cancelled, and timed-out requests display formal recovery guidance with retry controls.
5. **Recharts hydration & zero-data states:** All 4 charts render graceful formal empty states before analysis and avoid SSR/hydration warnings or NaN percentages when `total === 0` or a dimension is marked `"Not applicable"`.

## Frozen vs. Editable Manifest

- **FROZEN:** `app/api/**`, `app/workspace.ts`, `lib/contracts.ts`, `lib/imports.ts`, `lib/ai/**`, `lib/analysis/**`, `lib/outputs/**`, `lib/rules/**`, `lib/verifier/**`, `lib/workspace/**`, `supabase/**`, `scripts/**`, `tests/**`, `evaluation_independent/**`, `.env.example`, `.gitignore`, `AGENTS.md`, `BACKEND_REPAIR.md`, `README.md`, `docs/*.md`, `docs/*.pdf`, `notes.md`, `next.config.ts`, `tsconfig.json`, `eslint.config.mjs`.
- **EDITABLE:** `app/globals.css`, `app/layout.tsx`, `app/icon.svg`, `app/confirm/page.tsx`, `components/**/*.tsx`, `lib/ui/**/*.ts`, `package.json` & `package-lock.json` (UI dependencies only).

## Reference Video Analysis (`WhatsApp Video 2026-12-31 at 6.49.53 PM.mp4` — FleetX)

- Extracted: Obsidian void (`#050608`), crisp dark charcoal card framing with `1px` borders, subtle corner semantic tinting, bold white tabular KPI values, clean dark frosted tooltips on blue stroke/area charts, solid sapphire-blue primary CTAs (`#2563EB`), compact status badges, disciplined spacing, fast zero-jank panel switching.
- Overridden per brief: Removed all green/emerald (`AVAILABLE` / `Top Performer`); introduced deliberate sapphire/indigo color-covered zones across banners, active KPIs, chart fills, and explainability callouts; replaced left sidebar with Apple-style translucent sticky topbar + sliding segmented pill switcher + Dynamic Island status pill + mobile bottom frosted tab dock; elevated all English copy to formal institutional tone.

## Tasks

- [ ] **Task 1: Install UI, Chart, Motion & Font Packages**
  - Add `framer-motion`, `recharts`, `clsx`, `tailwind-merge`, `class-variance-authority`, `@fontsource-variable/inter`, `@fontsource-variable/jetbrains-mono` in `briefready-ui-redesign`.
  - Run `npm run check`? (Verify no peer/lint breaks.)

- [ ] **Task 2: Design Tokens, Typography & UI Primitives**
  - Update `app/globals.css`, `app/layout.tsx`, `app/icon.svg`.
  - Create `lib/ui/cn.ts`, `lib/ui/present.ts`.
  - Create `components/ui/{button,badge,card,segmented-control,confirm-dialog,brand-mark,copy-button,explainability}.tsx`.

- [ ] **Task 3: Client-Side Recharts Visualizations**
  - Create `components/charts/insights-charts.tsx` implementing:
    1. Readiness & Coverage Radial Gauge (`X / 7`)
    2. Classification Distribution Stacked Bar
    3. 7-Dimension Coverage Horizontal Matrix
    4. Verification & Guardrail Audit Chart

- [ ] **Task 4: Navigation Shell & Core Views**
  - Create `components/nav-bar.tsx` (desktop frosted topbar + sliding pill + Dynamic Island status + Reference Cases menu + Clear Draft; mobile bottom frosted dock).
  - Create `components/source-viewer.tsx` (input editor, import bar, presets, analysis mode, Confidentiality Advisory, line-numbered `S1`/`S2` viewer with bidirectional highlight + vague-word underline markers).
  - Create `components/insights-view.tsx` (bento charts, Verification Audit Log table/cards, search/filter, source analysis, decision log, live + baseline benchmarks, 4-stage methodology).
  - Create `components/brief-view.tsx` (color-covered header, inline-editable TBC brief, checklist, exclusions, Not Applicable toggles, edit-lock indicator, Plain/Markdown toggle, Copy & Download PDF).
  - Create `components/clarifications-view.tsx` (prioritized Blocker vs Scope Clarification deck, A/B/C *"Illustrative Options — Not Yet Agreed"* + *"Other"*, Reply Matching trigger, WhatsApp/Slack/Email/Plain segmented preview + Copy).

- [ ] **Task 5: Orchestrator & Existing Modal/Route Restyle**
  - Rewrite `components/workspace.tsx` wiring all existing state, API calls, `localStorage` persistence, undo stack, confirmation modals, and bidirectional evidence sync.
  - Restyle `components/{audit,reply,import,projects,account,compare,invitations,download,live-benchmark,illustration}.tsx` and `app/confirm/page.tsx` with obsidian/sapphire tokens and formal copy while leaving all logic intact.

- [ ] **Task 6: Typecheck, Lint, Build, Automated Tests & Browser QA**
  - Run `npx tsc --noEmit`, `npm run lint`, `npm run test`, and `npm run build`.
  - Serve built app and run comprehensive Playwright QA at `1440px` and `390px` verifying: zero console/page errors, zero horizontal overflow, zero green colors computed on UI elements, bidirectional highlight sync, presets, tabs, filter pills, confirmation modals, `"Not applicable"` toggle, copy morph, format toggle, charts updating dynamically, empty/loading/error states, and `localStorage` persistence + Clear Draft.
  - Inspect captured desktop and mobile screenshots directly with `read_file`.

- [ ] **Task 7: Strict Backend Freeze Verification**
  - Run `git diff 74802a55169d045ffe30d2d0357f593cbedd4faa --stat` and confirm **zero frozen backend files** appear in the diff.
