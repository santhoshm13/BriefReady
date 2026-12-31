import { extractRequirements, ExtractionError } from "../lib/ai/extract";
import { bakeryRequest } from "../tests/fixtures/bakery";

async function smoke() {
  const findings = await extractRequirements(bakeryRequest.text);
  const lines = bakeryRequest.text.split("\n");
  console.table(findings);
  if (!findings.every(f => lines[f.lineId - 1]?.includes(f.quote)) ||
      !findings.some(f => f.status === "confirmed" && /ordering/i.test(f.quote)) ||
      !findings.some(f => f.status === "excluded" && /payment/i.test(f.quote)) ||
      findings.some(f => f.status === "confirmed" && /payment/i.test(f.claim))) {
    throw new Error("Bakery expectations failed");
  }
}

smoke().catch(error => {
  console.error(error instanceof ExtractionError ? error.message : "Bakery smoke test failed.");
  process.exitCode = 1;
});
