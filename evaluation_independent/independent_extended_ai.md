# BriefReady Automated Evaluation Report

> Generated automatically by `scripts/evaluate.ts` at `2026-12-31T08:46:58.886Z`.

## 1. Dataset & Configuration

- **Dataset:** BriefReady development annotations (v1.0)
- **Path:** `tests/eval/extended-development.json`
- **SHA-256:** `7880b2a9595fe725d150fd646bcf350362a9119ec1720d729f9675f5f8d716cc`
- **Model configured:** `gemini-3.1-flash-lite`
- **Prompt version:** `scope-3`
- **GEMINI_API_KEY configured:** `false`

Severity distribution — {"unknown":16}
Strict precision measures answer-key overlap. Independent semantic relevance requires reviewed judgments. Missing annotations are unscored.
## 2. Engine Summary

### Engine: `ai`

- Total: **16** | Executed: **0** | Pass: **0** | Partial: **0** | Fail: **0** | Execution errors: **16**
- Errors: MISSING_KEY (HTTP 503) × 16

| ID | Category | Verdict | Readiness | Domains | Missing (Auto) | Questions (Auto) | Quotes | Latency (ms) |
|---|---|---|---|---|---|---|---|---|
| DEV01 | - | execution_error | - | - | - | - | - | 38.61 |
| DEV02 | - | execution_error | - | - | - | - | - | 2.64 |
| DEV03 | - | execution_error | - | - | - | - | - | 4.55 |
| DEV04 | - | execution_error | - | - | - | - | - | 4.21 |
| DEV05 | - | execution_error | - | - | - | - | - | 4.65 |
| DEV06 | - | execution_error | - | - | - | - | - | 6.07 |
| DEV07 | - | execution_error | - | - | - | - | - | 3.02 |
| DEV08 | - | execution_error | - | - | - | - | - | 2.61 |
| DEV09 | - | execution_error | - | - | - | - | - | 3.9 |
| DEV10 | - | execution_error | - | - | - | - | - | 4.58 |
| DEV11 | - | execution_error | - | - | - | - | - | 2.35 |
| DEV12 | - | execution_error | - | - | - | - | - | 4.77 |
| DEV13 | - | execution_error | - | - | - | - | - | 1.94 |
| DEV14 | - | execution_error | - | - | - | - | - | 1.73 |
| DEV15 | - | execution_error | - | - | - | - | - | 0.45 |
| DEV16 | - | execution_error | - | - | - | - | - | 0.32 |

## 3. Notes

- Confirmed, unclear, out-of-scope/excluded, per-item priorities, and explicit quote readiness are **unscored** where ground truth is absent in the dataset.
- Automated lexical metrics are a deterministic baseline; run with `--judgments <path>` to overlay hash-verified semantic adjudication.
