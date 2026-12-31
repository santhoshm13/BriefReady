# BriefReady handoff for Nithin S J

## Start here in a new chat

> Read notes.md and AGENTS.md in the BriefReady repository. Check git status and the current branch before editing. Continue from the integrated feature/ai-frontend branch. Keep the existing work intact. Do not deploy or submit anything unless I ask.

- Repository folder on this PC is `D:\MEET AND HAACK\briefready`. The parent folder contains the hackathon materials.
- [GitHub branch](https://github.com/santhoshm13/BriefReady/tree/feature/ai-frontend) · [validated merge 9a362cd](https://github.com/santhoshm13/BriefReady/commit/9a362cd5f814010ea7d0a79603af376537f43d5f). The local and remote commit IDs matched after the push. This handoff was added afterward.
- The merge combines Nithin’s Phases 1–3 (`94f6477`) and Santhosh’s backend (`e74b96e`). Main was unchanged. A separate Prabanjan commit `bd41df6` overlaps the current reply workflow and was not merged. Compare it before considering any additional changes.
- **No deployment requested.** The app was tested locally. Do not assume a preview is running, a public URL exists or the final form was submitted.

## Project and ownership

Team ARISTOS reached the MeetAndHack Round 2 final. Nithin owns Gemini, frontend, integration and the review logic previously assigned to Prabanjan, who left. Santhosh contributed the API, verifier and analysis engine. Balaji is unavailable. Confirm registered names separately for submission.

BriefReady helps freelancers turn a client message into a verified scope, prioritized questions, a brief and a checklist. The seven topics are deliverables, features, content, timeline, budget, roles and acceptance. Coverage measures topics mentioned. Quote readiness depends on unresolved decisions and evidence quality.

| Completed work | Where to look |
|---|---|
| Gemini structured extraction, prompt examples, validation and guardrails | `lib/ai/`, `lib/contracts.ts` |
| Request validation, bounded retries, usage reporting, quote offsets, exclusions and source reconciliation | `app/api/analyze/route.ts`, `lib/verifier/`, `lib/analysis/` |
| Shared review, dependencies, conflict handling, question queue, readiness and export formats | `lib/workspace/integrated.ts`, `lib/rules/`, `lib/outputs/` |
| Client reply matching, evidence checks and individual approval or rejection | `app/api/reply/route.ts`, `lib/workspace/reply.ts`, `components/reply.tsx` |
| Audit, mobile UI, undo, cancellation and draft recovery | `components/workspace.tsx`, `components/audit.tsx`, `app/globals.css` |

Preserve the original verified findings and their IDs. The server and browser use the same review rules. Edits replay decisions through `lib/workspace/review.ts`. Blocked claims stay out of the checklist. Conflicting or unclear replies require review. A dependency change such as switching delivery to pickup must remove stale delivery answers.

## Run and validate

Use Node 24, npm and PowerShell. The project uses Next.js 16, React, TypeScript, Tailwind, Zod and the Google Gen AI SDK. Read the relevant installed Next.js guide under `node_modules/next/dist/docs/` before editing Next.js code.

```powershell
Set-Location 'D:\MEET AND HAACK\briefready'
git status -sb
git log -1 --oneline
# Run npm.cmd ci on a fresh clone.
npm.cmd run dev -- -H 127.0.0.1 -p 3210
```

Open [the local workspace](http://127.0.0.1:3210/). Gemini uses the server-only `GEMINI_API_KEY` in ignored `.env.local`. The key was configured on this PC. Never print or commit it. The default model is `gemini-3.1-flash-lite`. Prompt and rule improvements were used, with no model weight training. Local review runs on the device with limited coverage. Reply matching still sends the reply and scope to Gemini.

For a production check, stop the development server first. Run each command after the previous one succeeds.

```powershell
npm.cmd run check
npm.cmd run build
npm.cmd run start -- -H 127.0.0.1 -p 3210
```

In a second terminal in the repository, run the browser checks and score the saved benchmark.

```powershell
$env:BRIEFREADY_URL = 'http://127.0.0.1:3210'
npm.cmd run test:workspace
node --import tsx scripts/score-ai.mjs
```

For a **fresh live run**, use `npm.cmd run test:integrated`. It consumes Gemini quota and prints an ignored JSON filename. Pass that filename to `node --import tsx scripts/score-ai.mjs` as the final argument. Without a filename the scorer uses the recorded snapshot. The older `benchmark:ai` script tests extraction alone.

## Last validation at 9a362cd

- TypeScript, ESLint and the production build passed. All 152 automated tests passed, including 63 workspace, contract and rule tests and 89 AI and API tests.
- Chrome workflows passed at 1366, 390 and 320 pixels using simulated responses. A separate live browser test confirmed pickup, budget and deadline approvals reached the brief.
- The integrated Gemini run passed 15/15 synthetic scenarios. Fourteen returned reviews and case 14 correctly rejected a greeting with HTTP 422. All 49 findings matched their source. The final check rescored that run. These results do not establish accuracy on arbitrary requests.
- Inputs are in `tests/fixtures/cases.json`. The recorded snapshot is in `lib/ai/benchmark.json`. The local raw response file was `gemini-run-1798708740794.json`. Imported backend evaluation reports cover earlier builds.
- One draft is stored in browser local storage. Undo retains up to 20 changes in the current session. Rate limits are per process and reset on cold starts. Local and partial reviews require further verification before quoting.

## Demo and remaining work

1. Analyze the bakery example. Open Audit and highlight the excluded online payments. Show how the checklist omits them.
2. Open Questions → Review client reply. Paste “Pickup only. Our budget is ₹25,000. Launch by 19 March 2027.” Approve each correct suggestion. Check the updated brief, questions and checklist, then reload to show persistence.
3. For a second example use case 6. Show how conflicting page counts stay unresolved until a person confirms one.

The local playbook `..\ARISTOS-Final-Plan.md` records a **2 January 2027, 10 AM IST** deadline. Recheck the Round 2 email PDFs in the parent folder and the [event page](https://wecodecoders.in/events/meetandhack) before submission. The playbook records completeness (25), progress against plan (20), reliability (20), usability and fit (20), and documentation and roadmap (15).

**Next priorities if requested**

- Confirm who is authorized to submit. The acceptance email and proposal identify different leaders. Check the original registration, especially since Prabanjan left. Avoid duplicate submissions.
- Map the Round 1 promises to the working app. Prepare the updated product PDF, test evidence, limitations, user observations and roadmap. Keep personal registration documents private.
- When Nithin authorizes release, decide how to publish the validated branch, verify the public app and source links signed out, and check the shared PDF permissions. The [Round 2 form](https://forms.gle/NdJy2MovRvF1x1t78) is listed in the playbook.
