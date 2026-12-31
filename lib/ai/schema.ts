import { z } from "zod";
import type { Candidate } from "../contracts";

// IDs and offsets are application data, never supplied by Gemini.
const finding = z.strictObject({
  lineId: z.int().positive(),
  quote: z.string().min(1),
  status: z.enum(["confirmed", "unclear", "excluded"]),
  claim: z.string().min(1),
  topic: z.enum(["deliverables", "features", "content", "timeline", "budget", "roles", "acceptance"]),
  reason: z.string().min(1),
});

const output = z.strictObject({ findings: z.array(finding).max(80) });
// Gemini's constrained decoder can reject bounded arrays of complex objects.
// Keep these limits in Zod, while sending only the structure and enums.
export const responseJsonSchema = z.toJSONSchema(output, {
  target: "draft-7",
  override({ jsonSchema }) {
    for (const key of ["maxItems", "maximum", "exclusiveMinimum", "minLength"]) {
      delete jsonSchema[key];
    }
  },
});
delete responseJsonSchema.$schema;

export function parseCandidates(raw: string): Candidate[] {
  const { findings } = output.parse(JSON.parse(raw));
  const seen = new Set<string>();
  const candidates: Candidate[] = [];
  for (const item of findings) {
    if (!item.quote.trim() || /[\r\n]/.test(item.quote) || !item.claim.trim() || !item.reason.trim()) {
      throw new Error("Invalid finding");
    }
    const key = JSON.stringify([item.lineId, item.quote, item.status, item.topic, item.claim]);
    if (seen.has(key)) continue;
    seen.add(key);
    candidates.push({ ...item, id: `ai-${item.lineId}-${candidates.length + 1}` });
  }
  return candidates;
}
