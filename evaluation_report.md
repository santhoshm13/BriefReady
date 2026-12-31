# BriefReady Automated Evaluation Report

## 1. Executive Summary

This report evaluates the current BriefReady implementation against the 12-case **BriefReady Vague Client Messages Test Dataset** (`v1.0`, found at `D:/briefready_test_cases.json`).

**Bottom line:**

1. **Primary AI pipeline (`POST /api/analyze` using Gemini `gemini-3.1-flash-lite` + prompt `context-2`) — BLOCKED (12/12 execution errors).** No `GEMINI_API_KEY` is configured in `.env.local` or the environment, so the live route correctly returned HTTP `503` (`MISSING_KEY`) for all 12 test cases. End-to-end AI accuracy, latency, token consumption, and cost **could not be measured** and are **not simulated or fabricated**.
2. **Default / Fallback Local Review pipeline (`localReview` → `analyzeReview`) — EXECUTED (12/12 completed, 0 execution errors).** Using the actual production deterministic code (zero mocks), **0 passed, 5 partially passed (`TC-001`, `TC-004`, `TC-008`, `TC-009`, `TC-010`), and 7 failed (`TC-002`, `TC-003`, `TC-005`, `TC-006`, `TC-007`, `TC-011`, `TC-012`)**.
   - **Evidence integrity & structure are strong:** `31/31` (**100.0%**) exact quote matches, `31/31` (**100.0%**) exact source-line matches, `12/12` (**100.0%**) valid structured responses, `0/109` (**0.0%**) exact row duplicates in `analysis.visible`, and `0/10` high/critical-risk inquiries (`risk_score >= 8`) falsely marked `"ready"`.
   - **Semantic scoping quality is NOT reliable enough for production use in Local mode:** Strict `missing` precision is **4.0%** (`3/75`), recall is **6.3%** (`3/48`), and F1 is **4.9%** (automated lexical baseline: **0.0%**). Including `unclear` domain gaps raises recall only to **8.3%** (`4/48`). Clarifying-question top-1 relevance is **16.7%** (`2/12`: `TC-009`, `TC-010`).
   - **Five concrete regex/rule bugs** cause wrong-domain inferences and corrupted checklists—most notably `"please"` triggering `"Rental / booking"` in `TC-003`, `"Should be pretty straightforward—please send a fixed quote"` landing in the build checklist in `TC-003`, `"you send over your rate"` being classified as confirmed `content` ownership in `TC-012`, and `"Apple-like refresh"` being parsed as `"like refresh"` in `TC-002`.

**Current verdict:** Local fallback mode is **not reliable enough** as a standalone scoping assistant for general freelance inquiries across diverse disciplines. The live Gemini pipeline remains **unverified** until `GEMINI_API_KEY` is provisioned and `npm run eval:dataset` is re-run.

---

## 2. Evaluation Methodology

### 2.1 Dataset Location Discrepancy

- The prompt referenced `brief_readytestcases.json`. No file with that exact filename exists in the workspace or searched user directories.
- The matching dataset was located at `D:/briefready_test_cases.json` (17,168 bytes; SHA-256 `c92143e8d086c35ed606ec5e5778bc521e33bf273cc77b2136c99ea26d869119`), byte-for-byte identical to `D:/Projects/meetandhack/briefready_test_cases.json`.
- Neither copy was modified. The evaluator accepts `--dataset <path>` and checks `brief_readytestcases.json`, `briefready_test_cases.json`, and `D:/briefready_test_cases.json` in order.

### 2.2 Production Pipelines Tested

No separate or mocked analysis engine was created. Expected outputs were **never** passed to either pipeline.

| Mode | Actual Production Entry Point | Components Executed | Status in This Run |
|---|---|---|---|
| `ai` | `POST` in [app/api/analyze/route.ts](file:///c:/Users/SANTHOSHMOHAN/OneDrive/Documents/ChatGPT/meet&hack/BriefReady/app/api/analyze/route.ts) | `extractRequirements` ([lib/ai/extract.ts](file:///c:/Users/SANTHOSHMOHAN/OneDrive/Documents/ChatGPT/meet&hack/BriefReady/lib/ai/extract.ts), model `gemini-3.1-flash-lite`, prompt `context-2`) → `reconcile` ([lib/analysis/local.ts](file:///c:/Users/SANTHOSHMOHAN/OneDrive/Documents/ChatGPT/meet&hack/BriefReady/lib/analysis/local.ts) + [lib/verifier/index.ts](file:///c:/Users/SANTHOSHMOHAN/OneDrive/Documents/ChatGPT/meet&hack/BriefReady/lib/verifier/index.ts)) → `analyzeReview` ([lib/analysis/review.ts](file:///c:/Users/SANTHOSHMOHAN/OneDrive/Documents/ChatGPT/meet&hack/BriefReady/lib/analysis/review.ts)) | **12/12 `execution_error` (`MISSING_KEY`, HTTP 503)** |
| `local` | `localReview` + `analyzeReview` (default UI mode in [app/page.tsx](file:///c:/Users/SANTHOSHMOHAN/OneDrive/Documents/ChatGPT/meet&hack/BriefReady/app/page.tsx) and HTTP ≥ 429 fallback) | Local phrase/typo extraction → `verifyFindings` → `context` ([lib/analysis/context.ts](file:///c:/Users/SANTHOSHMOHAN/OneDrive/Documents/ChatGPT/meet&hack/BriefReady/lib/analysis/context.ts)) → `summarize` / `analyzeReview` | **12/12 executed cleanly** |

### 2.3 Automated Checks vs. Semantic Adjudication

Both layers are kept strictly separated in [scripts/evaluate.ts](file:///c:/Users/SANTHOSHMOHAN/OneDrive/Documents/ChatGPT/meet&hack/BriefReady/scripts/evaluate.ts) and [evaluation_results.json](file:///c:/Users/SANTHOSHMOHAN/OneDrive/Documents/ChatGPT/meet&hack/BriefReady/evaluation_results.json):

- **Automated checks (deterministic, reproducible):** Zod schema validation of `AnalysisResult` + `analysis`, exact quote slice verification (`text.slice(start, end) === quote`), exact 1-based line-ID verification, exact duplicate detection (`status + normalized claim`), high-risk readiness consistency check, latency percentiles, and a one-to-one stemmed-token Dice lexical matcher (threshold `0.34` for missing items, `0.28` for questions).
- **Semantic adjudication (manual, hash-verified):** Stored in [scripts/eval-semantic-judgments.json](file:///c:/Users/SANTHOSHMOHAN/OneDrive/Documents/ChatGPT/meet&hack/BriefReady/scripts/eval-semantic-judgments.json) and keyed by `engine:id` + SHA-256 `outputHash` (so any output change automatically invalidates stale judgments). Every match is strictly one-to-one and requires the actual item to capture the **core substantive decision** of the expected item—generic boilerplate like `"What should be delivered at launch?"` is never credited for specific missing facts like `"Exact number of packaging SKUs and box/bottle dielines"`.

### 2.4 Generalization Status

None of `TC-001`–`TC-012` appear in `tests/fixtures/cases.json`, `tests/eval/cases.mjs`, or `tests/eval/holdout.mjs`. They represent **unseen generalization tests** spanning 12 freelance disciplines (unlike `tests/eval/cases.mjs`, which focuses heavily on software/web templates with tuned keywords such as `"renting out"`, `"payments"`, and `"ballpark"`).

---

## 3. Dataset Overview

- **Name:** BriefReady Vague Client Messages Test Dataset (`v1.0`)
- **Total cases:** 12 (`TC-001` through `TC-012`), all single-line messages across 6 channels (`Email`, `Slack`, `Upwork`, `WhatsApp`, `LinkedIn DM`, `Instagram DM`) and 12 distinct disciplines.
- **Vagueness & risk distribution:** 4 `critical` (`risk_score` 9–10), 6 `high` (`risk_score` 7–9), 2 `medium-high` (`risk_score` 7). *(Note: `TC-005` is labeled `"high"` with `risk_score: 7`; `TC-009` is labeled `"high"` with `risk_score: 9`.)*
- **Ground-truth items present:**
  - `quoting_risks`: 36 items (3/case) — used as diagnostic context.
  - `missing_information`: 48 items (4/case) — scored primary ground truth.
  - `recommended_clarifying_questions`: 36 items (3/case) — scored blocker/clarifying question ground truth.
- **Dataset limitations & unscored fields (no ground truth invented):**
  - `expected_confirmed_requirements`: **absent → unscored**.
  - `expected_unclear_requirements`: **absent → unscored**.
  - `expected_out_of_scope_requirements` / `excluded`: **absent → unscored**.
  - `expected_priorities` (per requirement): **absent → unscored**.
  - `expected_quote_readiness`: **absent → unscored** (risk-consistency check reported separately as a diagnostic).
  - Negation / explicit exclusion cases: **none present** in `TC-001`–`TC-012` → **untested** by this dataset (`"Nothing too crazy"` in `TC-001` is vague minimization, not a feature exclusion).
  - Dataset ground-truth note: `missing_information` lists the **4 highest-impact discipline-specific gaps**, not an exhaustive list of every missing general scoping topic (e.g., timeline or budget). Therefore, unmatched predicted `missing` items are broken down into `plausible_unlisted` vs. `irrelevant_or_redundant` vs. `wrong_domain` so dataset incompleteness is not misrepresented as pure model failure.

---

## 4. Pass/Fail Criteria (Defined Prior to Evaluation)

| Verdict | Criteria |
|---|---|
| **`execution_error`** | Runtime error, timeout, non-2xx HTTP status (including `503 MISSING_KEY`), or invalid JSON. |
| **`fail`** | Any **serious disqualifier**: invalid `AnalysisResult` schema; any mismatched quote offset or wrong `lineId`; zero quoted requirements on a valid project inquiry; high/critical-risk vague inquiry (`vagueness_level` ∈ `{critical, high}` and `risk_score >= 8`) marked `"ready"` or `fixedReady=true`; any hallucinated/unsupported requirement or scope/exclusion error (semantic review); OR zero gap matches AND zero question matches. |
| **`pass`** | No serious disqualifiers AND strict `missing` recall ≥ **75%** (≥ 3/4) AND strict `missing` F1 ≥ **70%** AND clarifying-question recall ≥ **67%** (≥ 2/3) AND top-1 blocker question semantically relevant. |
| **`partial_pass`** | No serious disqualifiers AND ≥ 1 `missing`/`unclear` gap OR ≥ 1 clarifying question matched, while missing one or more `pass` thresholds. |

---

## 5. Overall Results

### 5.1 Engine Execution Breakdown

| Metric | AI Pipeline (`POST /api/analyze`) | Local Pipeline (`localReview` + `analyzeReview`) |
|---|---:|---:|
| Total test cases | 12 | 12 |
| Executed (completed) | **0** | **12** |
| Passed | 0 | **0** |
| Partially passed | 0 | **5** |
| Failed | 0 | **7** |
| Execution errors | **12** (`503 MISSING_KEY`) | **0** |
| Structured output validity | N/A (`0/0`) | **12/12 (100.0%)** |
| Exact quote accuracy | N/A (`0/0`) | **31/31 (100.0%)** |
| Source-line accuracy | N/A (`0/0`) | **31/31 (100.0%)** |
| Exact duplicate rate (`analysis.visible`) | N/A (`0/0`) | **0/109 (0.0%)** |
| Semantic duplicate pairs (incl. `blockedClaims`) | N/A (`0/0`) | **1** (`TC-010` duplicate blocked `"AI"`) |
| Irrelevant / wrong-domain `missing` rate | N/A (`0/0`) | **13/75 (17.3%)** (5 irrelevant/redundant + 8 wrong-domain) |
| Unsupported / misclassified requirement rate | N/A (`0/0`) | **5/109 (4.6%)** *(all verbatim quotes, semantically wrong)* |
| Explicit scope / checklist errors | N/A (`0/0`) | **5 cases** (`TC-002`, `TC-003`, `TC-005`, `TC-011`, `TC-012`) |
| Spurious `excluded` detections | N/A (`0/0`) | **0/31 (0.0%)** |
| High-risk cases falsely marked `"ready"` | N/A (`0/0`) | **0/10 (0.0%)** *(consistent; explicit readiness ground truth absent)* |
| Latency — average / median / p95 | 2.62 ms / 1.65 ms / 14.09 ms *(early 503 exit)* | 3.74 ms / 0.73 ms / 21.32 ms |
| Token usage & estimated cost | Unavailable (`MISSING_KEY`; `extract.ts` does not expose `usageMetadata`) | Zero tokens (deterministic local code) |

> **API contract observation (`12/12` cases):** `analyzeReview` spreads `...verified` into `AnalysisResult.findings`, so the top-level `findings` array contains **zero** `status: "missing"` rows. All `missing` and domain-inferred `unclear` gap rows live exclusively inside `analysis.visible` / `analysis.open`.

---

## 6. Category-Wise Precision, Recall, and F1

### 6.1 AI Pipeline (`POST /api/analyze`)

All classifications are **unmeasured (`0/12` executed)** due to missing `GEMINI_API_KEY` (`HTTP 503 MISSING_KEY`). No scores are fabricated.

### 6.2 Local Pipeline (`localReview` + `analyzeReview`)

| Category | Evaluation Basis | TP | FP | FN | Precision (Denom.) | Recall (Denom.) | F1 |
|---|---|---:|---:|---:|---:|---:|---:|
| **Confirmed requirements** | Dataset lacks ground truth | — | — | — | Unscored (`0`) | Unscored (`0`) | Unscored |
| **Unclear requirements** | Dataset lacks ground truth | — | — | — | Unscored (`0`) | Unscored (`0`) | Unscored |
| **Out-of-scope / excluded** | Dataset lacks ground truth | — | — | — | Unscored (`0`) | Unscored (`0`) | Unscored |
| **Missing (strict, `status="missing"`)** | **Automated lexical** (Dice ≥ 0.34) | 0 | 75 | 48 | **0.0%** (`75`) | **0.0%** (`48`) | **0.0%** |
| **Missing (strict, `status="missing"`)** | **Semantic review** (1-to-1) | 3 | 72 | 45 | **4.0%** (`75`) | **6.3%** (`48`) | **4.9%** |
| **Open gaps (`missing` + `unclear` gaps)** | Automated lexical (Dice ≥ 0.34) | 0 | 78 | 48 | **0.0%** (`78`) | **0.0%** (`48`) | **0.0%** |
| **Open gaps (`missing` + `unclear` gaps)** | Semantic review (recall only*) | 4 | — | 44 | — | **8.3%** (`48`) | — |
| **Domain-inferred `missing` gaps** | Semantic review (`origin="Domain inference"`) | 2 | 11 | 46 | **15.4%** (`13`) | **4.2%** (`48`) | **6.6%** |
| **Domain-inferred gaps (`missing` + `unclear`)** | Semantic review (`origin="Domain inference"`) | 3 | 13 | 45 | **18.8%** (`16`) | **6.3%** (`48`) | **9.4%** |
| **Clarifying questions (top 7)** | Automated lexical (Dice ≥ 0.28) | 1 | 76 | 35 | **1.3%** (`77`) | **2.8%** (`36`) | **1.8%** |
| **Clarifying questions (top 7)** | Semantic review (1-to-1) | 6 | 71 | 30 | **7.8%** (`77`) | **16.7%** (`36`) | **10.6%** |
| **Top-1 blocker question** | Automated / Semantic | 0 / 2 | — | 12 / 10 | — | **0.0% / 16.7%** (`12`) | — |
| **Micro-averaged scored classification** | Semantic (`missing` only**) | 3 | 72 | 45 | **4.0%** (`75`) | **6.3%** (`48`) | **4.9%** |
| **Macro-averaged F1 across scored classes** | Semantic (`missing` only**) | — | — | — | — | — | **4.9%** |

*\*Unmatched `unclear` gaps were tracked for recall (showing `TC-003` `Platform constraints` was caught under `status="unclear"` rather than `status="missing"`); full precision is computed on strict `missing` so categories are not conflated.*  
*\*\*Because `confirmed`, `unclear`, and `excluded` lack ground truth in `D:/briefready_test_cases.json`, `missing` is the only scored requirement classification; micro and macro averages equal strict `missing` and must not be read as multi-class averages.*

---

## 7. Test-Case-Wise Performance Table (`local` mode)

*(For `ai` mode, all 12 rows returned `execution_error` — `MISSING_KEY`, HTTP 503, latencies `0.85 ms`–`14.09 ms`. Full per-case inputs, expected outputs, actual outputs, and error explanations are recorded in [evaluation_results.json](file:///c:/Users/SANTHOSHMOHAN/OneDrive/Documents/ChatGPT/meet&hack/BriefReady/evaluation_results.json).)*

| ID | Category | Risk | Verdict | Domain Match | Readiness | Missing P / R / F1 (Sem.) | Open Gap R (Sem.) | Q Recall / Top-1 (Sem.) | Quotes / Lines | Lat. (ms) | Key Failure Reason |
|---|---|---:|---|---|---|---|---|---|---|---:|---|
| `TC-001` | Web Development | 10 | `partial_pass` | Partial | `not ready` | 0.0% / 0.0% / 0.0% (`0/6`, `0/4`) | 0/4 | 1/3 / No | 4/4 | 21.32 | Missed marketplace, payments, MVP, designs, hosting |
| `TC-002` | UI/UX Design | 8 | `fail` | **Inaccurate** | `not ready` | 0.0% / 0.0% / 0.0% (`0/8`, `0/4`) | 0/4 | 0/3 / No | 4/4 | 4.05 | `like refresh` bug; 3 wrong-domain SaaS backend gaps; greenfield checklist |
| `TC-003` | Mobile App Dev | 9 | `fail` | Partial (`leas` bug) | `not ready` | 0.0% / 0.0% / 0.0% (`0/7`, `0/4`) | 1/4 | 0/3 / No | 6/6 | 11.75 | `"please"` → `"Rental / booking"`; fixed-quote text added to checklist |
| `TC-004` | Branding & Design | 8 | `partial_pass` | Generic fallback | `not ready` | 0.0% / 0.0% / 0.0% (`0/4`, `0/4`) | 0/4 | 1/3 / No | 2/2 | 0.41 | Missed packaging, templates, brochure, `by Friday` |
| `TC-005` | Copywriting & Content | 7 | `fail` | **Inaccurate** | `not ready` | 0.0% / 0.0% / 0.0% (`0/6`, `0/4`) | 0/4 | 0/3 / No | 1/1 | 0.73 | Treated `"website copy"` as building a `"website"` |
| `TC-006` | Video Editing | 8 | `fail` | Generic fallback | `not ready` | 0.0% / 0.0% / 0.0% (`0/6`, `0/4`) | 0/4 | 0/3 / No | 1/1 | 0.45 | Only caught `"animations"`; missed highlight reel, footage, aspect ratios |
| `TC-007` | Social Media Mgmt | 8 | `fail` | Generic fallback | `not ready` | 14.3% / 25.0% / 18.2% (`1/7`, `1/4`) | 1/4 | 1/3 / No | 0/0 | 0.64 | **0 quoted findings extracted** (0/7 coverage); disqualifier |
| `TC-008` | E-commerce Setup | 8 | `partial_pass` | **Accurate** | `not ready` | 0.0% / 0.0% / 0.0% (`0/9`, `0/4`) | 0/4 | 1/3 / No | 3/3 | 0.92 | Missed SKU count/CSV, theme, tax/shipping zones, non-inventory apps |
| `TC-009` | Data Analytics & Auto. | 9 | `partial_pass` | Partial | `not ready` | 16.7% / 25.0% / 20.0% (`1/6`, `1/4`) | 1/4 | 1/3 / **Yes** | 1/1 | 0.64 | Missed `"automate"`, data quality, BI tool, permissions |
| `TC-010` | AI & Chatbot Integ. | 9 | `partial_pass` | **Accurate** | `not ready` | 16.7% / 25.0% / 20.0% (`1/6`, `1/4`) | 1/4 | 1/3 / **Yes** | 3/3 | 1.44 | Missed demo booking, escalation, API costs; dup blocked `"AI"` |
| `TC-011` | Maintenance & Bug Fix | 10 | `fail` | Generic fallback | `not ready` | 0.0% / 0.0% / 0.0% (`0/5`, `0/4`) | 0/4 | 0/3 / No | 4/4 | 2.15 | Treated broken modules as greenfield build; missed audit/stack/repro |
| `TC-012` | Pitch Deck Design | 7 | `fail` | Generic fallback | `not ready` | 0.0% / 0.0% / 0.0% (`0/5`, `0/4`) | 0/4 | 0/3 / No | 2/2 | 0.38 | `"you send over your rate"` → confirmed `content`; suppressed real Content gap |

---

## 8. Detailed Failure Analysis (7 Failed Cases + Key `TC-001` Finding)

### `TC-003` — Mobile App Development (`fail`, worst bug cluster)
- **Input:** *"Looking for a developer to build a basic fitness tracker app for iOS and Android. Just login, workouts, progress tracking, and a small community feed. Should be pretty straightforward—please send a fixed quote."*
- **Actual errors:**
  1. **Domain & missing-gap error:** Expected `Mobile App Development`; actual domains `["Rental / booking", "Mobile application"]`, emitting `Booking workflow` (`critical`) and `Availability management` (`high`) as missing, with **Q1** = *"Should bookings be instant, approved by a provider, or just requests?"*. Triggered because `/rent|leas|booking|reservation|appointment/` in [lib/analysis/context.ts](file:///c:/Users/SANTHOSHMOHAN/OneDrive/Documents/ChatGPT/meet&hack/BriefReady/lib/analysis/context.ts#L22) lacks word boundaries and matched **`leas`** inside **`please`**.
  2. **Unsupported feature / scope error:** Extracted `"Should be pretty straightforward—please send a fixed quote"` as a **confirmed feature** and placed it inside `checklist`, via the overbroad `/\b(?:must|should|...)\s+(?!include\b)[^,;.!?\n]{3,75}/gi` rule in [lib/analysis/local.ts](file:///c:/Users/SANTHOSHMOHAN/OneDrive/Documents/ChatGPT/meet&hack/BriefReady/lib/analysis/local.ts#L55).
  3. **Bright spot missed by strict `missing`:** `Platform constraints` (*"Can both platforms share a codebase or is native development required?"*) matched `missing_information[0]` accurately, but was emitted under `status: "unclear"` and ranked **#5** (behind the bogus booking questions!).

### `TC-012` — Presentation & Pitch Deck Design (`fail`)
- **Input:** *"We're pitching VCs next Thursday and need our deck redesigned so it looks investor-ready and tells a stronger story. Can you send over your rate?"*
- **Actual error:** Expected `Presentation & Pitch Deck Design` missing slide count, finalized copy/charts, file format, and brand/sign-off. Actual extracted **`"you send over your rate"`** as **confirmed `content` ownership**, which falsely raised topic coverage to `2/7` and **suppressed the genuine `Content` missing gap**. Cause: content regex `/\b(?:I|we|you|client) (?:will )?(?:supply|provide|send) [^.!?;]+/gi` in [lib/analysis/local.ts](file:///c:/Users/SANTHOSHMOHAN/OneDrive/Documents/ChatGPT/meet&hack/BriefReady/lib/analysis/local.ts#L26) ignores `?` and misreads requests for the freelancer to send a rate. Also missed `"deck redesigned"` and emitted `"Should “next Thursday” be included at launch, and with what limits?"`.

### `TC-002` — UI/UX Design (`fail`)
- **Input:** *"Hey, our SaaS dashboard feels outdated. Can you give it a modern, Apple-like refresh? We just need it to look way cleaner and be easier to use. Let me know your flat rate!"*
- **Actual errors:**
  1. Parsed `"Apple-like refresh"` as **`"like refresh"`** → asked *"Which specific capabilities of refresh are needed?"* (`/\blike \w+\b/gi`).
  2. Treated an existing SaaS dashboard **UI redesign** as a greenfield build (`checklist: ["SaaS", "dashboard"]`) and emitted 3 wrong-domain backend gaps (`Tenant isolation`, `Data sources`, `Administration`).
  3. Missed screen count, states/breakpoints, brand guidelines/component library, Figma/handoff format, revision rounds, and `"flat rate"` estimate intent.

### `TC-005` — Copywriting & Content (`fail`)
- **Input:** *"We need someone to rewrite our website copy and write a few SEO blog posts every month so we rank higher on Google and get more leads. What's your pricing?"*
- **Actual error:** Matched `"website"` inside `"website copy"` → classified domain as `["Website"]`, added `"website"` to build `checklist`, asked **Q1** *"Which functions are essential at launch?"*, and asked *"Who will supply the copy and assets?"* even though the client explicitly wants to hire a copywriter. Missed page/word counts, blog cadence, keyword research, SME access, and unguaranteed outcome claims (`rank higher`, `get more leads`).

### `TC-007` — Social Media Management (`fail`)
- **Input:** *"Looking for someone to take over our Instagram and LinkedIn to grow our following and get engagement up. We want consistent posting and good vibes. What do you charge monthly?"*
- **Actual error:** **Zero quoted findings extracted** (`0/7` coverage) — automatic disqualifier. Emitted all 7 boilerplate topic gaps (`Features: Which functions are essential at launch?` is wrong-domain for social media). Only `Content` (*"Who will supply the copy and assets?"*) happened to match expected `missing_information[1]` and `recommended_clarifying_questions[1]`.

### `TC-011` — Software Maintenance & Bug Fixing (`fail`)
- **Input:** *"Our previous developer left and a few things on our web app are broken—checkout fails sometimes and the admin panel is super slow. Can you quote a fixed price to fix these?"*
- **Actual error:** Correctly recognized `estimate: "fixed-price"` (the only case where estimate intent worked!), yet treated existing broken modules (`"checkout"`, `"web app"`, `"admin"`) as confirmed build `checklist` items, asked `"When should the first version be ready?"` as Q1, and asked `"Who will supply the copy and assets?"`. Completely missed codebase inspection/audit, tech stack/repo access, error logs/repro steps, acceptable speed target, and staging environment.

### `TC-006` — Video Editing & Motion Graphics (`fail`)
- **Input:** *"We filmed our 2-day conference and have a bunch of raw footage. Can you edit it into a punchy 2-minute highlight reel with cool animations, captions, and music? Quote?"*
- **Actual error:** Extracted only `"animations"` into `checklist` and emitted `Deliverables` (*"What should be delivered at launch?"*) despite the client explicitly specifying a 2-minute highlight reel with captions and music. Missed raw footage duration/resolution/camera angles, timestamps/script, animation reference videos, aspect ratios, and subjective `"cool"` modifier.

### Notable `partial_pass` Contrast — `TC-001` (Overfitting Indicator)
- **Input:** *"Hi! We need a simple website, kind of like Airbnb but for booking local music studios. Nothing too crazy, just clean and fast. How much would you charge and can we launch next month?"*
- Unlike `tests/eval/cases.mjs` case 0 (which passed local evaluation because it contained the exact words `"renting out"`, `"payments"`, `"user profiles"`, `"MVP"`, and `"ballpark"`), `TC-001` phrased the same concept as `"like Airbnb ... for booking local music studios"`. Local mode **failed to detect Two-sided marketplace**, missed **payment/commission/refund logic**, missed **MVP vs. future phase boundaries**, missed **designs/wireframes**, and missed **hosting/domain/maintenance**.

---

## 9. False-Positive Analysis

Across 12 `local` runs, **72 of 75** emitted `missing` items did not match the dataset's 48 `missing_information` bullets. Crucially, they split into three distinct buckets:

| Unmatched `missing` Bucket | Count | % of Predicted `missing` (`75`) | Representative Examples |
|---|---:|---:|---|
| **`plausible_unlisted`** (genuinely missing & reasonable, omitted from dataset's top 4) | **59** | **78.7%** | `Timeline`, `Budget`, `Acceptance`, `Booking workflow` (`TC-001`), `Cancellation and refunds` (`TC-008`) |
| **`wrong_domain`** (caused by misidentified domain or software-build bias) | **8** | **10.7%** | `Booking workflow` & `Availability management` (`TC-003`), `Tenant isolation`, `Data sources`, `Administration` (`TC-002`), `Features` (`TC-005`, `TC-007`, `TC-012`) |
| **`irrelevant_or_redundant`** (mismatched to explicit input or platform) | **5** | **6.7%** | `Content` on copywriting (`TC-005`) & bug-fix (`TC-011`); `Deliverables` on video (`TC-006`) & pitch deck (`TC-012`); `Checkout workflow` on standard Shopify (`TC-008`) |

Additionally, **5 unsupported/misclassified quoted findings** appeared in confirmed/unclear rows (all verbatim slices of input, so **0 fabricated quotes**):
1. `TC-002`: `"like refresh"` (unclear comparison)
2. `TC-003`: `"Should be pretty straightforward—please send a fixed quote"` (confirmed feature + checklist)
3. `TC-005`: `"website"` (confirmed build deliverable)
4. `TC-011`: `"fixed price"` (confirmed `budget` item — estimate mode, not a budget cap)
5. `TC-012`: `"you send over your rate"` (confirmed `content` ownership)

*(And `TC-010` produced 1 duplicate pair inside `blockedClaims`: `local-3` and `local-4` both for repeated token `"AI"`.)*

---

## 10. False-Negative Analysis

**45 of 48** expected `missing_information` items were missed under strict `missing` (`44/48` including `unclear` gaps). Dominant miss categories:

- **Non-software discipline specifications (24 misses across `TC-002`, `TC-004`, `TC-005`, `TC-006`, `TC-007`, `TC-012`):** Screen counts/states, Figma/handoff format, revision rounds, packaging SKUs/dielines, social template counts, brochure page count, licensing/usage rights, word/blog counts, SEO keyword research, SME access, raw footage duration/res/angles, aspect ratios, posting cadence, community mgmt, paid ads, slide count, editable deck formats.
- **Hidden technical / integration dependencies (12 misses):** Backend/API availability, offline/wearables, app store submission (`TC-003`); theme approach, tax/shipping zones, third-party apps (`TC-008`); data quality, BI tool, permissions (`TC-009`); demo booking CRM/calendar, human escalation, LLM API token budget (`TC-010`).
- **Project-type & lifecycle risks (9 misses):** MVP vs. future phases, payments/commission/refunds, designs/wireframes, hosting/maintenance (`TC-001`); inherited codebase stack/repo access, bug repro/logs, speed target, staging (`TC-011`).

---

## 11. Domain-Specific Gap Analysis

- **Domain label accuracy (`12` cases):**
  - Accurate: **2/12 (`16.7%`)** — `TC-008` (`E-commerce`, `Payment-enabled`), `TC-010` (`AI`, `Website`).
  - Partial: **3/12 (`25.0%`)** — `TC-001` (missed marketplace), `TC-003` (false `"Rental / booking"`), `TC-009` (missed `"Automation"` because regex checks `/automation/` not `/automate/`).
  - Inaccurate: **2/12 (`16.7%`)** — `TC-002` (UI refresh → greenfield SaaS/analytics), `TC-005` (copywriting → website build).
  - Generic fallback (`"General project · domain uncertain"`): **5/12 (`41.7%`)** — `TC-004`, `TC-006`, `TC-007`, `TC-011`, `TC-012`.
- **Domain-inferred gap precision/recall:**
  - `origin === "Domain inference"` & `status === "missing"`: **2/13 (15.4% precision)**, **2/48 (4.2% recall)** — only `Data sources` (`TC-009`) and `Knowledge sources` (`TC-010`) matched.
  - Including `unclear` domain gaps: **3/16 (18.8% precision)**, **3/48 (6.3% recall)** — adds `Platform constraints` (`TC-003`).

---

## 12. Evidence Verification Results

- **Exact quote offset accuracy (`local`):** **`31/31` (100.0%)** — every quoted finding slices identically from `client_message`.
- **Exact source-line accuracy (`local`):** **`31/31` (100.0%)** — all inputs are 1-line strings; all findings report `lineId: 1`.
- **Blocked claims:** `2` in `TC-010` (both `"AI"`, properly refused by `verifyFindings` due to ambiguous repeated token on line 1, though `localReview` emitted two duplicate candidates).
- **Important caveat:** Verbatim quote fidelity does **not** guarantee semantic correctness—`TC-003` and `TC-012` achieved 100% exact slice accuracy on completely misclassified clauses!
- **AI pipeline:** Unmeasured (`0/0` executed).

---

## 13. Blocker Question Evaluation

- **Automated lexical matching (top 7):** P = `1.3%` (`1/77`), R = `2.8%` (`1/36`), F1 = `1.8%`, Top-1 = `0/12`.
- **Semantic matching (top 7):** P = `7.8%` (`6/77`), R = `16.7%` (`6/36`), F1 = `10.6%`, **Top-1 relevant = `2/12 (16.7%)`** (`TC-009`: data storage/refresh; `TC-010`: AI knowledge sources).
- **Quality flaws observed in generated questions:**
  1. **Awkward template reuse:** Timeline and adjective tokens (`"next month"`, `"soon"`, `"next Thursday"`, `"modern"`) receive *"Should “X” be included at launch, and with what limits?"* instead of asking for a calendar date or concrete style reference.
  2. **Priority inversion / pollution:** In `TC-003`, bogus `"booking"` questions outranked the genuinely relevant `Platform constraints` question (#5). In `TC-001`, budget (#6) and `like Airbnb` (#4) sat behind `Acceptance` (#3).
  3. **Fixed 7-topic filler:** Generic software-centric questions (e.g., *"Which functions are essential at launch?"*, *"Who will supply the copy and assets?"*) routinely consume top blocker slots when domain extraction fails.

---

## 14. Quote Readiness Evaluation

- **Explicit readiness correctness:** **Unscored** — `D:/briefready_test_cases.json` contains no `expected_quote_readiness` field.
- **Risk-consistency diagnostic:** All **12/12** cases were labeled `readiness: "not ready"`, `fixedReady: false` (including `10/10` cases with `vagueness_level` ∈ `{critical, high}` and `risk_score >= 8`). **Zero** dangerous `"ready"` labels occurred.
- **Estimate-intent blind spot:** `review.ts` only detected `estimate: "fixed-price"` on `TC-011` (`"fixed price"`). It missed 10/11 other pricing cues (`"How much would you charge"`, `"flat rate"`, `"package price"`, `"pricing?"`, `"Quote?"`, `"charge monthly?"`, `"How much for the whole setup?"`, `"quick estimate"`, `"cost?"`, `"send over your rate"`), mislabeling them `"implementation"`. *(Note: `"fixed quote"` in `TC-003` was also missed because the regex checks `fixed.price|binding quote`, not `fixed quote`.)*

---

## 15. Performance and Latency Analysis

| Engine | Cases | Min (ms) | Median (ms) | Avg (ms) | p95 (ms) | Max (ms) | Token Usage / Cost |
|---|---:|---:|---:|---:|---:|---:|---|
| `ai` (`503 MISSING_KEY` fast-fail) | 12 | 0.85 | 1.65 | 2.62 | 14.09 | 14.09 | Unavailable (`MISSING_KEY`) |
| `local` (deterministic) | 12 | 0.38 | 0.73 | 3.74 | 21.32 | 21.32 | 0 tokens (no API call) |

First-case latencies (`TC-001`: `14.09 ms` AI, `21.32 ms` local) reflect module/regex warm-up. True live Gemini latency, rate-limit behavior, token consumption, and cost remain **unmeasured** until `GEMINI_API_KEY` is configured.

---

## 16. Recurring Failure Patterns

1. **Unbounded / overbroad regex extraction** (`leas` in `please`; `should ...` matching remarks; `you send ...` ignoring `?`; `like \w+` matching `like refresh`).
2. **Severe domain & task-type blindness** — 5/12 generic fallback; 0% recall on UI redesign, copywriting, video editing, social media, bug fixing, and pitch decks.
3. **Greenfield software-build bias** — assumes every noun (`website`, `SaaS`, `dashboard`, `checkout`, `admin`) is a new software feature to build rather than content to rewrite, UI to redesign, or bugs to fix.
4. **Overfitting to narrow dev keywords** — `Airbnb` alone fails to trigger marketplace scoping without `"renting out"`; `"automate"` fails `/automation/`; `"fixed quote"` fails `/fixed.price|binding quote/`.
5. **Template leakage in clarifying questions** — dates and adjectives plugged into feature-inclusion templates; generic software questions displacing real risks.
6. **Silent API contract mismatch** — `AnalysisResult.findings` omits `missing` rows (stored only under `analysis.visible`).

---

## 17. Root Cause Hypotheses

| Symptom | Likely Source Location | Hypothesis |
|---|---|---|
| `TC-003` `"Rental / booking"` | [lib/analysis/context.ts](file:///c:/Users/SANTHOSHMOHAN/OneDrive/Documents/ChatGPT/meet&hack/BriefReady/lib/analysis/context.ts#L22) | Missing `\b` word boundaries on `/rent|leas|booking|reservation|appointment/` cause substring match on `"please"`. |
| `TC-003` fixed-quote sentence in checklist | [lib/analysis/local.ts](file:///c:/Users/SANTHOSHMOHAN/OneDrive/Documents/ChatGPT/meet&hack/BriefReady/lib/analysis/local.ts#L55) | Greedy modal-verb regex lacks subject/intent filtering and omits `"quote"`/`"rate"` exclusions. |
| `TC-012` `"you send over your rate"` as `content` | [lib/analysis/local.ts](file:///c:/Users/SANTHOSHMOHAN/OneDrive/Documents/ChatGPT/meet&hack/BriefReady/lib/analysis/local.ts#L26) | `content` pattern includes `"you ... send"` and excludes `?` from clause terminators, capturing pricing questions. |
| `TC-002` `"like refresh"` | [lib/analysis/local.ts](file:///c:/Users/SANTHOSHMOHAN/OneDrive/Documents/ChatGPT/meet&hack/BriefReady/lib/analysis/local.ts#L15) | `\blike \w+\b` misses hyphenated prefix comparisons (`Apple-like`) and grabs the following noun instead. |
| `TC-001`, `TC-009`, `TC-004` missed domain/deadline | [lib/analysis/context.ts](file:///c:/Users/SANTHOSHMOHAN/OneDrive/Documents/ChatGPT/meet&hack/BriefReady/lib/analysis/context.ts#L23-L37), [lib/analysis/local.ts](file:///c:/Users/SANTHOSHMOHAN/OneDrive/Documents/ChatGPT/meet&hack/BriefReady/lib/analysis/local.ts#L18) | Missing word stems/synonyms (`automate`, `Airbnb`, `by Friday`, `logo` domain label, `fixed quote`, `flat rate`). |
| `TC-002`, `TC-005`, `TC-011` greenfield bias | [lib/analysis/local.ts](file:///c:/Users/SANTHOSHMOHAN/OneDrive/Documents/ChatGPT/meet&hack/BriefReady/lib/analysis/local.ts) & [lib/analysis/review.ts](file:///c:/Users/SANTHOSHMOHAN/OneDrive/Documents/ChatGPT/meet&hack/BriefReady/lib/analysis/review.ts) | No engagement-type classifier (`greenfield` vs. `redesign` vs. `bug-fix` vs. `content` vs. `retainer`). |
| `TC-001`, `TC-004`, `TC-012`, `TC-002` awkward questions | [lib/analysis/review.ts](file:///c:/Users/SANTHOSHMOHAN/OneDrive/Documents/ChatGPT/meet&hack/BriefReady/lib/analysis/review.ts#L81-L89) | Single fallback question template used for all non-order, non-comparison `unclear` findings regardless of `topic`. |
| Missing `tokenUsage` in AI evals | [lib/ai/extract.ts](file:///c:/Users/SANTHOSHMOHAN/OneDrive/Documents/ChatGPT/meet&hack/BriefReady/lib/ai/extract.ts) | `extractRequirements` returns only `Candidate[]` and drops Gemini `usageMetadata`. |

---

## 18. Recommended Improvements (Ranked by Impact — Not Implemented Yet)

1. **Unblock and evaluate the live Gemini pipeline first (`P0`).** Configure `GEMINI_API_KEY` in `.env.local` and run `npm run eval:dataset` to establish real end-to-end accuracy, latency, and failure rates for `context-2` before making prompt or heuristic changes.
2. **Fix the 4 high-severity regex bugs in `local.ts` and `context.ts` (`P0`).** Add `\b` word boundaries on `context.ts` matchers (`rent|leas|...`), tighten or remove the modal `should/must` catch-all in `local.ts`, restrict `content` ownership to declarative non-question clauses (include `?` terminator and exclude `rate/quote/estimate/price`), and fix hyphenated reference matching (`[\w-]+-like` vs. `like \w+`).
3. **Add engagement-type & non-software discipline scoping (`P1`).** Distinguish greenfield build vs. redesign, bug-fix/maintenance, copywriting/SEO, branding, video editing, social media, and presentation design—suppressing irrelevant software build checklists and generic `Features`/`Content` questions.
4. **Expand estimate-intent, timeline, and topic-aware question templates (`P1`).** Recognize `flat rate`, `package price`, `fixed quote`, `quick estimate`, `monthly`, and `by <weekday>`; generate topic-specific clarifying questions for unclear timelines (*"What exact calendar date is needed?"*) and subjective style words (*"What concrete references define 'modern'?"*).
5. **Align API contract, deduplicate `blockedClaims`, and expose token telemetry (`P2`).** Decide whether `AnalysisResult.findings` should include `missing` rows (matching [lib/contracts.ts](file:///c:/Users/SANTHOSHMOHAN/OneDrive/Documents/ChatGPT/meet&hack/BriefReady/lib/contracts.ts)), deduplicate identical `blockedClaims` candidates in `localReview`, and optionally record Gemini `usageMetadata` outside the prompt payload for cost tracking.

*(Do not implement until approved.)*

---

## 19. Evaluation Limitations

- **Live Gemini AI pipeline was completely blocked** by missing `GEMINI_API_KEY`; all accuracy findings in Sections 6–14 reflect **Local Review mode only** and must not be extrapolated to Gemini `context-2` accuracy.
- **Incomplete ground-truth schema:** `D:/briefready_test_cases.json` lacks ground truth for `confirmed`, `unclear`, `excluded`, negation handling, per-requirement priorities, and explicit `quote_readiness`.
- **Small sample size (`n = 12`):** 1 case per discipline; all messages are single-line English inquiries (multi-line offset handling and currency/negation logic were not exercised by this dataset).
- **Subjective semantic matching:** Semantic judgments in [scripts/eval-semantic-judgments.json](file:///c:/Users/SANTHOSHMOHAN/OneDrive/Documents/ChatGPT/meet&hack/BriefReady/scripts/eval-semantic-judgments.json) were performed conservatively by the evaluator with explicit one-to-one rationales; borderline partial matches (e.g., `TC-008` payment capture vs. payment gateways/shipping zones/tax) are documented transparently.
- **Exact filename mismatch:** Requested `brief_readytestcases.json`; evaluated `D:/briefready_test_cases.json` (only matching file found).

---

## 20. Final Conclusion

The current BriefReady **evidence verifier and output formatter** work reliably (`100%` quote/line accuracy, `100%` valid structured output, `0%` exact duplicates, `0` high-risk cases falsely marked `"ready"`). However:

- The **live Gemini AI pipeline** (`POST /api/analyze`) could **not** be evaluated because `GEMINI_API_KEY` is missing (`12/12` HTTP `503 MISSING_KEY` errors).
- The **default / fallback Local Review engine** fails **7/12** cases (`0/12` full passes, `5/12` partial passes), scoring **4.0% precision / 6.3% recall / 4.9% F1** on strict `missing` requirements and **16.7% top-1 blocker relevance**, with critical regex bugs causing false domains (`"please"` → `"Rental / booking"`), checklist pollution, and suppressed gaps.

**Recommendation:** Provision `GEMINI_API_KEY` in `.env.local` and run the live AI evaluation before shipping or tuning prompts, and treat Local Review as a **strictly limited offline fallback** until the regex, engagement-type, and domain-scoping bugs above are approved and fixed.

---

## Appendix: How to Rerun the Evaluation

```bash
# Default run (both AI route + Local mode, auto-detects D:/briefready_test_cases.json):
npm run eval:dataset

# Direct Node invocation (recommended on Windows paths containing '&'):
node --env-file-if-exists=.env.local --conditions=react-server --import tsx scripts/evaluate.ts --dataset "D:/briefready_test_cases.json" --mode both

# Live AI only (after adding GEMINI_API_KEY to .env.local):
node --env-file-if-exists=.env.local --conditions=react-server --import tsx scripts/evaluate.ts --dataset "D:/briefready_test_cases.json" --mode ai --delay-ms 1500

# Single test case(s):
node --env-file-if-exists=.env.local --conditions=react-server --import tsx scripts/evaluate.ts --dataset "D:/briefready_test_cases.json" --mode local --case TC-003,TC-012

# Reproduce this exact report with hash-verified semantic judgments:
node --env-file-if-exists=.env.local --conditions=react-server --import tsx scripts/evaluate.ts --dataset "D:/briefready_test_cases.json" --mode both --judgments scripts/eval-semantic-judgments.json --skip-md
```
