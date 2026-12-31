# BriefReady Automated Evaluation Report

> Generated automatically by `scripts/evaluate.ts` at `2026-12-31T08:46:57.952Z`.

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

### Engine: `ai`

- Total: **12** | Executed: **0** | Pass: **0** | Partial: **0** | Fail: **0** | Execution errors: **12**
- Errors: MISSING_KEY (HTTP 503) × 12

| ID | Category | Verdict | Readiness | Domains | Missing (Auto) | Questions (Auto) | Quotes | Latency (ms) |
|---|---|---|---|---|---|---|---|---|
| TC-001 | Web Development | execution_error | - | - | - | - | - | 53.83 |
| TC-002 | UI/UX Design | execution_error | - | - | - | - | - | 2.93 |
| TC-003 | Mobile App Development | execution_error | - | - | - | - | - | 4.28 |
| TC-004 | Branding & Graphic Design | execution_error | - | - | - | - | - | 2.47 |
| TC-005 | Copywriting & Content | execution_error | - | - | - | - | - | 2.81 |
| TC-006 | Video Editing & Motion Graphics | execution_error | - | - | - | - | - | 3.34 |
| TC-007 | Social Media Management | execution_error | - | - | - | - | - | 1.85 |
| TC-008 | E-commerce Setup | execution_error | - | - | - | - | - | 2.94 |
| TC-009 | Data Analytics & Automation | execution_error | - | - | - | - | - | 2.65 |
| TC-010 | AI & Chatbot Integration | execution_error | - | - | - | - | - | 1.93 |
| TC-011 | Software Maintenance & Bug Fixing | execution_error | - | - | - | - | - | 1.3 |
| TC-012 | Presentation & Pitch Deck Design | execution_error | - | - | - | - | - | 1.57 |

## 3. Notes

- Confirmed, unclear, out-of-scope/excluded, per-item priorities, and explicit quote readiness are **unscored** where ground truth is absent in the dataset.
- Automated lexical metrics are a deterministic baseline; run with `--judgments <path>` to overlay hash-verified semantic adjudication.
