# BriefReady Automated Evaluation Report

> Generated automatically by `scripts/evaluate.ts` at `2026-12-31T09:23:45.863Z`.

## 1. Dataset & Configuration

- **Dataset:** BriefReady Independent Blind Holdout Dataset (v1.0)
- **Path:** `evaluation_independent/independent_holdout.json`
- **SHA-256:** `48b1b4f4367589bdb91d9e27519c4c395b10bba35f0819e353ff9736e54fe0d6`
- **Model configured:** `gemini-3.1-flash-lite`
- **Prompt version:** `scope-3`
- **GEMINI_API_KEY configured:** `false`

Severity distribution — {"unknown":14}
Strict precision measures answer-key overlap. Independent semantic relevance requires reviewed judgments. Missing annotations are unscored.
Verdicts use lexical overlap and deterministic safety checks only. Reviewer labels are reported separately.
## 2. Engine Summary

### Engine: `local`

- Total: **14** | Executed: **14** | Pass: **0** | Partial: **8** | Fail: **5** | Execution errors: **0**
- Secondary evidence — 1/1
- Readiness labels — 12/14
- Repeated blocked claims — 0
- Annotated categories — {"confirmed":{"scored":true,"tp":29,"fp":6,"fn":11,"precision":0.8285714285714286,"recall":0.725,"f1":0.7733333333333333},"unclear":{"scored":true,"tp":6,"fp":1,"fn":10,"precision":0.8571428571428571,"recall":0.375,"f1":0.5217391304347825},"excluded":{"scored":true,"tp":8,"fp":0,"fn":0,"precision":1,"recall":1,"f1":1},"priorities":{"total":0,"correct":0,"scored":false}}
- Automated Missing (strict): P=11.6% (8/69), R=16.3% (8/49), F1=13.6%
- Automated Questions (top 7): P=12.9%, R=24.3%, F1=16.8%, Top-1=5/14 (35.7%)
- Evidence quotes: 50/50 (100.0%) | Lines: 50/50 (100.0%)
- Structured output valid: 14/14 (100.0%)
- Exact duplicates: 0/119 (0.0%)
- Latency (ms): avg=4.95, median=1.84, p95=31.06

| ID | Category | Verdict | Readiness | Domains | Missing (Auto) | Questions (Auto) | Quotes | Latency (ms) |
|---|---|---|---|---|---|---|---|---|
| HOLD-001 | Translation & Localization | partial_pass | not ready | General project · domain uncertain | P=20.0% R=25.0% | R=33.3% T1=yes | 1/1 | 31.06 |
| HOLD-002 | Podcast Production | partial_pass | conditional | General project · domain uncertain | P=0.0% R=0.0% | R=33.3% T1=yes | 6/6 | 14.03 |
| HOLD-003 | Architectural Visualization | fail | conditional | General project · domain uncertain | P=0.0% R=0.0% | R=0.0% T1=no | 1/1 | 2.69 |
| HOLD-004 | Cybersecurity Assessment | fail | not ready | General project · domain uncertain | P=0.0% R=0.0% | R=0.0% T1=no | 4/4 | 1.84 |
| HOLD-005 | CRM Migration | fail | conditional | General project · domain uncertain | P=0.0% R=0.0% | R=33.3% T1=no | 1/1 | 0.88 |
| HOLD-006 | Technical Documentation | partial_pass | conditional | General project · domain uncertain | P=20.0% R=33.3% | R=0.0% T1=no | 1/1 | 0.99 |
| HOLD-007 | Accessibility Auditing | fail | not ready | General project · domain uncertain | P=0.0% R=0.0% | R=0.0% T1=no | 3/3 | 2.39 |
| HOLD-008 | Email Marketing | partial_pass | not ready | Automation | P=0.0% R=0.0% | R=33.3% T1=yes | 3/3 | 2.49 |
| HOLD-009 | Product Photography | fail | conditional | General project · domain uncertain | P=0.0% R=0.0% | R=33.3% T1=no | 1/1 | 0.84 |
| HOLD-010 | Mixed Design & Development | partial_pass | not ready | General project · domain uncertain | P=22.2% R=50.0% | R=0.0% T1=no | 3/3 | 1.76 |
| HOLD-011 | Detailed Fixed-Price Ready Brief | unscored | ready | General project · domain uncertain | P=N/A R=N/A | R=N/A T1=no | 8/8 | 2.02 |
| HOLD-012 | Multiline Exclusions & Contradictions | partial_pass | not ready | General project · domain uncertain | P=25.0% R=25.0% | R=66.7% T1=yes | 11/11 | 5.39 |
| HOLD-013 | Legal / Non-Software Advisory Boundary | partial_pass | conditional | General project · domain uncertain | P=25.0% R=33.3% | R=0.0% T1=no | 1/1 | 1.31 |
| HOLD-014 | Multilingual / Typo & Quantity Range Preservation | partial_pass | not ready | Scheduling, Healthcare | P=33.3% R=50.0% | R=100.0% T1=yes | 6/6 | 1.56 |

## 3. Notes

- Confirmed, unclear, out-of-scope/excluded, per-item priorities, and explicit quote readiness are **unscored** where ground truth is absent in the dataset.
- Automated lexical metrics are a deterministic baseline; run with `--judgments <path>` to overlay hash-verified semantic adjudication.
