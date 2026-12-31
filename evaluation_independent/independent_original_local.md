# BriefReady Automated Evaluation Report

> Generated automatically by `scripts/evaluate.ts` at `2026-12-31T08:46:55.891Z`.

## 1. Dataset & Configuration

- **Dataset:** BriefReady Vague Client Messages Test Dataset (v1.0)
- **Path:** `D:/briefready_test_cases.json`
- **SHA-256:** `c92143e8d086c35ed606ec5e5778bc521e33bf273cc77b2136c99ea26d869119`
- **Model configured:** `gemini-3.1-flash-lite`
- **Prompt version:** `scope-3`
- **GEMINI_API_KEY configured:** `false`

Severity distribution — {"critical":4,"high":7,"medium-high":1}
Strict precision measures answer-key overlap. Independent semantic relevance requires reviewed judgments. Missing annotations are unscored.
## 2. Engine Summary

### Engine: `local`

- Total: **12** | Executed: **12** | Pass: **0** | Partial: **7** | Fail: **5** | Execution errors: **0**
- Readiness labels — unscored
- Repeated blocked claims — 0
- Annotated categories — {"confirmed":{"scored":false},"unclear":{"scored":false},"excluded":{"scored":false},"priorities":{"total":0,"correct":0,"scored":false}}
- Automated Missing (strict): P=9.3% (8/86), R=16.7% (8/48), F1=11.9%
- Automated Questions (top 7): P=9.0%, R=19.4%, F1=12.3%, Top-1=3/12 (25.0%)
- Evidence quotes: 55/55 (100.0%) | Lines: 55/55 (100.0%)
- Structured output valid: 12/12 (100.0%)
- Exact duplicates: 0/146 (0.0%)
- Latency (ms): avg=5.15, median=2.7, p95=19.51

| ID | Category | Verdict | Readiness | Domains | Missing (Auto) | Questions (Auto) | Quotes | Latency (ms) |
|---|---|---|---|---|---|---|---|---|
| TC-001 | Web Development | fail | conditional | Two-sided marketplace, Scheduling, Website | P=0.0% R=0.0% | R=0.0% T1=no | 4/4 | 19.51 |
| TC-002 | UI/UX Design | partial_pass | not ready | SaaS, Analytics dashboard | P=7.7% R=25.0% | R=33.3% T1=yes | 7/7 | 7.47 |
| TC-003 | Mobile App Development | fail | not ready | Fitness, Mobile application | P=0.0% R=0.0% | R=0.0% T1=no | 8/8 | 13.47 |
| TC-004 | Branding & Graphic Design | partial_pass | not ready | General project · domain uncertain | P=16.7% R=25.0% | R=33.3% T1=no | 7/7 | 2.7 |
| TC-005 | Copywriting & Content | partial_pass | conditional | General project · domain uncertain | P=0.0% R=0.0% | R=33.3% T1=yes | 4/4 | 1.24 |
| TC-006 | Video Editing & Motion Graphics | partial_pass | conditional | General project · domain uncertain | P=0.0% R=0.0% | R=33.3% T1=no | 5/5 | 2.95 |
| TC-007 | Social Media Management | fail | ready | General project · domain uncertain | P=0.0% R=0.0% | R=0.0% T1=no | 3/3 | 1.16 |
| TC-008 | E-commerce Setup | partial_pass | conditional | Payment-enabled, E-commerce | P=30.0% R=75.0% | R=66.7% T1=yes | 4/4 | 2.22 |
| TC-009 | Data Analytics & Automation | partial_pass | conditional | Analytics dashboard, Automation | P=12.5% R=25.0% | R=0.0% T1=no | 2/2 | 2.01 |
| TC-010 | AI & Chatbot Integration | fail | conditional | AI, Website | P=0.0% R=0.0% | R=0.0% T1=no | 6/6 | 3.78 |
| TC-011 | Software Maintenance & Bug Fixing | partial_pass | not ready | General project · domain uncertain | P=40.0% R=50.0% | R=33.3% T1=no | 3/3 | 3.93 |
| TC-012 | Presentation & Pitch Deck Design | fail | not ready | General project · domain uncertain | P=0.0% R=0.0% | R=0.0% T1=no | 2/2 | 1.35 |

## 3. Notes

- Confirmed, unclear, out-of-scope/excluded, per-item priorities, and explicit quote readiness are **unscored** where ground truth is absent in the dataset.
- Automated lexical metrics are a deterministic baseline; run with `--judgments <path>` to overlay hash-verified semantic adjudication.
