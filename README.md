# BriefReady

ARISTOS · Project scoping from client messages

## Start here

Use Node 24 and npm. Run `npm ci`, then `npm run check` and `npm run dev`. Open http://localhost:3000. No API key is needed for the fixtures. For live AI work, copy `.env.example` to `.env.local` and set the key locally. Never commit keys or expose them to the browser.

## Review the workspace

Choose Bakery site and press Analyze request. The app sends the text to Gemini only when you analyze it. Open an Out of scope quote and check the highlighted source. Resolve fulfilment with “Pickup only”, then open Draft brief and Questions to inspect the change. Try Portfolio for a detailed brief, or Online store for conflicting counts. All samples use the same endpoint as pasted text.

The current browser keeps one draft, including source, analysis and decisions, in local storage. New brief clears it. Avoid sensitive client details, especially on shared devices. Users choose what to copy. The app sends no client messages.

For the production build use `npm run build` followed by `npm start`. For browser tests, start the app, then run `npm run test:workspace` in another terminal with Chrome installed. Override `BRIEFREADY_URL` or `BROWSER_CHANNEL` if needed. The test uses isolated browser contexts and simulated API responses, including a service outage. See [workspace test results and roadmap](docs/workspace.md) and [live Gemini evidence](docs/gemini-benchmark.md).

## Team integration

Prabanjan’s review and export engine from `ab1b5b8` is integrated. The API uses `lib/rules/index.ts` and the editor replays decisions through that same function. `lib/workspace/review.ts` maps its results to visible rows. `lib/outputs/index.ts` supplies the brief, checklist and question formats. See [Prabanjan’s module notes](docs/PRABANJAN.md) for the annotated benchmark and decision API.

Santhosh’s backend from `e74b96e` handles request validation, per-process request limits, provider retries, source verification and domain analysis. The API uses `reconcile` and `integratedReview` to preserve evidence and send domain follow-ups through the editable review engine. The audit shows the original analysis and available usage figures. Partial and local results require further review before quoting. Local review runs in the browser. Reply matching sends the reply and scope to Gemini only when requested.

With the server running, use `npm run test:integrated` to submit the 15 synthetic requests to the live API. Set `BRIEFREADY_URL` to override the default http://127.0.0.1:3210. This consumes Gemini quota. The runner records responses in an ignored JSON file and checks source spans and browser replay. Run `node --import tsx scripts/score-ai.mjs <filename>` to score the saved responses. The greeting should return HTTP 422. The evaluation reports imported from the backend branch describe earlier builds.

For a demo, analyze the bakery example, inspect the payment exclusion in Audit, then open Questions and choose Review client reply. Try “Pickup only. Our budget is ₹25,000. Launch by 19 March 2027.” Approve the matches and check the brief. For a second example, compare conflicting page totals and confirm that neither reaches the checklist until resolved.

Run `npm run demo:review -- 6` for the offline conflict example. `npm test` runs the rules, integration, contract and AI tests. The browser suite also checks rejection of stale edits and copy fallback.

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
