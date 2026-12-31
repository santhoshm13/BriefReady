# BriefReady Automated Evaluation Report

> Generated automatically by `scripts/evaluate.ts` at `2026-12-31T08:46:57.001Z`.

## 1. Dataset & Configuration

- **Dataset:** BriefReady Independent Blind Holdout Dataset (v1.0)
- **Path:** `evaluation_independent/independent_holdout.json`
- **SHA-256:** `48b1b4f4367589bdb91d9e27519c4c395b10bba35f0819e353ff9736e54fe0d6`
- **Model configured:** `gemini-3.1-flash-lite`
- **Prompt version:** `scope-3`
- **GEMINI_API_KEY configured:** `false`

Severity distribution — {"unknown":14}
Strict precision measures answer-key overlap. Independent semantic relevance requires reviewed judgments. Missing annotations are unscored.
## 2. Engine Summary

### Engine: `local`

- Total: **14** | Executed: **14** | Pass: **0** | Partial: **6** | Fail: **8** | Execution errors: **0**
- Readiness labels — 11/14
- Repeated blocked claims — 0
- Annotated categories — {"confirmed":{"scored":true,"tp":26,"fp":19,"fn":14,"precision":0.5777777777777777,"recall":0.65,"f1":0.6117647058823529},"unclear":{"scored":true,"tp":5,"fp":5,"fn":11,"precision":0.5,"recall":0.3125,"f1":0.38461538461538464},"excluded":{"scored":true,"tp":3,"fp":0,"fn":5,"precision":1,"recall":0.375,"f1":0.5454545454545454},"priorities":{"total":0,"correct":0,"scored":false}}
- Automated Missing (strict): P=7.7% (6/78), R=12.2% (6/49), F1=9.4%
- Automated Questions (top 7): P=7.5%, R=16.2%, F1=10.3%, Top-1=2/14 (14.3%)
- Evidence quotes: 58/58 (100.0%) | Lines: 58/58 (100.0%)
- Structured output valid: 14/14 (100.0%)
- Exact duplicates: 2/136 (1.5%)
- Latency (ms): avg=7.64, median=3.16, p95=41.93

| ID | Category | Verdict | Readiness | Domains | Missing (Auto) | Questions (Auto) | Quotes | Latency (ms) |
|---|---|---|---|---|---|---|---|---|
| HOLD-001 | Translation & Localization | fail | not ready | General project · domain uncertain | P=0.0% R=0.0% | R=0.0% T1=no | 4/4 | 41.93 |
| HOLD-002 | Podcast Production | fail | not ready | General project · domain uncertain | P=0.0% R=0.0% | R=0.0% T1=no | 4/4 | 17.89 |
| HOLD-003 | Architectural Visualization | partial_pass | conditional | General project · domain uncertain | P=20.0% R=25.0% | R=33.3% T1=no | 3/3 | 11.3 |
| HOLD-004 | Cybersecurity Assessment | fail | not ready | API / backend | P=0.0% R=0.0% | R=0.0% T1=no | 3/3 | 8.89 |
| HOLD-005 | CRM Migration | fail | not ready | General project · domain uncertain | P=0.0% R=0.0% | R=0.0% T1=no | 0/0 | 1.82 |
| HOLD-006 | Technical Documentation | fail | conditional | API / backend | P=0.0% R=0.0% | R=0.0% T1=no | 3/3 | 2.52 |
| HOLD-007 | Accessibility Auditing | fail | not ready | Website | P=0.0% R=0.0% | R=0.0% T1=no | 2/2 | 1.89 |
| HOLD-008 | Email Marketing | partial_pass | not ready | Automation | P=0.0% R=0.0% | R=33.3% T1=yes | 3/3 | 1.78 |
| HOLD-009 | Product Photography | fail | conditional | E-commerce | P=0.0% R=0.0% | R=0.0% T1=no | 2/2 | 4.32 |
| HOLD-010 | Mixed Design & Development | partial_pass | not ready | General project · domain uncertain | P=12.5% R=25.0% | R=0.0% T1=no | 4/4 | 4.81 |
| HOLD-011 | Detailed Fixed-Price Ready Brief | fail | not ready | General project · domain uncertain | P=0.0% R=N/A | R=N/A T1=no | 8/8 | 3.8 |
| HOLD-012 | Multiline Exclusions & Contradictions | partial_pass | not ready | General project · domain uncertain | P=25.0% R=25.0% | R=66.7% T1=yes | 11/11 | 3.16 |
| HOLD-013 | Legal / Non-Software Advisory Boundary | partial_pass | conditional | SaaS | P=16.7% R=33.3% | R=0.0% T1=no | 4/4 | 0.64 |
| HOLD-014 | Multilingual / Typo & Quantity Range Preservation | partial_pass | not ready | Scheduling, Healthcare | P=28.6% R=50.0% | R=100.0% T1=no | 7/7 | 2.26 |

## 3. Notes

- Confirmed, unclear, out-of-scope/excluded, per-item priorities, and explicit quote readiness are **unscored** where ground truth is absent in the dataset.
- Automated lexical metrics are a deterministic baseline; run with `--judgments <path>` to overlay hash-verified semantic adjudication.
