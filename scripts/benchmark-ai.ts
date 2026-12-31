import { readFileSync, writeFileSync } from "node:fs";
import { setTimeout as wait } from "node:timers/promises";
import { extractRequirements, ExtractionError } from "../lib/ai/extract";

const cases: {id: number; input: string; expect: string}[] =
  JSON.parse(readFileSync("tests/fixtures/cases.json", "utf8"));
const ids = process.argv.slice(2).map(Number);
const extra: typeof cases = JSON.parse(readFileSync("tests/fixtures/extra-cases.json", "utf8"));
const selected = ids.length ? [...cases, ...extra].filter(c => ids.includes(c.id)) : cases;

async function run() {
  const results = [];
  const started = new Date().toISOString();
  const file = "gemini-run-" + Date.now() + ".json";
  const model = process.env.GEMINI_MODEL?.trim() || "gemini-3.1-flash-lite";
  console.log(file);
  for (const c of selected) {
    const start = Date.now();
    try {
      const findings = await extractRequirements(c.input);
      const lines = c.input.split(/\r\n|\n|\r/);
      const badQuotes = findings.filter(f => !lines[f.lineId - 1]?.includes(f.quote)).map(f => f.id);
      results.push({...c, ms: Date.now() - start, findings, badQuotes});
      console.log(c.id, findings.length, "candidates,", badQuotes.length, "quote errors");
    } catch (e) {
      const error = e instanceof ExtractionError ? e.code : "UNEXPECTED";
      results.push({...c, ms: Date.now() - start, error});
      console.log(c.id, error);
      process.exitCode = 1;
    }
    writeFileSync(file, JSON.stringify({started, model, results}, null, 2));
    const last = results.at(-1);
    const failure = last && "error" in last ? last.error : undefined;
    if (failure && ["MISSING_KEY","PROVIDER_REJECTED","UNEXPECTED"].includes(failure)) break;
    if (c !== selected.at(-1)) await wait(failure === "RATE_LIMIT" ? 62000 : 4200);
  }
}

void run();
