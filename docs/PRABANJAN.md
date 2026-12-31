# BriefReady | Prabanjan V

## Try the review engine

Use the team repository on `feature/backend-logic` with npm and its checked-in lockfile. Node 22.20 was used locally. The team starter recommends Node 24.

```sh
npm ci
npm run demo:review
npm run check
npm run build
```

The demo uses annotated findings from case 2. It shows the bakery checklist, the effect of confirming pickup, and the remaining WhatsApp questions. Run `npm run demo:review -- 1` for a vague website request, `-- 6` for contradictory page counts or `-- 15` for a complete brief. These inputs are offline. No API key is needed. The team starter page is separate from this command-line demonstration.

## Using the module in the API and the editor

```ts
import type { VerificationResult } from "@/lib/contracts";
import { buildReview, updateDecision } from "@/lib/rules";
import { formatBrief, formatQuestions } from "@/lib/outputs";

export function clarify(verified: VerificationResult, findingId: string, answer: string) {
  const initial = buildReview(verified, []);
  const decisions = updateDecision(initial.decisions, findingId, {
    findingId, action: "confirm", answer
  });
  const review = buildReview(verified, decisions);
  return {
    review,
    brief: formatBrief(review, "markdown"),
    message: formatQuestions(review.questions, "whatsapp")
  };
}
```

The API returns `buildReview(verified, [])`. The client can reuse the same function after each edit. Keep the unmodified verification result with the draft. For subsequent edits, pass the current decisions to `updateDecision`, then rebuild from the original verification result. Use `{findingId, action: "dismiss"}` for an irrelevant item and `null` to undo. Start a fresh decision list for a different request. Never feed a previous review back as evidence.

The return type `Review` extends the team's `AnalysisResult`. The extra fields are available through `import type { Review } from "@/lib/rules"`. No shared contract or UI changes are required for the base result. An integration that strips unknown properties should preserve the additional fields or rebuild from verified data.

| Task | Behaviour |
| --- | --- |
| Seven dimensions | `dimensions` covers deliverables, features, content, timeline, budget, roles and acceptance. A dimension can be confirmed, partial, ambiguous or missing. Check its agreed, excluded, pending and dismissed fields before displaying any work as agreed. |
| Missing decisions | Missing findings have null quotes, lines and offsets. Follow-ups include website hosting, copy when only photos are supplied, design revisions and order fulfilment. Logos get brand and variant questions. |
| Conflicts | Competing page, screen or revision counts, dates, budgets and matching include/exclude claims are held out of agreed work. `conflicts[].relatedIds` points to the evidence. A compressed schedule with complex features triggers a separate feasibility question. |
| Readiness | `coverage` counts distinct topics mentioned in verified source material, including exclusions. `readiness.resolved` counts settled topics including explicit dismissals. Quoting requires an agreed deliverable and zero open blockers. Optional risks may remain. |
| Client replies | `questions` holds up to seven prompts with blockers first. `remainingQuestions` holds the rest. Both lists affect readiness. Use `findingId` when applying a reply. Suggestions need explicit confirmation. Ask for a value when the choice is Other, a fixed cap or a date placeholder. |
| Brief and tasks | Agreements, unresolved items and exclusions have separate representations. Only deliverables, features and explicit builder deployment work enter the checklist. Copy a plain or Markdown brief, or format plain, WhatsApp, Slack or email questions. No messages are sent. |
| Edits | User answers carry a separate origin. Edits can clear conflicts or remove dependent tasks. The original quotations, offsets and blocked reasons remain available for inspection. |

### Explaining a quote decision

Use `quoteGuidance.summary` for the overall decision. Each entry in `quoteGuidance.steps` pairs a blocker with its topic, reason, question and finding ID. The list includes questions beyond the first seven. The existing `readiness` fields still work unchanged. The demo prints the reasons after each sample review.

Confirmed online payments can trigger a provider question. Choosing delivery can open coverage and fee questions. Switching to pickup only removes those follow-ups and their answers. The engine checks who is responsible for hosting and whether photos and written copy have separate owners. These English-language rules depend on the verifier separating features, responsibilities and exclusions.

## Evaluation on 31 December 2026

Run `npm test` and look for “Annotated rules benchmark”. The team suite has 2 contract checks, 15 annotated scenarios and 28 focused regression tests. Each scenario runs twice to check deterministic results. The original PDF records the earlier 39-test run, before the six dependency and readiness regression tests were added.

| Measurement | Local result |
| --- | --- |
| Supplied cases passing | 15 / 15 |
| Exact fixture references on the stated source line | 50 / 50 |
| Expected tasks present | 26 / 26 |
| Unexpected checklist entries | 0 / 26 |
| Excluded items entering the checklist | 0 / 5 |

The harness locates the supplied quotes and passes hand-labelled findings to the engine. It compares entire checklists against separately specified expected tasks. These figures measure this rules layer on the supplied examples. Live extraction accuracy, verifier accuracy and user feedback require separate evaluation.

The regression tests exposed a stale pickup decision when ordering was dismissed and a page-specific label on a logo brief. Both cases now pass. Other checks include unsafe promotions, original-source isolation, empty evidence, conflicting facts, queue refills, repeated quotes and edits.

## Boundaries and next checks

The verifier must supply unique IDs and validated, atomic English claims with trustworthy evidence. Pattern matching cannot reliably distinguish every milestone, currency, paraphrase or compound statement. An explicit user answer is a human decision and requires human review. The schedule warning is a heuristic. A project marked ready to quote still needs a freelancer's estimate.

1. Wire the API and editor to the same review function. Run cases 2, 6 and 15 through a signed-out browser and compare copied text after editing and reloading.
2. Run the full set through the deployed verifier. Record provider, revision, failed requests and actual task differences separately.
3. Observe two first-time users identifying exclusions, correcting fulfilment and copying questions. Record completion, difficulty and one change to retest.

Codex assisted with implementation, regression tests, evaluation and documentation. This module uses TypeScript and the existing test runner. It introduces no runtime dependencies, network calls or storage.
