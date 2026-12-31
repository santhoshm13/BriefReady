# BriefReady backend repair

The production build and its TypeScript stage completed. No application tests, model calls or evaluations were run for this repair. Existing evaluation_report.md and evaluation_results.json are historical. There are no new accuracy, latency or cost measurements.

## Changes

- lib/analysis/intent.ts separates the requested service, product references and pricing evidence using original text offsets. lib/analysis/local.ts uses clause spans, request verbs, coordination and explicit local offsets. It removes the old 100-candidate cutoff. Requests still have a 10,000 character limit.
- lib/verifier/index.ts handles source positions, ambiguity, repeated evidence, polarity and rejection deduplication. lib/verifier/support.ts checks whether the proposed interpretation changes material wording, actions, quantities or responsibility. Unsupported interpretations are blocked or held for clarification. These are conservative rules, not proof of semantic entailment.
- lib/ai/prompt.ts and schema.ts request structured action, actor, object and support assessments in the existing Gemini call. lib/contracts.ts adds optional provenance. lib/ai/extract.ts accepts cancellation and reports provider usage if available. Optional GEMINI_INPUT_USD_PER_MILLION and GEMINI_OUTPUT_USD_PER_MILLION enable a simple estimate for the configured model. Cached pricing and tier changes are not inferred.
- lib/analysis/context.ts and decisions.ts select questions from service and domain evidence. lib/analysis/review.ts assembles priorities, commercial outcomes, readiness, evidence and the checklist. app/page.tsx distinguishes partial analysis and reduced local coverage.
- lib/verifier/api.ts limits each process to 12 requests per minute per Vercel forwarding identity or a shared 60 requests per minute without one. These counters reset on cold start and are not distributed. Aborting an SDK call cannot guarantee upstream processing or billing stops.
- scripts/evaluate.ts uses exact two-thirds question recall, derives severity counts, tracks blocked duplicates and separates strict answer-key matching from independent review. Missing labels remain unscored. New outputs default to evaluation_repair_results.json and evaluation_repair_report.md. Use separate output filenames for each run.

## Historical cases and pending checks

All entries below refer to historical local results. Current behavior and remaining error rates are unmeasured.

| Case | Previous | What to check |
|---|---|---|
| 001 | Partial | Marketplace boundary and provider responsibilities |
| 002 | Fail | Redesign, reference direction and handoff |
| 003 | Fail | Fitness, quote intent and substring collision |
| 004 | Partial | Print deliverables and relative deadline |
| 005 | Fail | Copywriting versus website development |
| 006 | Fail | Source footage and deliverable duration |
| 007 | Fail | Social channel and posting cadence |
| 008 | Partial | Import, theme, tax and delivery |
| 009 | Partial | Data cleanup and automation |
| 010 | Partial | Escalation, scheduling, repeated quotes and cost |
| 011 | Fail | Existing defects and access before estimates |
| 012 | Fail | Presentation scope versus rate enquiry |

## Optional commands for independent testing

Run from the BriefReady folder with Node 24. The AI command sends the selected dataset to Gemini and requires a server key. Only use material approved for the provider.

    node --conditions=react-server --import tsx --test tests/*.test.mjs tests/api/*.test.mjs
    node --conditions=react-server --import tsx scripts/evaluate.ts --mode local --dataset D:/briefready_test_cases.json
    node --conditions=react-server --import tsx scripts/evaluate.ts --mode local --dataset tests/eval/extended-development.json --out-json extended-local.json --out-md extended-local.md
    node --env-file-if-exists=.env.local --conditions=react-server --import tsx scripts/evaluate.ts --mode ai --dataset D:/briefready_test_cases.json --out-json repaired-ai.json --out-md repaired-ai.md

The extended file is a development set. Use --dataset with a separate independently authored file for a blind holdout. Semantic scores require fresh independent --judgments matching the output hashes. Question and requirement text matching without these judgments is lexical. Additional expected_intent and evidence annotations in the development file are for manual inspection. The original dataset does not establish generalization.

Local rules still have limited coverage of unfamiliar language, implicit relationships, complex corrections and conflicting constraints. The meaning of a genuine quote may remain ambiguous. Check the linked source before committing to a price.
