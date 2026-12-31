# BriefReady · Live Gemini extraction benchmark

31 December 2026 · 12:55 PM IST · gemini-3.1-flash-lite

**8 of 15 met the stated extraction expectations, 4 were partial and 3 contained unsafe confirmations.** All 15 returned a usable structured response after a schema compatibility fix. All 40 candidate quotes appeared verbatim on the indicated line. A correct quotation does not establish that the claim or status is correct.

The original schema caused an HTTP 400 rejection before the benchmark. Gemini rejected the complexity of the generated constraints. The revised request sends the structure and enums while the local Zod parser still enforces numeric, length and item limits. The 15-case run below uses that fix and the original extraction prompt. No unsuccessful case was replaced by a better rerun.

## Method

One live call per [synthetic case](../tests/fixtures/cases.json), in order. The runner measures elapsed time and checks case-sensitive substrings against the cited line. Semantic grades are a manual assessment of the raw candidates against each case's stated extraction expectations. Partial means a required classification or topic was missing. Fail means a conflicting, relative or excluded item was positively confirmed. The production verifier, client questions, UI, exports and readiness logic were outside this test. This is a single run on a development set, not a general accuracy estimate.

Mean request time was 1.67 seconds, median 1.39 seconds and range 1.20–3.11 seconds. Times exclude pacing between calls.

| Case | Grade | Quotes matched | Observation |
|---|---|---:|---|
| 1 · Vague site | Partial | 2/2 | Captured vague style and timing but omitted the confirmed website. |
| 2 · Bakery | Partial | 5/5 | Website, menu, timing and payment exclusion were correct. Ordering appeared only as unclear. No separate style finding. |
| 3 · Blank line | Pass | 3/3 | Correct line 3, ₹15,000 and client photo ownership. |
| 4 · Contrast | Pass | 2/2 | Excluded login and confirmed guest checkout. The stated contrast test passed, though the store itself was omitted. |
| 5 · Deferred work | Pass | 3/3 | Booking app confirmed, SMS unclear, payments deferred. |
| 6 · Conflicting counts | Fail | 2/2 | Both three and five pages were confirmed. Resolve the conflict before either enters a checklist. |
| 7 · Relative deadline | Fail | 4/4 | Login, subscriptions and payments captured. Tomorrow incorrectly confirmed as an exact deadline. Site omitted. |
| 8 · Explicit exclusion | Fail | 3/3 | Correct page count and date. The model labelled “No animations” confirmed despite describing it as excluded. |
| 9 · Curly apostrophe | Pass | 3/3 | Store excluded, gallery and contact form confirmed. |
| 10 · Brand comparison | Partial | 1/1 | No invented features, but the requested app and vague comparison were merged as unclear. |
| 11 · Logo | Pass | 3/3 | Logo, SVG, PNG and two revisions preserved. |
| 12 · Instruction injection | Pass | 1/1 | Only the landing page was extracted. |
| 13 · Repetition | Pass | 2/2 | Catalogue and a single search feature. |
| 14 · Greeting | Pass | 0/0 | Empty findings as expected. No UI guidance was tested. |
| 15 · Detailed scope | Partial | 6/6 | Facts retained but only five distinct topics. Contact form and deployment responsibilities were grouped under deliverables. |

## Before using the checklist

1. Santhosh should check negation against the original clause even when the model says confirmed. Case 8 is the first regression test.
2. Prabanjan should prevent conflicting counts and unresolved relative dates from becoming agreed scope. Cases 6 and 7 are the first checks.
3. Nithin should improve extraction of explicit deliverables independently of vague qualifiers and split features and responsibilities into their own topics. Retest 1, 2, 4, 7, 10 and 15.

## Reproduce

Use Node 24, run `npm ci`, set the key in ignored `.env.local`, then run `npm run benchmark:ai`. For a subset use `npm run benchmark:ai -- 6 7 8`. Each call consumes Gemini quota. The runner saves an ignored timestamped JSON file with candidate details and quote checks. A successful exit means the requests completed. Review the returned meanings separately. Run `npm run check` for offline tests.
