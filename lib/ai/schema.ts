import { z } from "zod";
import type { Candidate } from "../contracts";

// IDs and offsets are application data, never supplied by Gemini.
const finding = z.strictObject({
  assessment: z
    .strictObject({
      actor: z.string().max(100),
      action: z.string().max(100),
      object: z.string().max(200),
      supported: z.boolean(),
    })
    .optional(),
  context: z
    .strictObject({
      domains: z.array(z.string().trim().min(2).max(60)).max(5),
      gaps: z
        .array(
          z.strictObject({
            title: z.string().trim().min(3).max(90),
            question: z.string().trim().min(8).max(300),
            impact: z.string().trim().min(5).max(240),
            priority: z.enum(["critical", "high", "medium", "low"]),
            kind: z.enum(["missing", "unclear"]),
          }),
        )
        .max(4),
    })
    .optional(),
  lineId: z.int().positive(),
  quote: z.string().min(1),
  status: z.enum(["confirmed", "unclear", "excluded"]),
  claim: z.string().min(1),
  topic: z.enum([
    "deliverables",
    "features",
    "content",
    "timeline",
    "budget",
    "roles",
    "acceptance",
  ]),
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
    if (
      !item.quote.trim() ||
      /[\r\n]/.test(item.quote) ||
      !item.claim.trim() ||
      !item.reason.trim()
    ) {
      throw new Error("Invalid finding");
    }
    const key = JSON.stringify([
      item.lineId,
      item.quote,
      item.status,
      item.topic,
      item.claim,
    ]);
    if (seen.has(key)) continue;
    seen.add(key);
    candidates.push({
      ...item,
      id: `ai-${item.lineId}-${candidates.length + 1}`,
    });
  }
  return candidates;
}
