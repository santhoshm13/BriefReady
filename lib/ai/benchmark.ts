import snapshot from "./benchmark.json";

// Historical synthetic inputs only. Never send a user's draft to the benchmark.
const rows = snapshot.cases.flatMap((item) => item.findings);
export const benchmark = {
  ...snapshot,
  total: rows.length,
  matched: snapshot.cases.reduce(
    (count, c) =>
      count + c.findings.filter((f) => c.input.split("\n")[f.lineId - 1]?.includes(f.quote)).length,
    0,
  ),
  mean:
    (snapshot.cases.reduce((sum, c) => sum + c.ms, 0) / snapshot.cases.length / 1000).toFixed(2) + " s",
  note: "These results describe one development run. A correct quotation does not guarantee the right classification. Results can vary on repeat requests.",
};
