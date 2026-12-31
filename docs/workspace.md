# BriefReady workspace · final-round handoff

## What runs

The client component in `components/workspace.tsx` posts one message to `/api/analyze`. The server indexes evidence after Gemini returns validated candidates. The verifier compares exact source lines and character offsets and checks selected numeric and negation patterns. The review module builds seven-topic coverage, questions and a checklist. Recalculating a decision is local and uses no model quota. Blocked findings stay separate from confirmed work.

The client keeps one draft per browser profile. Quotes link back to the original request. Dismissing a finding removes it from the outputs. Restoring it brings back its original evidence. A manual decision is explicitly labelled and reversible. Copy supports plain text and Markdown for the brief, and chat or email for questions. The review is a draft requiring human approval.

## Evaluation evidence · 31 December 2026

| Criterion | Reproduction and observed evidence |
|---|---|
| Completeness · 25 | Use Bakery site, inspect the payment exclusion, edit fulfilment and copy both outputs. Chrome returned a live review and the exported checklist included site, menu and ordering. Payments were excluded. |
| Progress · 20 | The two-pane design, four statuses, source links, seven topics, manual resolution, three presets, local storage and copy formats implement the central proposal. Automated reply ingestion and an interactive benchmark viewer are deferred. |
| Reliability · 20 | Run `npm run check` and `npm run test:workspace`. The repeatable browser journey tests empty and over-limit input, a simulated 503 and retry, line highlighting, editing, dismissal, refresh, copy fallback, cancelled replacement, restoration and clearing. |
| Usability · 20 | Desktop and mobile-width Chrome checks ran at 1366 and 390 CSS pixels. Labels accompany colours, native dialogs support keyboard cancellation, the request remains available when reviewing quotes, and clipboard failure exposes selectable text. These are internal checks. No independent usability study or screen reader audit has been completed. |
| Documentation · 15 | The README includes setup, environment variables, commands and module ownership. See the separate extraction benchmark for model results. |

The live portfolio sample returned seven mentioned topics and preserved the deadline, budget and acceptance criterion. In a bakery run the model included “modern” in a confirmed product label despite also marking the word unclear. The verifier now strips selected ambiguous adjectives when separately flagged. The subsequent live export contained “Bakery website”. Model output varies by request. The browser regression suite uses deterministic fixtures, and the live copy test captured the payload without modifying the user's clipboard.

## Limits and next steps

1. Merge and retest both teammates’ backend implementations against the shared API contract. Expand coverage for multiple subprojects, ambiguous duplicate quotations, conflicting dates and quantities expressed in words. Current rules cannot prove semantic accuracy. Never assume that topic coverage means work is ready to price.
2. Add a reply preview that maps answers back to open questions and requires an explicit decision before changing the draft. Test ambiguous and contradictory replies.
3. Compare model versions with a reproducible benchmark view that displays quotes, false confirmations and missed tasks separately. Use synthetic examples and never expose saved drafts.

Before public judging, configure the server environment on the deployment, check quota and abuse controls, run a signed-out production check, and record independent feedback and any remaining gaps in the final PDF. Disclose the Next.js starter, Manrope font, Lucide icons, Gemini, Zod, browser testing tools and AI coding assistance. This file is engineering evidence, not a submitted product PDF.
