# BriefReady Light Sandal-to-Brown Redesign Plan

**Branch:** `sandal-redesign` in `d:\MEET AND HAACK\briefready-sandal-redesign` (baseline `5fc54b1ee6552ecafa2e800766f9b990588a996a`).
Original `d:\MEET AND HAACK\briefready` (`feature/ai-frontend`) and `d:\MEET AND HAACK\briefready-ui-redesign` (`ui-redesign`) remain untouched.

## Frozen vs. Editable Manifest

- **FROZEN / PRESERVE AS-IS:** `app/api/**`, `app/workspace.ts`, `lib/contracts.ts`, `lib/imports.ts`, `lib/ai/**`, `lib/analysis/**`, `lib/outputs/**`, `lib/rules/**`, `lib/verifier/**`, `lib/workspace/**`, `supabase/**`, `scripts/**`, `tests/**`, `evaluation_independent/**`, `.env*`, `next.config.ts`, `tsconfig.json`, `eslint.config.mjs`.
- **EDITABLE / REDESIGN:** `app/globals.css`, `app/layout.tsx`, `app/icon.svg`, `app/page.tsx`, `app/confirm/page.tsx`, `components/**`, `lib/ui/**`, `package.json`, `package-lock.json`.

## Strict Existing-Control Parity ("no new buttons or options")

- **Guest Mode** hides all project creation, project switcher, version history, comparison, and cloud share controls. Exposes strictly existing single-message capabilities: Import file / Record voice, Paste, 3 sample presets, Analysis mode select (`Gemini analysis`, `Gemini + second review`, `Local review · limited coverage`), Analyze / Cancel, Clear, Edit request, Clear highlight, quote clicks, Resolve / Edit / Confirm detail / Doesn't apply / Restore, Add requirement, Remove task, Undo, Brief Plain/Markdown switcher, Copy brief, Download PDF, Review client reply, Question channel switcher (WhatsApp / Slack / Email / Plain), Copy questions, How it works, New brief.
- **Signed-In Dashboard** exposes strictly real Supabase-backed capabilities (`briefready_versions` has `SELECT, INSERT` only; `briefready_reviews` has `SELECT, INSERT, UPDATE(revoked)`): Sign in / Create account / Sign out, Update profile, Save project / Save new version / Save as new project, Open project / Open version, Version History vertical timeline, 3-Tab Comparison Studio (`openVersion` + `compareScope` + client-side word diff), Share client link (`createLink`), Client reviews (`Refresh`, `Copy link`, `Revoke link`). No unbacked `Archive`, `Delete`, or in-place `Rename`/`Edit Label` controls.
- **Persistence labels** match real code: *"Saved in this browser"* (`localStorage` key `"briefready.draft.v1"`) vs. *"Saved to your account"* (Supabase `briefready_versions`).

## Color Tokens (Light Sandal-to-Brown — Zero Green, Zero Neon, Zero Pure Black)

- Canvas: `#F5EBE0` | Alternating: `#EDEDE9` | Elevated card/paper: `#EDE0D4` | Recessed: `#E3D5CA`
- Borders: `#D6CCC2`, active `#B08968` (45%)
- Warm accents: `#E6CCB2` (sandal), `#DDB892` (tan), `#D5BDAF` (dusty sandal), `#B08968` (camel)
- Dark brown anchors (sparingly): `#7F5539` (chestnut), `#9C6644` (cinnamon)
- Text: `#2C221B` (espresso), `#56483E` (secondary), `#6E6158` (muted/mono), `#F5EBE0` (on `#7F5539`/`#9C6644`)
- Nav glass: `rgba(245, 235, 224, 0.80)` with `backdrop-blur-xl` + `1px solid #D6CCC2`
