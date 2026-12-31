import { readFileSync } from "node:fs";
import { localReview, summarize } from "../app/workspace.ts";
const rows = [];
for (const name of ["original_local", "extended_local", "holdout_results"]) {
  const saved = JSON.parse(
    readFileSync(
      "evaluation_independent/independent_" + name + ".json",
      "utf8",
    ),
  );
  for (const { id, clientInput: text, expected } of saved.resultsByEngine
    .local) {
    const data = localReview(text),
      r = summarize({ text, mode: "Local", data, edits: {} });
    const checks = [[], []];
    for (const f of data.findings)
      for (const e of f.evidence || [f]) {
        const idx = e.start === f.start ? 0 : 1;
        checks[idx].push(
          text.slice(e.start, e.end) === e.quote &&
            text.slice(0, e.start).split(/\r\n?|\n/).length === e.lineId,
        );
      }
    rows.push({
      id,
      checklist: r.checklist,
      excluded: r.visible
        .filter((f) => f.status === "excluded")
        .map((f) => f.claim),
      readiness: r.readiness,
      expectedReadiness: expected.quoteReadiness,
      domains: r.domains,
      work: r.engagements,
      questions: r.questions,
      checks,
    });
  }
}
console.log(JSON.stringify(rows, null, 2));
