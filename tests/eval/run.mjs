import cases from "./cases.mjs";
import holdout from "./holdout.mjs";
import { writeFileSync } from "node:fs";
import { localReview, summarize } from "../../app/workspace.ts";
const parts = (s) => (s ? s.split(";") : []);
const matches = (s, p) => new RegExp(p, "i").test(s);
function run(dataset) {
  const metrics = {},
    rows = [];
  const add = (k, v, n = 1) => {
    const a = (metrics[k] ??= [0, 0]);
    a[0] += Number(v);
    a[1] += n;
  };
  for (const [text, c, u, m, x, bad, question, ready] of dataset) {
    const data = localReview(text),
      result = summarize({ data, text, mode: "Local", edits: {} });
    const items = result.visible.map((f) => [
      f.quote || f.reason !== "Missing" ? f.status : "missing",
      f.claim,
    ]);
    const gold = {
      confirmed: parts(c),
      unclear: parts(u),
      missing: parts(m),
      excluded: parts(x),
    };
    const probes = new Set([...Object.values(gold).flat(), bad]);
    for (const [status, expected] of Object.entries(gold)) {
      const has = (p) =>
        items.some(([s, title]) => s === status && matches(title, p));
      for (const p of probes) {
        if (has(p)) add(status + " precision", expected.includes(p));
        if (expected.includes(p)) add(status + " recall", has(p));
      }
      if (status === "excluded")
        add(
          "exclusion accuracy",
          expected.every(has) &&
            !items.some(
              ([s, t]) => s === status && !expected.some((p) => matches(t, p)),
            ),
        );
    }
    for (const p of gold.missing.filter(
      (p) => !["timeline", "content", "deliverables"].includes(p),
    ))
      add(
        "domain gap recall",
        items.some(([s, t]) => s === "missing" && matches(t, p)),
      );
    for (const f of data.findings.filter((f) => f.quote)) {
      add("quote", text.slice(f.start, f.end) === f.quote);
      add("line", text.slice(0, f.start).split(/\r\n?|\n/).length === f.lineId);
    }
    const keys = items.map((i) => i.join("|").toLowerCase());
    add("duplicate", keys.length - new Set(keys).size, keys.length);
    add(
      "prohibited",
      items.filter(([, t]) => matches(t, bad)).length,
      items.length,
    );
    add("top question", matches(result.questions[0] || "", question));
    if (result.readiness) add("readiness", result.readiness === ready);
    rows.push({
      text,
      items,
      first: result.questions[0],
      state: result.readiness,
    });
    if (text === cases[0][0] && process.argv[2] === "after")
      writeFileSync("tests/eval/example.json", JSON.stringify(result, null, 2));
  }
  return { metrics, rows };
}
const report = { main: run(cases), holdout: run(holdout) };
console.log(report.main.metrics, report.holdout.metrics);
writeFileSync(
  "tests/eval/" + (process.argv[2] || "latest") + ".json",
  JSON.stringify(report, null, 2),
);
