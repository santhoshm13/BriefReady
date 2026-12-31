# BriefReady

ARISTOS · Project scoping from client messages

## Start here

Use Node 24 and npm. Run `npm ci`, then `npm run check` and `npm run dev`. Open http://localhost:3000. No API key is needed for the fixtures. For live AI work, copy `.env.example` to `.env.local` and set the key locally. Never commit keys or expose them to the browser.

## Review the workspace

Choose Bakery site and press Analyze request. The app sends the text to Gemini only when you analyze it. Open an Out of scope quote and check the highlighted source. Resolve fulfilment with “Pickup only”, then open Draft brief and Questions to inspect the change. Try Portfolio for a detailed brief, or Online store for conflicting counts. All samples use the same endpoint as pasted text.

The current browser keeps one draft, including source, analysis and decisions, in local storage. New brief clears it. Avoid sensitive client details, especially on shared devices. Users choose what to copy. The app sends no client messages.

For the production build use `npm run build` followed by `npm start`. For browser tests, start the app, then run `npm run test:workspace` in another terminal with Chrome installed. Override `BRIEFREADY_URL` or `BROWSER_CHANNEL` if needed. The test uses isolated browser contexts and simulated API responses, including a service outage. See [workspace test results and roadmap](docs/workspace.md) and [live Gemini evidence](docs/gemini-benchmark.md).

## Team integration

This branch has a working POST handler plus interim implementations of verification and review in `lib/workspace/`. They are here to run the UI end to end while the other branches are in progress. Santhosh should reconcile the handler and verifier, and Prabanjan should reconcile review and formatting. Keep the original findings and IDs when applying decisions so undo, highlighting and exports stay synchronized. The assignments below describe planned ownership.

Branch from the latest main. Each person owns one working module and its tests. Import types from `@/lib/contracts`. The examples in `tests/fixtures/bakery.ts` are development inputs and expected outputs only.

| Owner and branch | Start now | First working result |
|---|---|---|
| Nithin · feature/ai-frontend | Implement `extractRequirements` in `lib/ai/extract.ts`. Build the UI in `app/page.tsx` and `components/` with `bakeryResult`. | Extract ordering and vague wording separately. Show the payment exclusion and highlight its source. Integrate all modules. |
| Santhosh · feature/backend-verifier | Implement `verifyFindings` in `lib/verifier/index.ts` with `bakeryRequest.text` and `bakeryCandidates`. Own `app/api/analyze/route.ts`. | Produce `bakeryVerified`. Locate quotes, check polarity and numbers, block the invented page count. Wire POST /api/analyze and handle errors. |
| Prabanjan · feature/backend-logic | Implement `buildReview` in `lib/rules/index.ts` with `bakeryVerified` and an empty decisions array. Own `lib/outputs/`. | Derive missing topics, conflicts, readiness, questions, confirmed checklist and brief. Recompute after decisions. No Gemini, UI or API dependency. |

Use `git switch -c <your-branch>` once, then push your own branch. Coordinate changes to shared types before merging. Everyone tests their own module first. Run the 15 cases in `tests/fixtures/cases.json` together after integration.

## Data flow

1. POST /api/analyze receives `{ text }`. Santhosh validates the request and invokes Nithin’s server-only extractor with the unmodified text.
2. Santhosh verifies the candidate quotes against that same text. Preserve blank lines. Never pass blocked claims into the checklist.
3. Prabanjan’s pure review function accepts verified data and user decisions. Coverage counts distinct mentioned topics out of seven. Missing topics do not count. The UI can reuse the function after edits without another model call.
4. Return AnalysisResult on success or ApiError with a non-2xx HTTP status on failure. Nithin owns the final integration.

## Gemini extraction

The server-only adapter in `lib/ai/extract.ts` accepts the original unmodified message. Import it only from server code.

```ts
import { extractRequirements } from "@/lib/ai/extract";

const candidates = await extractRequirements(text);
// Pass candidates and the same text to Santhosh's verifyFindings before building a review.
```

The adapter uses the Google Gen AI SDK and validates structured responses with Zod. A valid empty array means no project findings. Candidates remain unverified, even when labelled confirmed. Preserve the original line endings for offset mapping. The API route owns input limits and at most one retry for an `ExtractionError` with `retryable === true`. Use its code and message without logging request content. No fallback returns sample data.

- Run `npm run test:ai` for SDK tests with mocked HTTP responses. These do not measure live model accuracy.
- For a live check, set `GEMINI_API_KEY` in ignored `.env.local` and run `npm run smoke:ai`. This sends one synthetic bakery request to Gemini, prints the returned candidates and checks their quotes and payment exclusion. It consumes provider quota.
- Override the default `gemini-3.1-flash-lite` with `GEMINI_MODEL` if needed. Configure the same server variables on deployment.


## Core implementation tasks

### Nithin S J — AI, frontend and integration

1. Build a server-only Gemini extractor with Zod validation. Preserve the line, quote, topic, proposed status and reason for every candidate. Represent a feature request and its ambiguous wording separately.
2. Use bakeryResult to build the evidence view while the backend is in progress. Support highlighting, inline edits, dismissal, draft storage, overwrite protection and copy controls.
3. Connect the real endpoint, prevent stale responses and reuse buildReview after each manual decision. Verify both output formats and mobile behaviour.

### Santhosh M — API, evidence verification and deployment

1. Accept unmodified text, preserve blank lines and reject invalid requests. Call the extractor, verify candidates and pass the verified result to buildReview.
2. Validate quote locations, dates, numbers and surrounding negations. Preserve guest checkout in “without login but include guest checkout”. Report why unsupported claims were rejected.
3. Handle malformed responses, timeouts and rate limits with one bounded retry for transient errors. Keep secrets server-side. Deploy and test two consecutive signed-out requests.

### Prabanjan V — Review logic, decisions and output generation

1. Implement buildReview as a pure function. Check all seven topics, surface missing decisions, distinguish conflicting quantities from schedule risks and separate coverage from readiness.
2. Generate the brief and checklist from supported work. Rank blocking questions ahead of scope risks and label choices as suggestions. Provide WhatsApp, email and plain text formatting.
3. Apply decisions without changing source evidence. When a user confirms pickup only, mark it as user supplied, update the brief and checklist and remove the resolved question. Test dismissals and corrections as well.
