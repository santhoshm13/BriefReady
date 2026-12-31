# BriefReady · Live Gemini extraction benchmark

## Product and date checks · 31 December 2026, 1:52 PM IST

The Audit tab displays the [recorded synthetic examples](../lib/ai/benchmark.json) for this run. It calculates the quote counts and mean duration from the snapshot. The current request is evaluated separately. Opening Audit makes no Gemini request.

The first run of the updated prompt kept the site separate from the disputed page counts but marked 15 March 2027 unclear. I added a firm calendar deadline example alongside the relative date example. The extractor can also separate an explicitly requested product when the model returns only two disputed counts. This narrow rule requires quoted quantities and a direct request, and skips tentative requests.

In the next continuous live run, all 15 original cases met their extraction expectations under manual review. All 49 returned quotations matched their stated source lines. Mean request time was 1.62 seconds and the slowest request took 2.98 seconds. The extra member portal, poster and recipe finder cases met their expectations with 14 matching quotes out of 14. These are known development cases, not an estimate of accuracy on new clients or a test of the final checklist. The three extra requests are not included in the dashboard totals.

Reproduce with `npm run benchmark:ai` and, separately, `npm run benchmark:ai -- 16 17 18`. The model can return different answers on successive runs. Inspect meaning and status as well as exact quotations before publishing another result.

## Revised extraction · 31 December 2026, 1:05 PM IST

Same model and 15 synthetic requests. The revised instructions separate the product from vague attributes, split responsibilities from deliverables and distinguish exclusions from approved work. Local rules flag selected explicit exclusions, simple relative deadlines and competing unqualified page or screen counts. The full verifier still needs to inspect context, negation beyond the quoted words, numbers and unsupported claims.

| Measure | Original | Revised full live run |
|---|---:|---:|
| Passed extraction expectations | 8/15 | 14/15 |
| Partial | 4 | 1 |
| Unsafe confirmations seen | 3 cases | 0 cases |
| Quotes found on cited line | 40/40 | 49/49 |
| Mean response time | 1.67 s | 1.46 s |
| Slowest response | 3.11 s | 2.20 s |

Cases 1 and 10 separated the requested product from uncertain modifiers. Case 4 now included the store. Both conflicting page counts in case 6 were unclear. Case 7 left tomorrow unresolved. Case 8 excluded animations. Case 15 covered all seven topics. Cases 3, 5, 9 and 11–14 retained their expected outcomes. The output in case 11 preserved the revision count but grouped it under features, which may warrant a more specific constraint category.

Case 2 was partial. The extractor confirmed ordering but described the ambiguous part only as standard functionality. A follow-up rule now links a vague ordering qualifier to fulfilment when no method is stated. It does not add pickup or delivery to the scope. A separate live rerun of case 2 passed with seven exact quotes in 2.09 seconds. Applying the final rules to the saved outputs changed only case 2. This targeted rerun is separate from the table above.

Three additional live inputs (membership portal, A3 poster and recipe finder) passed their stated checks, with 14/14 matching quotes. Run them using `npm run benchmark:ai -- 16 17 18`. These small samples are not a reliability guarantee. The results include application logic, not model training, and do not test the downstream reviewer or UI.

## Original baseline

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
