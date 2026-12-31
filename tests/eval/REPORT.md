# BriefReady analysis evaluation

## What changed

The old local matcher applied any question mark to its entire line. A request for an estimate could therefore downgrade every feature. Literal patterns missed platforms and profiles. Seven generic topics doubled as a priority list. Missing and unclear decisions shared a label, and the server and browser built different reviews. A suffix check could also read “website, not an app” as rejecting both.

- lib/ai/prompt.ts and lib/ai/schema.ts introduce context-2. A single Gemini response can attach domain labels and bounded, typed questions to quoted findings. The existing extractor, provider, model and retry policy remain. lib/contracts.ts adds optional context for compatibility.
- lib/analysis/local.ts extracts evidence, handles clause-local questions and limited spelling variation, and reconciles verified model results with selected high-confidence matches. lib/verifier/index.ts validates the source line, token boundaries, literal numbers and polarity. Ambiguous repeated spans can be blocked. app/api/analyze/route.ts connects these to the shared review. lib/verifier/api.ts logs only error codes and attempts in production.
- lib/analysis/context.ts combines signals across findings, separates excluded work, and proposes questions about unresolved dependencies. lib/analysis/topics.ts retains the seven general dimensions. lib/analysis/review.ts builds the client and API summaries, connects inferred rows to evidence by parent ID, and ranks critical, high, medium and low decisions. Existing API fields remain. The additional analysis object contains the structured review. The API returns errors on malformed AI output after bounded retries. The site uses labelled local fallback for provider errors and offers manual local review on network failures.
- app/workspace.ts keeps the original imports available. app/page.tsx displays domain, readiness, priorities and the origin of each finding. User answers remain separate from original quote offsets. Browser draft restoration runs after hydration.
- tests/api/intelligence.test.mjs exercises the review, evidence, corrections, exclusions and mocked Gemini route. tests/eval contains the benchmark, raw runs and example.json.

## Measured results

Local mode only. The main set contains 18 requests, with four additional examples kept separate from prompt development. The same evaluator ran before editing the engine and after changes. Counts below are successes / opportunities except duplicate and prohibited rates, where lower is better. A dash means no readiness classifier existed.

| Metric | Main before | Main after | Holdout before | Holdout after |
|---|---:|---:|---:|---:|
| Confirmed precision |16/18|32/33|3/3|5/5|
| Confirmed recall |16/32|32/32|3/5|5/5|
| Unclear precision |5/7|10/17|1/1|1/1|
| Unclear recall |5/10|10/10|1/1|1/1|
| Missing precision |9/10|21/23|2/2|4/5|
| Missing recall |9/21|21/21|2/4|4/4|
| Exclusion accuracy by case |15/18|18/18|3/4|4/4|
| Excluded recall |2/4|4/4|2/3|3/3|
| Domain gap recall |0/12|12/12|0/2|2/2|
| Exact slices |31/31|55/55|6/6|10/10|
| Correct source lines |31/31|55/55|6/6|10/10|
| Exact duplicate rows |0/133|0/176|0/30|0/34|
| Explicitly prohibited concepts |1/133|0/176|0/30|0/34|
| First question relevance |5/18|18/18|2/4|3/4|
| Readiness label |—|18/18|—|4/4|

## Interpretation and limits

These are targeted concept probes, not exhaustive labels or population estimates. A probe matches equivalent terms using regular expressions. Precision considers predictions matching a tracked concept in each case. A child like “Profile capabilities” also matches the parent probe for profiles, contributing to lower unclear precision. Untracked mistakes may be missed. Prohibited concepts are a narrow proxy for irrelevant requirements. Duplicates compare normalized case and title within status, not semantic equivalence. Question relevance checks the first question only. Exclusion accuracy includes requests with no exclusions. The holdout is small and was evaluated throughout, not a blind external validation.

Local mode uses English phrase patterns and context rules. It can miss unusual wording and implicit dependencies, split features into too many rows, or ask about details already given in unfamiliar wording. In the Android holdout it asked about timeline before optional search. Ambiguous repeated evidence, indirect negation, conflicting dates and paraphrased claims require human review. A valid quote does not guarantee that its interpretation is true. Domains such as a two-sided marketplace are interpretations. Readiness is a heuristic. Ballpark and preliminary share conditional rules, fixed-price and implementation share stricter rules, and proposals screen for critical gaps. No live Gemini quality, latency or production deployment was measured. Browser clipboard and storage were not manually exercised.

## Reproduce on Node 24

Run from the BriefReady folder. Use a new output name to preserve the captured runs.

    node --import tsx tests/eval/run.mjs latest
    node --conditions=react-server --import tsx --test tests/*.test.mjs tests/api/*.test.mjs
    node node_modules/typescript/bin/tsc --noEmit
    node node_modules/eslint/bin/eslint.js .
    node node_modules/next/dist/bin/next build

The direct Node commands avoid Windows command-wrapper problems in paths containing an ampersand. The baseline is saved in before.json. Running the evaluator on the current source measures only the revised implementation.
