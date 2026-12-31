# BriefReady Automated Evaluation Report

> Generated automatically by `scripts/evaluate.ts` at `2026-12-31T08:46:56.508Z`.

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

### Engine: `local`

- Total: **16** | Executed: **16** | Pass: **0** | Partial: **1** | Fail: **1** | Execution errors: **0**
- Readiness labels — 7/7
- Repeated blocked claims — 0
- Annotated categories — {"confirmed":{"scored":true,"tp":15,"fp":2,"fn":1,"precision":0.8823529411764706,"recall":0.9375,"f1":0.9090909090909091},"unclear":{"scored":true,"tp":5,"fp":2,"fn":0,"precision":0.7142857142857143,"recall":1,"f1":0.8333333333333333},"excluded":{"scored":true,"tp":3,"fp":0,"fn":0,"precision":1,"recall":1,"f1":1},"priorities":{"total":1,"correct":1,"scored":true}}
- Automated Missing (strict): P=29.2% (7/24), R=100.0% (7/7), F1=45.2%
- Automated Questions (top 7): P=40.0%, R=100.0%, F1=57.1%, Top-1=1/1 (100.0%)
- Evidence quotes: 33/33 (100.0%) | Lines: 33/33 (100.0%)
- Structured output valid: 16/16 (100.0%)
- Exact duplicates: 1/123 (0.8%)
- Latency (ms): avg=2.21, median=0.7, p95=20.44

| ID | Category | Verdict | Readiness | Domains | Missing (Auto) | Questions (Auto) | Quotes | Latency (ms) |
|---|---|---|---|---|---|---|---|---|
| DEV01 | - | unscored | ready | General project · domain uncertain | P=N/A R=N/A | R=N/A T1=no | 7/7 | 20.44 |
| DEV02 | - | unscored | conditional | General project · domain uncertain | P=N/A R=N/A | R=N/A T1=no | 2/2 | 3.79 |
| DEV03 | - | partial_pass | not ready | General project · domain uncertain | P=40.0% R=100.0% | R=100.0% T1=yes | 2/2 | 1.87 |
| DEV04 | - | unscored | not ready | Website | P=N/A R=N/A | R=N/A T1=no | 4/4 | 0.93 |
| DEV05 | - | unscored | not ready | General project · domain uncertain | P=N/A R=N/A | R=N/A T1=no | 3/3 | 1.34 |
| DEV06 | - | unscored | not ready | General project · domain uncertain | P=N/A R=N/A | R=N/A T1=no | 2/2 | 0.7 |
| DEV07 | - | unscored | not ready | Analytics dashboard | P=N/A R=N/A | R=N/A T1=no | 2/2 | 0.87 |
| DEV08 | - | unscored | ready | General project · domain uncertain | P=N/A R=N/A | R=N/A T1=no | 1/1 | 0.53 |
| DEV09 | - | unscored | not ready | General project · domain uncertain | P=N/A R=N/A | R=N/A T1=no | 1/1 | 0.64 |
| DEV10 | - | fail | not ready | General project · domain uncertain | P=N/A R=N/A | R=N/A T1=no | 0/0 | 0.39 |
| DEV11 | - | unscored | not ready | General project · domain uncertain | P=N/A R=N/A | R=N/A T1=no | 2/2 | 0.61 |
| DEV12 | - | unscored | conditional | General project · domain uncertain | P=50.0% R=100.0% | R=N/A T1=no | 1/1 | 0.55 |
| DEV13 | - | unscored | conditional | General project · domain uncertain | P=20.0% R=100.0% | R=N/A T1=no | 2/2 | 0.96 |
| DEV14 | - | unscored | not ready | General project · domain uncertain | P=20.0% R=100.0% | R=N/A T1=no | 1/1 | 0.76 |
| DEV15 | - | unscored | not ready | General project · domain uncertain | P=N/A R=N/A | R=N/A T1=no | 2/2 | 0.59 |
| DEV16 | - | unscored | not ready | Analytics dashboard | P=N/A R=N/A | R=N/A T1=no | 1/1 | 0.45 |

## 3. Notes

- Confirmed, unclear, out-of-scope/excluded, per-item priorities, and explicit quote readiness are **unscored** where ground truth is absent in the dataset.
- Automated lexical metrics are a deterministic baseline; run with `--judgments <path>` to overlay hash-verified semantic adjudication.
