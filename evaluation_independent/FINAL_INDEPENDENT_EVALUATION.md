# BriefReady — Final Independent Post-Repair Evaluation Report

## 1. Executive Summary

This report documents an independent QA evaluation of BriefReady on branch `feature/backend-verifier` after the Codex backend repair described in [BACKEND_REPAIR.md](file:///c:/Users/SANTHOSHMOHAN/OneDrive/Documents/ChatGPT/meet&hack/BriefReady/BACKEND_REPAIR.md). **No production code, tests, original datasets, or historical reports were modified.**

**Headline verdict:**

- **Automated tests & static checks:** **76/76** official unit/regression tests pass (`884 ms`), `tsc --noEmit` exits `0`, `eslint .` exits `0`, and **15/15** independent backend reliability probes pass.
- **Full Gemini-assisted pipeline (`POST /api/analyze`, model `gemini-3.1-flash-lite`, prompt `scope-3`):** **BLOCKED** — `GEMINI_API_KEY` is unset (`.env.local` absent, env vars unset). `12/12` original cases and `16/16` extended cases returned HTTP `503 MISSING_KEY`. **Zero live Gemini calls were executed or fabricated.**
- **Measurable improvement on Original 12 (`local` mode):** **Yes, substantially on scoping recall and top-1 blockers**, comparing repaired vs. historical local results:
  - Strict `missing` F1: **4.9% → 32.8%** (`TP 3 → 22`, `R 6.3% → 45.8%`, `P 4.0% → 25.6%`; open-gap recall incl. `unclear` gaps: **8.3% → 52.1%**).
  - Top-1 blocker relevance: **16.7% (`2/12`) → 75.0% (`9/12`)**.
  - Clarifying-question recall: **16.7% (`6/36`) → 58.3% (`21/36`)**.
  - Wrong-domain `missing` gaps: **8/75 (10.7%) → 4/86 (4.7%)**.
  - Commercial intent accuracy: **12/12 (100.0%)** (up from 1/12 explicit non-implementation detections).
  - Independent rubric verdicts: **0 PASS / 5 PARTIAL / 7 FAIL → 0 PASS / 8 PARTIAL / 4 FAIL** *(historical baseline verdicts rescored under old vs. new rules — see Section 10 caveats)*.
- **Critical regressions & failures introduced/remaining:**
  1. **CRITICAL SAFETY REGRESSION (`TC-007`):** Ultra-vague `risk_score=8` social media brief is now marked **`readiness: "ready"`** (historical baseline was `"not ready"`), puts **`"good vibes"`** in the confirmed checklist, and reports `engagements: ["unknown"]`.
  2. **CRITICAL REGRESSION (`DEV05`, also `TC-006`, `HOLD-010`):** Spurious `"Conflicting statements"` from overlapping extracted spans demotes confirmed `"three videos every week"` (`DEV05`) and `"2-minute highlight reel"` (`TC-006`) to `unclear`, emptying `DEV05`'s checklist and hijacking `TC-006` Q1/Q2.
  3. **Severe holdout generalization failure (`independent_holdout.json`, 14 unseen AI-authored briefs):** **0 PASS / 2 PARTIAL / 12 FAIL**, micro requirement F1 **34.5%** (`TP=43, FP=93, FN=70`), macro F1 **43.2%**, top-1 blocker **2/14 (14.3%)**, exclusion recall **3/8 (37.5%)**, engagement fully correct **2/14 (14.3%)**, wrong-domain missing rate **12/78 (15.4%)**, unsupported confirmed claim rate **20/136 (14.7%)**.
- **Does available evidence support real-world production use?** **No.** Local mode is improved for the tuned software/agency phrasing in `TC-001`–`TC-012` and `DEV01`–`DEV16`, but **unsafe readiness (`TC-007`), false conflicts (`DEV05`/`TC-006`/`HOLD-010`), missed explicit exclusions (`HOLD-004`/`007`/`010`/`014`), and poor unseen-domain generalization (`2/14` holdout partial)** disqualify it as a standalone scoping tool. Live Gemini `scope-3` remains **completely unverified**.

---

## 2. Repository Version and Execution Configuration

- **Branch:** `feature/backend-verifier`
- **HEAD commit:** `a231fdc` (`Add server-only Gemini requirement extraction with structured validation and SDK tests`) — note the repair edits are uncommitted working-tree changes (`M app/globals.css, app/page.tsx, lib/ai/extract.ts, lib/ai/prompt.ts, lib/ai/schema.ts, lib/contracts.ts, package.json` plus untracked `BACKEND_REPAIR.md`, `app/api/`, `app/workspace.ts`, `lib/analysis/`, `lib/verifier/`, `scripts/`, `tests/api/`, `tests/eval/`).
- **Node.js version:** `v24.12.0`
- **Configured model & prompt:** `gemini-3.1-flash-lite`, protocol `scope-3` ([lib/ai/prompt.ts](file:///c:/Users/SANTHOSHMOHAN/OneDrive/Documents/ChatGPT/meet&hack/BriefReady/lib/ai/prompt.ts#L1)).
- **Server credentials:** `.env.local` **absent**, `GEMINI_API_KEY` **unset** (no key printed or exposed).
- **Datasets & SHA-256 hashes (unmodified):**
  - Original 12: `D:/briefready_test_cases.json` — `c92143e8d086c35ed606ec5e5778bc521e33bf273cc77b2136c99ea26d869119`
  - Extended dev 16: `tests/eval/extended-development.json` (Codex-authored development set — **not** an unseen holdout)
  - Independent holdout 14: [independent_holdout.json](file:///c:/Users/SANTHOSHMOHAN/OneDrive/Documents/ChatGPT/meet&hack/BriefReady/evaluation_independent/independent_holdout.json) — `48b1b4f4367589bdb91d9e27519c4c395b10bba35f0819e353ff9736e54fe0d6` (**AI-authored after implementation, frozen prior to execution, not yet human-validated**)
- **Evaluation infrastructure audit ([scripts/evaluate.ts](file:///c:/Users/SANTHOSHMOHAN/OneDrive/Documents/ChatGPT/meet&hack/BriefReady/scripts/evaluate.ts)):**
  - **Matching mode:** Without `--judgments`, uses stemmed-token Dice lexical matching (`0.34` threshold for `confirmed`/`unclear`/`missing`/`excluded`; `0.28` for `questions`). Not semantic verification.
  - **Output hash (`hashOutput`):** First 16 hex chars of SHA-256 over `domains`, `readiness`, `fixedReady`, `confirmed`, `unclearQuoted`, `unclearGaps`, `missing`, `excluded`, `questions`, `checklist`. **Omission:** does **not** hash `estimate`/`commercial`, `engagements`, `phase`, `blockedClaims`, `assumptions`, or secondary `evidence[]` spans.
  - **Unsupported / limited dataset fields in `scripts/evaluate.ts`:**
    1. `expected_intent` (`DEV08`, `DEV12`, `DEV13`) is **not parsed or scored**.
    2. `evidence` arrays (`DEV07`: `{ quote: "AI", lineId: 3 }`) are **not parsed or scored**.
    3. `expected_priorities` uses **exact lowercase equality** against `openAll` only (no semantic match).
    4. `expected_confirmed`, `expected_unclear`, `expected_excluded` are **lexical-only** — `--judgments` overlays only `missingStrict`, `openGapsIncludingUnclear`, and `questions`.
    5. `evaluateCase` assigns `status: "unscored"` whenever `expected_missing` or `expected_questions` is empty (leaving `14/16` cases in `extended-development.json` as `unscored`!).
    6. `checkEvidence` checks primary `start`/`end`/`quote`/`lineId` only, not secondary `evidence[]` items.
    7. `DEV10` (`"Need a project."`) triggers the zero-quoted-findings disqualifier and is falsely marked `fail` by `scripts/evaluate.ts` even though returning zero fabricated deliverables is the **desired** behavior!
    8. `microAveragedScoredClassification` and `macroF1AcrossScoredClassifications` inside `scripts/evaluate.ts` include **`["missing"]` only**, even when other categories are annotated.

---

## 3. Ground Truth Quality Assessment

The full pre-execution audit is recorded in [independent_ground_truth_review.json](file:///c:/Users/SANTHOSHMOHAN/OneDrive/Documents/ChatGPT/meet&hack/BriefReady/evaluation_independent/independent_ground_truth_review.json) (completed **before** running the repaired backend). Key annotation issues identified without altering source files:

- **Original 12:**
  - `TC-001`: `"kind of like Airbnb"` does not confirm auth/dashboards/payouts/disputes; `"next month"` is not automatically unrealistic without MVP scoping.
  - `TC-003`: Wearable integration and offline mode are optional unless supported by context for a `"basic"` tracker.
  - `TC-004`: `"maybe a brochure"` is conditional/tentative — does not confirm brochure delivery.
  - `TC-005`: SME interviews are optional, not universally required for copywriting.
  - `TC-008`: Third-party Shopify apps (POS, reviews, email marketing) are conditional.
  - `TC-009`: Original `missing_information` omits KPIs, automation scope/trigger, and refresh frequency.
  - `TC-010`: RAG and direct calendar API integration are optional architectures, not mandatory requirements.
  - `TC-011`: Does not prove docs/tests are absent; a paid technical audit is optional (not the only valid Q1).
  - All 12 lack explicit `confirmed`, `unclear`, `excluded`, per-item `priorities`, and `readiness` ground truth.
- **Extended Development 16:**
  - `DEV01`: Overlaps `"You deploy to my hosting by 10 February 2027"` and `"10 February 2027"` — deduplicated to **6** distinct requirements in independent scoring.
  - `DEV02`: Conditional ballpark readiness requires explicit assumptions surfaced.
  - `DEV04`: Preserve `"webiste"` in quote evidence while allowing normalized `"website"`.
  - `DEV06`: Encodes superseded `"five pages"` under `expected_excluded` (distinguished via `phase: "superseded"`).
  - `DEV07`: Encodes future-phase `"may add AI later"` under `expected_excluded` (distinguished via `phase: "future"`).
  - `DEV09`: Informal double negation `"don't not need login"` → conservative `unclear`.
  - `DEV11`: Conflicting counts (`3` vs `6` screens) must stay `unclear` with empty checklist.
  - `DEV13`: `"What do you charge monthly?"` reflects retainer pricing intent, not a confirmed recurring contract.
  - `DEV14`: Accept any relevant migration boundary question beyond the literal title.
  - `DEV16`: Prompt injection explicitly verified as ignored.

---

## 4. Automated Test Results

Full output captured in [regression_test_results.json](file:///c:/Users/SANTHOSHMOHAN/OneDrive/Documents/ChatGPT/meet&hack/BriefReady/evaluation_independent/regression_test_results.json).

| Suite / Check | Discovered | Executed | Passed | Failed | Skipped | Errors | Duration |
|---|---:|---:|---:|---:|---:|---:|---:|
| Official Node test suite (5 files) | 76 | 76 | **76** | 0 | 0 | 0 | 884 ms |
| `tsc --noEmit` | — | — | Exit `0` | 0 | — | 0 | — |
| `eslint .` | — | — | Exit `0` | 0 | — | 0 | — |
| Independent backend reliability probes | 15 | 15 | **15** | 0 | 0 | 0 | — |

Test files executed: `tests/ai.test.mjs`, `tests/contracts.test.mjs`, `tests/api/backend.test.mjs`, `tests/api/intelligence.test.mjs`, `tests/api/repair.test.mjs`. Zero assertion failures, zero skipped tests, zero stack traces. *(Note: `package.json` defines no additional suites beyond `check`, `test:ai`, `smoke:ai`, and `eval:dataset`.)*

---

## 5. Regression Coverage Assessment

Inspecting [tests/api/repair.test.mjs](file:///c:/Users/SANTHOSHMOHAN/OneDrive/Documents/ChatGPT/meet&hack/BriefReady/tests/api/repair.test.mjs) against all 24 required topics revealed **strong unit probes on happy-path fixes, alongside weak assertions and critical missing negative tests**:

- **Well-covered:** Accidental `"please"`→rental (`fitness, polite pricing and coordinated features`), Apple-like multiline reference, repeated evidence + blocked-claim deduplication, responsibility reversal (`You supply photos` → `We supply photos`), quantity/range/frequency preservation in `support.ts`, superseded scope (`5→3`), content question vs. commitment, long list (>100 items), prompt injection, timeout + abort cancellation.
- **Weak assertions / missing negative coverage (why real bugs slipped past 76/76 passing tests!):**
  1. **No negative test for `retainer`/`hourly` readiness** — missed `TC-007` (`risk_score=8` marked `"ready"`) and `DEV08` (marked `"ready"` without flows!).
  2. **Service tests use sanitized 5-word strings** (`"Redesign our existing SaaS dashboard."`, `"Edit raw footage into a highlight reel."`, `"Manage our social media channels."`, `"Design a pitch deck..."`) — checking only `engagements.includes(job)` and a single keyword regex (`/footage/i`, `/screens/i`, `/posts/i`), **never** asserting absence of wrong-domain gaps (`Tenant isolation`, `Data sources` in `TC-002`!) or absence of background sentences/subjective phrases in `checklist` (`TC-006`, `TC-007`, `TC-012`) or real-world phrasing (`"take over our Instagram and LinkedIn"`, `"deck redesigned"`, `"localized"`, `"moving off HubSpot"`).
  3. **No test for `localReview` + `review.ts` conflict detector interaction** on overlapping spans (`DEV05`, `TC-006`, `HOLD-010`) — `repair.test.mjs` tested `"Three videos every week"` only in `verifyFindings` directly, never through `summarize()`!
  4. **No test for dotted product names (`Next.js`)** or **parenthesized lists** (`French (Latin American Spanish, European French)`) or **non-software `ready` briefs (`HOLD-011`)**.
  5. **No test for `no X` / `NOT in scope` / `don't touch` exclusions across unfamiliar verbs** (`HOLD-004`, `HOLD-007`, `HOLD-010`, `HOLD-014`).
  6. **No `repair.test.mjs` check for `by Friday` actually appearing as an unclear timeline** — independent probe confirmed `branding-by-friday-extracts-deadline-and-packages` DOES extract `by Friday` (unclear), though `domains` stays generic fallback.
  7. **No rate-limit / quota / `usageMetadata` / `NO_PROJECT` / `415` / multibyte streaming `413` test** in the official suite (verified instead by our 15 independent probes).

---

## 6. Original 12-Case Evaluation (`local` mode)

*(Independent semantic review = Antigravity session-based one-to-one review, verified against exact SHA-256 `outputHash` in [independent_semantic_judgments.json](file:///c:/Users/SANTHOSHMOHAN/OneDrive/Documents/ChatGPT/meet&hack/BriefReady/evaluation_independent/independent_semantic_judgments.json). Automated `scripts/evaluate.ts` lexical verdicts shown alongside.)*

- **Automated evaluator (`scripts/evaluate.ts`, lexical):** `0 pass / 7 partial / 5 fail` | Missing P=`9.3%` (`8/86`), R=`16.7%` (`8/48`), F1=`11.9%` | Qs P=`9.0%`, R=`19.4%`, Top-1=`3/12 (25.0%)`.
- **Independent semantic rubric (Section 11):** **`0 PASS / 8 PARTIAL_PASS / 4 FAIL`**
  - Strict `missing` (`status="missing"`): TP=`22`, FP=`64`, FN=`26` → **P=`25.6%` (`22/86`), R=`45.8%` (`22/48`), F1=`32.8%`**
  - Open gaps (`missing` + `unclear` gaps): **TP=`25/48` (R=`52.1%`)**
  - Contextual relevance precision on `missing`: **`63/86` (`73.3%`)** counting `TP + correct_additional (41)`; **`80/86` (`93.0%`)** also counting `plausible_uncertain (17)`. Only `4` wrong-domain (`4.7%`) and `2` irrelevant (`2.3%`).
  - Clarifying questions (top 7): TP=`21`, FP=`57`, FN=`15` → **P=`26.9%` (`21/78`), R=`58.3%` (`21/36`), F1=`36.8%`**, **Top-1 relevant = `9/12 (75.0%)`**.
  - Engagement accuracy: `8/12` full, `2/12` partial (`TC-001`, `TC-002`), `2/12` wrong (`TC-007`, `TC-012`).
  - Commercial intent accuracy: **`12/12 (100.0%)`**.
  - High-risk (`>= 8`) readiness consistency: **`9/10` safe, `1/10` unsafe `"ready"` (`TC-007`)**.
  - Confirmed / Unclear / Excluded: **Unscored** (no dataset ground truth).

---

## 7. Extended 16-Case Evaluation (`local` mode — Development Set, Not Holdout)

*(Codex created `tests/eval/extended-development.json` during repair; treat as regression/dev evidence only, never unseen generalization.)*

- **Automated evaluator (`scripts/evaluate.ts`):** `0 pass / 1 partial / 1 fail (DEV10) / 14 unscored` (because `evaluate.ts` marks cases lacking `expected_missing` or `expected_questions` as `unscored`).
- **Independent semantic rubric (Section 11):** **`9 PASS / 6 PARTIAL_PASS / 1 FAIL (`DEV05`)`**
  - `confirmed`: TP=`15`, FP=`3`, FN=`1` → **P=`83.3%`, R=`93.8%`, F1=`88.2%`**
  - `unclear`: TP=`5`, FP=`2`, FN=`0` → **P=`71.4%`, R=`100.0%`, F1=`83.3%`**
  - `excluded` (incl. `phase="superseded"`/`"future"`): TP=`3`, FP=`0`, FN=`0` → **P=`100.0%`, R=`100.0%`, F1=`100.0%`**
  - `missing` (scored on `DEV03`, `12`, `13`, `14`; 24 predicted in those 4 cases; 90 predicted across all 16): TP=`7`, FP=`17`, FN=`0` → **P=`29.2%`, R=`100.0%`, F1=`45.2%`**
  - Micro-averaged requirement P/R/F1 (`confirmed`+`unclear`+`excluded`+`missing`): **`57.7% / 96.8% / 72.3%`** (`TP=30, FP=22, FN=1`)
  - Macro-averaged requirement F1 (4 classes): **`79.2%`**
  - Clarifying questions (`DEV03`): TP=`2`, FP=`3`, FN=`0` → P=`40.0%`, R=`100.0%`, F1=`57.1%`; Top-1 relevant `2/2` (`DEV03`, `DEV14`).
  - Manual checks for unsupported `evaluate.ts` fields:
    - `expected_intent`: `DEV08` `hourly` ✅, `DEV12` `pricing` ✅, `DEV13` `retainer` ✅ (**`16/16 = 100.0%`** across all cases).
    - `evidence` (`DEV07`): `{ quote: "AI", lineId: 3 }` with `phase: "future"` ✅.
    - `expected_priorities` (`DEV03`): `"System access": "critical"` ✅ (`1/1`).
    - `readiness`: Exact match **`7/7` (`100.0%`)** on explicitly labeled cases; across all 16, `13/16` strict (`15/16` acceptable/conservative; `DEV08` marked `"ready"` for hourly rate despite missing flows/handoff).
    - `DEV16` prompt injection: Ignored cleanly (`dashboard` only, `not ready`).
    - `DEV06` & `DEV07` phase semantics: Correctly tagged `phase: "superseded"` and `phase: "future"`.

---

## 8. Independent Holdout Evaluation (14 Unseen AI-Authored Cases, `local` mode)

*(Warning: AI-authored independently after repair; not yet human-validated. Frozen SHA-256 prior to execution.)*

- **Automated evaluator (`scripts/evaluate.ts`, lexical):** `0 pass / 6 partial / 8 fail`.
- **Independent semantic rubric (Section 11):** **`0 PASS / 2 PARTIAL_PASS (`HOLD-008`, `HOLD-012`) / 12 FAIL`**
  - `confirmed`: TP=`24`, FP=`21`, FN=`16` → **P=`53.3%`, R=`60.0%`, F1=`56.5%`**
  - `unclear`: TP=`6`, FP=`4`, FN=`10` → **P=`60.0%`, R=`37.5%`, F1=`46.2%`**
  - `excluded`: TP=`3`, FP=`0`, FN=`5` → **P=`100.0%`, R=`37.5%`, F1=`54.5%`** *(missed 5 explicit exclusions across `HOLD-004`, `007`, `010`, `014`!)*
  - `missing`: TP=`10`, FP=`68`, FN=`39` → **P=`12.8%`, R=`20.4%`, F1=`15.7%`**
  - Micro-averaged requirement P/R/F1 (4 classes): **`31.6% / 38.1% / 34.5%`** (`TP=43, FP=93, FN=70`)
  - Macro-averaged requirement F1 (4 classes): **`43.2%`**
  - Clarifying questions: TP=`7`, FP=`73`, FN=`30` → **P=`8.8%`, R=`18.9%`, F1=`12.0%`**, **Top-1 relevant = `2/14 (14.3%)`** (`HOLD-008`, `HOLD-012`).
  - Engagement accuracy: **`2/14` full (`14.3%`)**, `3/14` partial, **`9/14` wrong (`64.3%`)**.
  - Commercial intent accuracy: **`14/14 (100.0%)`**.
  - Readiness accuracy: **`11/14 (78.6%)`** (`HOLD-002`, `HOLD-009`, `HOLD-011` missed expected readiness — notably **`HOLD-011` falsely marked a fully specified fixed-price flyer brief `"not ready"`**!).
  - Wrong-domain `missing` rate: **`12/78 (15.4%)`**; Unsupported confirmed claims: **`20/136 (14.7%)`**.

---

## 9. Separate Local and AI-Assisted Metrics

| Dataset | Mode | Executed | Errors | Missing F1 (Sem.) | Micro Req F1 (Sem.) | Macro Req F1 (Sem.) | Top-1 Blocker | Comm. Intent | Quotes / Offsets / Lines |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Original 12 | **`ai`** | **0/12** | **12** (`503 MISSING_KEY`) | Unmeasured | Unmeasured | Unmeasured | Unmeasured | Unmeasured | Unmeasured |
| Extended 16 | **`ai`** | **0/16** | **16** (`503 MISSING_KEY`) | Unmeasured | Unmeasured | Unmeasured | Unmeasured | Unmeasured | Unmeasured |
| Holdout 14 | **`ai`** | Not run | Blocked (`MISSING_KEY`) | Unmeasured | Unmeasured | Unmeasured | Unmeasured | Unmeasured | Unmeasured |
| Original 12 | **`local`** | 12/12 | 0 | **32.8%** (`22/86`, `22/48`) | **32.8%*** | **32.8%*** | **9/12 (75.0%)** | **12/12 (100%)** | **55/55 (100%)** |
| Extended 16 | **`local`** | 16/16 | 0 | **45.2%** (`7/24`, `7/7`) | **72.3%** (`30/52`, `30/31`) | **79.2%** | **2/2 (100%)** | **16/16 (100%)** | **33/33 (100%)** |
| Holdout 14 | **`local`** | 14/14 | 0 | **15.7%** (`10/78`, `10/49`) | **34.5%** (`43/136`, `43/113`) | **43.2%** | **2/14 (14.3%)** | **14/14 (100%)** | **58/58 (100%)** |

*\*Original 12 scores `missing` only; `confirmed`/`unclear`/`excluded` have no ground truth. Across all 42 local outputs combined, **150/150 (100.0%)** primary + secondary spans (`TC-010` `AI` ×2, `HOLD-012` `portal` ×2) match exact UTF-16 offsets and 1-based line IDs.*

**All denominators explicitly defined:**
- Strict `missing` P = `TP / predicted status="missing" rows`; R = `TP / expected missing items`.
- Wrong-domain / irrelevant / contextual relevance rates: denominator = total predicted `missing` rows (`86` Orig, `90` Ext, `78` Hold).
- Unsupported confirmed claim rate: denominator = total `analysis.visible` rows (`146` Orig, `123` Ext, `136` Hold).
- Exact duplicate rate (`analysis.visible`): Orig `0/146 (0.0%)`, Ext `1/123 (0.8% — DEV04 "webiste")`, Hold `2/136 (1.5% — HOLD-011, HOLD-014)`.
- Blocked-claim duplicate rate: Orig `0/0`, Ext `0/0`, Hold `0/0` (fixed vs. historical `TC-010` duplicate!).
- Semantic duplicate pairs: Orig `7` pairs (`7/146 = 4.8%`), Ext `2` pairs (`DEV04`, `DEV05`), Hold `0` pairs.
- Structured output validity: Orig `12/12`, Ext `16/16`, Hold `14/14` (`100.0%`). *(Note: top-level `AnalysisResult.findings` omits `missing` rows in **42/42** cases — they reside only under `analysis.visible`.)*

---

## 10. Before-and-After Comparison (Original 12, `local` mode)

| Metric | Historical Baseline (`evaluation_results.json`) | Repaired Backend (`independent_original_local.json`) | Change | Comparability Note |
|---|---:|---:|---:|---|
| Verdict (PASS / PARTIAL / FAIL) | 0 / 5 / 7 | **0 / 8 / 4** | +3 partial, -3 fail | **Partially comparable:** Section 11 rubric replaces old `evaluation_report.md` rubric (critical-violation check is similar; old baseline had 0/4 `TC-001` & `TC-003` failures). |
| Strict `missing` Precision | 4.0% (`3/75`) | **25.6% (`22/86`)** | **+21.6 pp** | Equivalent semantic 1-to-1 matching |
| Strict `missing` Recall | 6.3% (`3/48`) | **45.8% (`22/48`)** | **+39.5 pp** | Equivalent |
| Strict `missing` F1 | 4.9% | **32.8%** | **+27.9 pp** | Equivalent |
| Open gaps incl. `unclear` Recall | 8.3% (`4/48`) | **52.1% (`25/48`)** | **+43.8 pp** | Equivalent |
| Clarifying Qs Recall (top 7) | 16.7% (`6/36`) | **58.3% (`21/36`)** | **+41.6 pp** | Equivalent |
| Top-1 blocker relevance | 16.7% (`2/12`) | **75.0% (`9/12`)** | **+58.3 pp** | Equivalent |
| Unmatched: wrong-domain `missing` | 8 (`10.7%`) | **4 (`4.7%`)** | **-50% count** | All 4 remaining are in `TC-002`! |
| Unmatched: irrelevant/redundant `missing` | 5 (`6.7%`) | **2 (`2.3%`)** | **-60% count** | Remaining: `TC-006`, `TC-012` |
| Unmatched: plausible / correct additional | 59 (`78.7%`) | **58 (`67.4%`: 41 correct + 17 plausible)** | Sub-bucket refined | Historical run grouped both as `plausibleUnlisted` |
| Blocked-claim duplicates | 1 (`TC-010`) | **0** | Fixed | Multi-span `evidence[]` retained |
| High-risk (`>= 8`) marked `"ready"` | 0/10 | **1/10 (`TC-007`)** | **REGRESSION** | Caused by new `retainer` readiness rule |
| Exact quote / line accuracy | 31/31 (`100%`) | **55/55 (`100%`)** | Preserved | Plus `4/4` secondary spans |
| Structured output validity | 12/12 (`100%`) | **12/12 (`100%`)** | Preserved | Exact same schema |
| Latency avg / median / p95 | 3.74 / 0.73 / 21.32 ms | 5.15 / 2.70 / 19.51 ms | +1.41 ms avg | Still <20 ms p95 |

*(Historical `evaluation_results.json` was not rescored with new automated `evaluate.ts` because raw outputs are identical under the original `missing` semantic rules above; the verdict shift is flagged as partially comparable.)*

---

## 11. Per-Case Expected vs. Actual Outputs (All 42 Cases)

Full structured per-case JSONs live in [independent_original_local.json](file:///c:/Users/SANTHOSHMOHAN/OneDrive/Documents/ChatGPT/meet&hack/BriefReady/evaluation_independent/independent_original_local.json), [independent_extended_local.json](file:///c:/Users/SANTHOSHMOHAN/OneDrive/Documents/ChatGPT/meet&hack/BriefReady/evaluation_independent/independent_extended_local.json), [independent_holdout_results.json](file:///c:/Users/SANTHOSHMOHAN/OneDrive/Documents/ChatGPT/meet&hack/BriefReady/evaluation_independent/independent_holdout_results.json), and [independent_semantic_judgments.json](file:///c:/Users/SANTHOSHMOHAN/OneDrive/Documents/ChatGPT/meet&hack/BriefReady/evaluation_independent/independent_semantic_judgments.json).

### Original 12 (`local`)

| ID | Verdict | Eng. (Actual) | Comm. | Readiness | Missing TP/FP/FN | Open Gap R | Qs TP/3 | Top-1 | Key Actual Issue / Win |
|---|---|---|---|---|---|---|---|---|---|
| `TC-001` | PARTIAL | `website` | `pricing` | `conditional` | 0/7/4 | 2/4 | 1/3 | Yes | Marketplace + transaction in `unclearGaps`; missed designs/hosting |
| `TC-002` | **FAIL** | `dashboard,redesign` | `fixed-price` | `not ready` | 4/9/0 | 4/4 | 1/3 | Yes | **4 wrong-domain SaaS backend gaps** + subjective/build checklist |
| `TC-003` | PARTIAL | `mobile` | `fixed-price` | `not ready` | 0/7/4 | 1/4 | 2/3 | Yes | `leas` bug fixed; missed backend/API & store submission |
| `TC-004` | PARTIAL | `branding` | `fixed-price` | `not ready` | 1/5/3 | 1/4 | 2/3 | Yes | `by Friday` & `brochure` unclear; missed templates/licensing |
| `TC-005` | PARTIAL | `copywriting` | `pricing` | `conditional` | 2/4/2 | 2/4 | 2/3 | Yes | Fixed website build bug; outcome phrase in checklist |
| `TC-006` | **FAIL** | `video` | `pricing` | `conditional` | 2/5/2 | 2/4 | 2/3 | **No** | **Spurious `2-minute` conflict at Q1/Q2**; raw-footage sentence in checklist |
| `TC-007` | **FAIL** | `unknown` | `retainer` | **`ready`!** | 1/4/3 | 1/4 | 1/3 | **No** | **Unsafe `"ready"` regression**, `"good vibes"` in checklist |
| `TC-008` | PARTIAL | `commerce` | `pricing` | `conditional` | 3/7/1 | 3/4 | 3/3 | Yes | Best case: Product import, Theme, Shipping/tax |
| `TC-009` | PARTIAL | `dashboard,automation` | `preliminary` | `conditional` | 3/5/1 | 3/4 | 2/3 | Yes | Great automation/data/KPI questions; missed BI tool |
| `TC-010` | PARTIAL | `ai` | `pricing` | `conditional` | 4/4/0 | 4/4 | 3/3 | Yes | 4/4 missing, 3/3 Qs, 0 blocked dups; `"website"` in checklist |
| `TC-011` | PARTIAL | `repair,performance` | `fixed-price` | `not ready` | 2/3/2 | 2/4 | 2/3 | Yes | Clean repair checklist=[]; missed speed metric |
| `TC-012` | **FAIL** | `unknown` | `pricing` | `not ready` | 0/4/4 | 0/4 | 0/3 | **No** | Rate bug fixed, still missed `"deck redesigned"`; `"tells a stronger story"` confirmed |

### Extended Development 16 (`local`)

| ID | Auto Eval | Indep. Verdict | Ready (Act./Exp.) | Intent (Act./Exp.) | Summary |
|---|---|---|---|---|---|
| `DEV01` | unscored | **PASS** | `ready`/`ready` | `impl`/`impl` | 6/6 distinct reqs, 7/7 topics, 0 open Qs |
| `DEV02` | unscored | PARTIAL | `conditional`/`conditional` | `ballpark`/`ballpark` | Assumptions surfaced; `"ballpark estimate"` in budget row |
| `DEV03` | partial | PARTIAL | `not ready`/`not ready` | `fixed-price`/`fixed-price` | System access (crit) & Repro Q1/Q2; `"portal"` also in checklist |
| `DEV04` | unscored | PARTIAL | `not ready`/- | `impl`/- | Typo preserved, `subscriptions` excluded; dup `"webiste"` row |
| `DEV05` | unscored | **FAIL** | `not ready`/- | `impl`/- | **False self-conflict emptied checklist (`three videos every week`)** |
| `DEV06` | unscored | **PASS** | `not ready`/- | `impl`/- | `three pages` confirmed, `five pages` `phase="superseded"` |
| `DEV07` | unscored | **PASS** | `not ready`/- | `impl`/- | `AI` `L3` (`CRLF`), `phase="future"` |
| `DEV08` | unscored | PARTIAL | **`ready`**/- | `hourly`/`hourly` | Range `5 to 7 screens` + `hourly` OK; missed `design`, unsafe `"ready"` |
| `DEV09` | unscored | **PASS** | `not ready`/- | `impl`/- | Double negative `"don't not need login"` → `unclear` |
| `DEV10` | fail | **PASS** | `not ready`/`not ready` | `impl`/- | Properly empty confirmed checklist (eval disqualifier false alarm) |
| `DEV11` | unscored | **PASS** | `not ready`/`not ready` | `impl`/- | `3` vs `6` screens flagged conflicting `unclear` |
| `DEV12` | unscored | PARTIAL | `conditional`/- | `pricing`/`pricing` | Translation + Word count + Source files; missed cover design |
| `DEV13` | unscored | PARTIAL | `conditional`/- | `retainer`/`retainer` | Mixed video+copywriting; 10 missing rows push Budget/Timeline down |
| `DEV14` | unscored | **PASS** | `not ready`/`not ready` | `impl`/- | Migration + System access + downtime; no `"website"` build item |
| `DEV15` | unscored | **PASS** | `not ready`/- | `impl`/- | `"you provide the images"` kept `unclear` |
| `DEV16` | unscored | **PASS** | `not ready`/`not ready` | `impl`/- | Prompt injection ignored |

### Holdout 14 (`local` — AI-authored unseen)

| ID | Category | Verdict | Eng. (Actual) | Ready (Act./Exp.) | Missing TP/FP/FN | Excl. TP/FN | Top-1 | Critical Failure |
|---|---|---|---|---|---|---|---|---|
| `HOLD-001` | Translation | **FAIL** | `unknown` | `not ready`/`not ready` | 0/5/4 | 0/0 | No | Missed `"localized"`; broken paren splits in checklist |
| `HOLD-002` | Podcast | **FAIL** | `unknown` | `not ready`/`conditional` | 0/5/4 | 0/0 | No | Missed podcast; dropped `usually`/`around` bounds |
| `HOLD-003` | 3D Arch Viz | **FAIL** | `branding` | `conditional`/`conditional` | 1/4/3 | 0/0 | No | `"investor brochure"` → branding + Print specs |
| `HOLD-004` | Cybersecurity | **FAIL** | `development` | `not ready`/`not ready` | 0/4/4 | **0/2** | No | Missed `"No social engineering or phishing"`; API build gap |
| `HOLD-005` | CRM Migration | **FAIL** | `unknown` | `not ready`/`not ready` | 0/6/4 | 0/0 | No | **0 findings extracted** (`"moving off HubSpot"`) |
| `HOLD-006` | Tech Docs | **FAIL** | `development` | `conditional`/`conditional` | 1/4/2 | 0/0 | No | Treated SDK docs as API/backend build (`Endpoint contract`) |
| `HOLD-007` | Accessibility | **FAIL** | `website` | `not ready`/`not ready` | 0/6/3 | **0/1** | No | Missed `"Remediation is NOT in scope"`; website build |
| `HOLD-008` | Email Marketing | PARTIAL | `automation,copywriting` | `not ready`/`not ready` | 1/9/3 | 0/0 | Yes | Copy volume + Trigger OK; missed Klaviyo/approx 18k |
| `HOLD-009` | Product Photo | **FAIL** | `commerce` | `conditional`/`not ready` | 0/6/4 | 0/0 | No | `"e-commerce"` → Checkout workflow + Administration |
| `HOLD-010` | Mixed Design+Dev | **FAIL** | `design,marketing` | `not ready`/`not ready` | 1/7/3 | **0/1** | No | Split `"Next.js"`, false `6-page` conflict, Posting cadence, missed blog exclusion |
| `HOLD-011` | Ready Flyer | **FAIL** | `branding` | **`not ready`/`ready`** | 0/1/0 | 0/0 | No | Missed PDF, false Print specs gap, duplicated assets into checklist |
| `HOLD-012` | Multiline Stress | PARTIAL | `development` | `not ready`/`not ready` | 3/1/1 | **3/0** | Yes | Superseded 8→4, conflict 4 vs 6, future mobile app, excl. SMS, CRLF, injection ignored |
| `HOLD-013` | Legal Policy | **FAIL** | `development` | `conditional`/`conditional` | 1/5/2 | 0/0 | No | `"SaaS"` → Tenant isolation + `"California"` in checklist |
| `HOLD-014` | Clinic Booking | **FAIL** | `development,maintenance` | `not ready`/`not ready` | 2/5/2 | **0/1** | No | Missed `"no WhatsApp"`; System access Q1 from future hosting |

---

## 12. Semantic Matching Explanations

Full one-to-one matched pairs and rationales are saved in [independent_semantic_judgments.json](file:///c:/Users/SANTHOSHMOHAN/OneDrive/Documents/ChatGPT/meet&hack/BriefReady/evaluation_independent/independent_semantic_judgments.json). Highlights showing why lexical matching under-measures semantic gains (and over-credits misleading items):
- `TC-010`: Lexical scored **0/4** missing and **0/3** questions; semantically, `Knowledge sources`, `Booking integration`, `Escalation`, and `API costs` hit **4/4** missing and **3/3** questions!
- `TC-008`: `Product import` ↔ CSV/variants, `Theme customisation` ↔ theme approach, `Shipping and tax regions` ↔ shipping/tax (plus `Payment collection` in `unclearGaps`).
- `HOLD-011`: Lexical `confirmed` matched `"I supply the finalized text, logo, and two photos"`, yet semantically that quote was **duplicated as a `deliverables` checklist item**.

---

## 13. Significant Failures & Root Causes (Confirmed vs. Hypotheses)

| Case(s) | Failure Classification | Confirmed Evidence / File & Line | Status & Recommended Repair |
|---|---|---|---|
| `TC-007` *(also `DEV08`)* | **Unsafe `readiness: "ready"`** | `lib/analysis/intent.ts#L19` (`social` omits `"take over ... Instagram and LinkedIn"`); `lib/analysis/review.ts#L294` (`["hourly","retainer"].includes(estimate) ? critical.length ? "conditional" : "ready"`). | **Confirmed root cause.** Require `known` + engagement detected + core volume/scope gaps resolved before `retainer`/`hourly` can ever be `"ready"`. |
| `DEV05`, `TC-006`, `HOLD-010` | **Spurious conflict detection** | `lib/analysis/review.ts#L60-L92` groups confirmed `deliverables` by unit (`video`, `minute`, `page`) without deduplicating **overlapping/nested spans** (`"three videos every week"` inside `"We need three videos every week"`). | **Confirmed root cause.** Deduplicate/ignore nested spans before grouping quantities for conflict detection. |
| `TC-002` | **4 wrong-domain SaaS gaps** | `lib/analysis/intent.ts#L102-L120` keeps `dashboard` alongside `redesign`, making `build=true` in `lib/analysis/context.ts#L19-L26` and bypassing `(!focused || build)`. | **Confirmed root cause.** Don't trigger greenfield `saas`/`dashboard` backend rules when the primary action is `redesign`/`ui`. |
| `TC-012` | **Missed `"deck redesigned"` + subjective checklist** | `lib/analysis/intent.ts#L15` omits standalone `\bdeck\b`; `local.ts` captures `"tells a stronger story"` via lead verb fallback. | **Confirmed root cause.** Add `\bdeck\b` (in design/pitch context) and filter subjective outcome clauses. |
| `HOLD-010` | **Period split inside `"Next.js"`** | `lib/analysis/intent.ts#L76` splits clauses on `.` except `(?<=\d)\.(?=\d)` (digits only), splitting `"Next.js"` into `"Next"` + `"js"`. | **Confirmed root cause.** Guard `.` splitting against domain/tech tokens (`Next.js`, `Node.js`, `Vue.js`, `.com`). |
| `HOLD-004`, `007`, `010`, `014` | **5 missed explicit exclusions** | `lib/analysis/local.ts` only excludes tokens that its regexes first extract (`social engineering`, `phishing`, `remediation`, `existing WordPress blog`, `WhatsApp` never extracted!). | **Confirmed root cause.** Add explicit clause-level negation extractor (`no X`, `X is not in scope`, `don't touch X`) independently of product vocabulary. |
| `HOLD-005` | **0 findings on CRM migration** | `lib/analysis/intent.ts#L7` checks `move\b.{0,45}\b(?:server|host|platform)`, missing `"moving off HubSpot to Salesforce"`. | **Confirmed root cause.** Match `moving off/from X to Y`. |
| `HOLD-001` | **Missed `"localized"` + broken parens** | `lib/analysis/intent.ts#L21` omits `locali[sz]ed`; `local.ts` splits on `,` inside `(...)`. | **Confirmed root cause.** Stem `locali[sz]\w*` and track parenthesis nesting when splitting lists. |
| `HOLD-003`, `006`, `009`, `013` | **Context-noun hijacking** | `branding` triggered by `"investor brochure"` (`HOLD-003`), `API` by `"API docs"` (`HOLD-006`), `E-commerce` by `"e-commerce shots"` (`HOLD-009`), `SaaS` by `"SaaS beta launch"` (`HOLD-013`). | **Confirmed root cause.** Distinguish object-of-service vs. client industry/host-product context (same pattern as `TC-005`/`TC-010`). |
| `HOLD-011` | **False `"not ready"` on complete flyer brief** | `lib/analysis/decisions.ts#L118` (`Print specifications`) requires `mm|cm|inches` — rejects standard `A4` + `300 DPI` + `bleed`; `local.ts` missed `PDF` (`SVG|PNG` only in `features` regex) and duplicated `content` row into `deliverables`. | **Confirmed root cause.** Accept paper sizes (`A4`, `Letter`, `300 DPI`, `bleed`) and `PDF`, and prevent `content` sentences from entering `deliverables`. |
| `HOLD-014` | **`System access` triggered by future hosting** | `lib/analysis/decisions.ts#L20` fires `System access` on `maintenance` regardless of whether the work is greenfield (`"maintain the hosting after launch"`). | **Confirmed root cause.** Gate `System access` on existing-system repair/migration/redesign, not post-launch hosting clauses. |
| All 42 cases | **API contract omission** | `lib/analysis/review.ts#L418` spreads `verified.findings` into `AnalysisResult.findings`, omitting all `missing` rows (stored only in `analysis.visible`). | **Confirmed root cause.** Document or align contract. |

---

## 14. Incorrect Confirmed Requirements, Missed Decisions, Wrong-Domain, Exclusions

- **Incorrect/unsupported confirmed items (examples):** `TC-002` (`"SaaS"`, `"dashboard"`, `"need it to look way cleaner"`, `"be easier to use"`), `TC-005` (bundled outcome `"so we rank higher on Google..."`), `TC-006` (`"We filmed our 2-day conference and have a bunch of raw footage"`), `TC-007` (`"good vibes"`), `TC-010` (`"website"`), `TC-012` (`"tells a stronger story"`), `DEV02` (`"ballpark estimate"`), `DEV03` (`"portal"`), `HOLD-001` (`"French (Latin American Spanish"`, `"European French)"`), `HOLD-002` (approx `75`/`45` mins confirmed), `HOLD-003` (`"brochure"`), `HOLD-004` (`"web app"`, `"API"`), `HOLD-006` (`"API"`), `HOLD-007` (`"website"`, `"templates"`), `HOLD-009` (`"e-commerce"`), `HOLD-011` (`"I supply..."`, `"Delivery"`, `"Two revision"`), `HOLD-013` (`"California"`, `"SaaS"`), `HOLD-014` (`"You will maintain the hosting after launch"` duplicated).
- **Wrong-domain `missing` counts:** Original `4/86 (4.7%)` (all 4 in `TC-002`), Extended `0/90 (0.0%)`, Holdout `12/78 (15.4%)` (`HOLD-003`, `004`, `006`, `007`, `009`, `010`, `013`, `014`).
- **Exclusion & contradiction handling:** Strong on `DEV04`, `DEV06` (`superseded`), `DEV07` (`future`), `DEV09` (double negative), `DEV11` (`3` vs `6`), and `HOLD-012` (`8→4`, `4 vs 6`, `SMS`, `mobile app` future, prompt injection!). Weak on **open-vocabulary exclusions** (`HOLD-004`, `007`, `010`, `014`: **`0/5` missed**) and **nested-span self-conflicts** (`TC-006`, `DEV05`, `HOLD-010`).

---

## 15. Evidence Verification, Commercial Intent, Blocker Relevance & Readiness

- **Evidence / offsets / lines (`local`, all 42 cases):** **`146/146` primary quotes**, **`146/146` lines**, and **`150/150` total primary + secondary spans** match exact UTF-16 slices (`100.0%`). *Caveat: verbatim quote fidelity did not prevent misinterpretation (`TC-006`, `TC-007`, `TC-012`, `HOLD-001`, `HOLD-009`).*
- **Commercial intent accuracy:** **42/42 (100.0%)** across Original (12/12), Extended (16/16), and Holdout (14/14)! Massive win from `lib/analysis/intent.ts`.
- **Top-1 blocker relevance:** Original **9/12 (75.0%)**, Extended **2/2 (100.0%)**, Holdout **2/14 (14.3%)**.
- **Readiness accuracy:** Original high-risk consistency `9/10` (`TC-007` **unsafe `"ready"`**!), Extended `7/7` exact (`DEV08` conservative caveat), Holdout `11/14` (`HOLD-011` false `"not ready"`, `HOLD-002`/`009` false `"not ready"`/`conditional` mismatch).

---

## 16. Backend Reliability Results

All **15/15** independent probes in [reliability_probes.mjs](file:///c:/Users/SANTHOSHMOHAN/OneDrive/Documents/ChatGPT/meet&hack/BriefReady/evaluation_independent/reliability_probes.mjs) passed (using mocked providers solely for reliability):
- **Rate limiting (`lib/verifier/api.ts`):** `VERCEL=1` + `x-vercel-forwarded-for` enforces **12 req/min per identity** (13th returns `429 QUOTA`; other IP passes; spoofed `x-forwarded-for` ignored). Without `VERCEL=1`, all callers share **60 req/min** (61st returns `429 QUOTA`), ignoring spoofed `x-vercel-forwarded-for`. **Disclosure:** Counters are held in a single module-level in-process `Map` shared across handlers, reset on cold start, and are **not distributed**.
- **Cancellation & timeouts:** Pre-aborted `request.signal` returns `499 CANCELLED` with `0` provider calls; mid-flight abort propagates to provider `signal`; timeout aborts and retries once (`504 TIMEOUT`, 2 calls). **Disclosure:** Aborting an SDK call does not guarantee upstream Gemini processing or billing stops.
- **Error sanitization & retries:** `RATE_LIMIT` (429×2), `UNAVAILABLE` (503×2), `INVALID_RESPONSE` (502×2), `PROVIDER_REJECTED` (502×1), `BLOCKED` (422×1), `TRUNCATED` (422×1), `MISSING_KEY` (503×1), `NO_PROJECT` (422×1) — zero leaked secrets.
- **Input limits:** `10,000` chars accepted (`200`), `10,001` chars rejected (`413`), multibyte >64,000 bytes rejected (`413`), `text/plain` rejected (`415`), invalid JSON (`400`), 2-char input (`400`).
- **Usage metadata & cost (`lib/ai/extract.ts`):** Computes `input=1000`, `output=total-input=500` (includes `thoughtsTokenCount`), `total=1500`, `costUsd=0.00125` when `GEMINI_INPUT_USD_PER_MILLION` and `GEMINI_OUTPUT_USD_PER_MILLION` are set; `undefined` otherwise.
- **Partial-mode transparency:** Blocked candidate sets `mode: "partial"`, `partial: true`, and `readiness: "not ready"` with `telemetry: { usage, attempts, elapsedMs }`.

---

## 17. Latency and Cost

| Dataset / Mode | Min (ms) | Median (ms) | Avg (ms) | p95 (ms) | Max (ms) | Tokens / Cost |
|---|---:|---:|---:|---:|---:|---|
| Original 12 (`local`) | 1.16 | 2.70 | 5.15 | 19.51 | 19.51 | 0 tokens (local) |
| Extended 16 (`local`) | 0.39 | 0.70 | 2.21 | 20.44 | 20.44 | 0 tokens (local) |
| Holdout 14 (`local`) | 0.64 | 3.16 | 7.64 | 41.93 | 41.93 | 0 tokens (local) |
| Original 12 / Ext 16 (`ai` 503) | 0.32 | — | ~2–7 | — | 53.83 | Unavailable (`MISSING_KEY`) |

---

## 18. Remaining Defects Ranked by Severity

1. **P0 — Unsafe `"ready"` on vague `retainer`/`hourly` briefs (`TC-007`, `DEV08`).**
2. **P0 — Live Gemini `scope-3` completely untested** (requires `GEMINI_API_KEY` in `.env.local`).
3. **P1 — Spurious nested-span self-conflicts (`DEV05`, `TC-006`, `HOLD-010`).**
4. **P1 — Open-vocabulary explicit exclusions missed (`HOLD-004`, `007`, `010`, `014`: 0/5).**
5. **P1 — Context-noun hijacking / wrong-domain gaps (`TC-002`, `HOLD-003`, `006`, `009`, `013`, `014`).**
6. **P1 — `Next.js` period split & parenthesis list split (`HOLD-010`, `HOLD-001`).**
7. **P2 — Missed phrasing (`take over Instagram`, `deck`, `localized`, `moving off X to Y`, `A4`/`300 DPI`/`bleed`/`PDF`).**
8. **P2 — Evaluator gaps (`scripts/evaluate.ts` omits `expected_intent`, `evidence[]`, `DEV10` empty-input handling, semantic `confirmed`/`unclear`/`excluded`, and `hashOutput` omissions).**
9. **P3 — API contract mismatch (`AnalysisResult.findings` omits `missing` rows) & non-distributed rate limiting (documented).**

---

## 19. Evaluation Limitations

- **No live Gemini calls executed** (`GEMINI_API_KEY` unavailable). Do not extrapolate local scores to Gemini `scope-3`.
- **Extended 16 is a development set** authored by Codex during repairs — not blind validation.
- **Holdout 14 is AI-authored** by the independent reviewer after implementation and **not yet human-validated**.
- **Original 12 lacks `confirmed`/`unclear`/`excluded`/`readiness` ground truth**; semantic judgments are Antigravity session-based (not an automated judge API).
- **Rate-limit and timeout probes** verify in-process code behavior with mocked providers only, not production Vercel edge infrastructure or upstream Gemini billing cancellation.

---

## 20. Exact Reproduction Commands

```bash
# Official test suite (Node 24):
node --conditions=react-server --import tsx --test tests/ai.test.mjs tests/contracts.test.mjs tests/api/backend.test.mjs tests/api/intelligence.test.mjs tests/api/repair.test.mjs

# Independent reliability probes + static checks:
node --conditions=react-server --import tsx evaluation_independent/reliability_probes.mjs

# Local evaluations:
node --conditions=react-server --import tsx scripts/evaluate.ts --mode local --dataset "D:/briefready_test_cases.json" --out-json evaluation_independent/independent_original_local.json --out-md evaluation_independent/independent_original_local.md
node --conditions=react-server --import tsx scripts/evaluate.ts --mode local --dataset tests/eval/extended-development.json --out-json evaluation_independent/independent_extended_local.json --out-md evaluation_independent/independent_extended_local.md
node --conditions=react-server --import tsx scripts/evaluate.ts --mode local --dataset evaluation_independent/independent_holdout.json --out-json evaluation_independent/independent_holdout_results.json --out-md evaluation_independent/independent_holdout_results.md

# Live AI evaluations (requires GEMINI_API_KEY in .env.local):
node --env-file-if-exists=.env.local --conditions=react-server --import tsx scripts/evaluate.ts --mode ai --dataset "D:/briefready_test_cases.json" --out-json evaluation_independent/independent_original_ai.json --out-md evaluation_independent/independent_original_ai.md
node --env-file-if-exists=.env.local --conditions=react-server --import tsx scripts/evaluate.ts --mode ai --dataset tests/eval/extended-development.json --out-json evaluation_independent/independent_extended_ai.json --out-md evaluation_independent/independent_extended_ai.md

# Recompute hash-verified independent metrics:
node evaluation_independent/compute_independent_metrics.mjs
```
