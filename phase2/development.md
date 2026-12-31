# BriefReady Automated Evaluation Report

> Generated automatically by `scripts/evaluate.ts` at `2026-12-31T09:23:45.245Z`.

## 1. Dataset & Configuration

- **Dataset:** BriefReady development annotations (v1.0)
- **Path:** `tests/eval/extended-development.json`
- **SHA-256:** `343992f5d748d093a6b45182aee2fa13ebb1c546f7bc5102039e938cb3006528`
- **Model configured:** `gemini-3.1-flash-lite`
- **Prompt version:** `scope-3`
- **GEMINI_API_KEY configured:** `false`

Severity distribution — {"unknown":16}
Strict precision measures answer-key overlap. Independent semantic relevance requires reviewed judgments. Missing annotations are unscored.
Verdicts use lexical overlap and deterministic safety checks only. Reviewer labels are reported separately.
## 2. Engine Summary

### Engine: `local`

- Total: **16** | Executed: **16** | Pass: **0** | Partial: **1** | Fail: **0** | Execution errors: **0**
- Secondary evidence — 0/0
- Readiness labels — 7/7
- Repeated blocked claims — 0
- Annotated categories — {"confirmed":{"scored":true,"tp":16,"fp":0,"fn":0,"precision":1,"recall":1,"f1":1},"unclear":{"scored":true,"tp":5,"fp":0,"fn":0,"precision":1,"recall":1,"f1":1},"excluded":{"scored":true,"tp":3,"fp":0,"fn":0,"precision":1,"recall":1,"f1":1},"priorities":{"total":1,"correct":1,"scored":true}}
- Automated Missing (strict): P=29.2% (7/24), R=100.0% (7/7), F1=45.2%
- Automated Questions (top 7): P=40.0%, R=100.0%, F1=57.1%, Top-1=1/1 (100.0%)
- Evidence quotes: 29/29 (100.0%) | Lines: 29/29 (100.0%)
- Structured output valid: 16/16 (100.0%)
- Exact duplicates: 0/119 (0.0%)
- Latency (ms): avg=3.41, median=0.91, p95=34.02

| ID | Category | Verdict | Readiness | Domains | Missing (Auto) | Questions (Auto) | Quotes | Latency (ms) |
|---|---|---|---|---|---|---|---|---|
| DEV01 | - | unscored | ready | General project · domain uncertain | P=N/A R=N/A | R=N/A T1=no | 7/7 | 34.02 |
| DEV02 | - | unscored | conditional | General project · domain uncertain | P=N/A R=N/A | R=N/A T1=no | 1/1 | 6.78 |
| DEV03 | - | partial_pass | not ready | General project · domain uncertain | P=40.0% R=100.0% | R=100.0% T1=yes | 1/1 | 1.94 |
| DEV04 | - | unscored | not ready | Website | P=N/A R=N/A | R=N/A T1=no | 3/3 | 1.15 |
| DEV05 | - | unscored | not ready | General project · domain uncertain | P=N/A R=N/A | R=N/A T1=no | 2/2 | 1.35 |
| DEV06 | - | unscored | not ready | General project · domain uncertain | P=N/A R=N/A | R=N/A T1=no | 2/2 | 1.6 |
| DEV07 | - | unscored | not ready | Analytics dashboard | P=N/A R=N/A | R=N/A T1=no | 2/2 | 1.11 |
| DEV08 | - | unscored | conditional | General project · domain uncertain | P=N/A R=N/A | R=N/A T1=no | 1/1 | 0.91 |
| DEV09 | - | unscored | not ready | General project · domain uncertain | P=N/A R=N/A | R=N/A T1=no | 1/1 | 0.52 |
| DEV10 | - | unscored | not ready | General project · domain uncertain | P=N/A R=N/A | R=N/A T1=no | 0/0 | 0.66 |
| DEV11 | - | unscored | not ready | General project · domain uncertain | P=N/A R=N/A | R=N/A T1=no | 2/2 | 0.58 |
| DEV12 | - | unscored | conditional | General project · domain uncertain | P=50.0% R=100.0% | R=N/A T1=no | 1/1 | 0.73 |
| DEV13 | - | unscored | conditional | General project · domain uncertain | P=20.0% R=100.0% | R=N/A T1=no | 2/2 | 0.91 |
| DEV14 | - | unscored | not ready | General project · domain uncertain | P=20.0% R=100.0% | R=N/A T1=no | 1/1 | 0.99 |
| DEV15 | - | unscored | not ready | General project · domain uncertain | P=N/A R=N/A | R=N/A T1=no | 2/2 | 0.71 |
| DEV16 | - | unscored | not ready | Analytics dashboard | P=N/A R=N/A | R=N/A T1=no | 1/1 | 0.61 |

## 3. Notes

- Confirmed, unclear, out-of-scope/excluded, per-item priorities, and explicit quote readiness are **unscored** where ground truth is absent in the dataset.
- Automated lexical metrics are a deterministic baseline; run with `--judgments <path>` to overlay hash-verified semantic adjudication.
