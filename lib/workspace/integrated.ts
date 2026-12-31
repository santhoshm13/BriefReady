import type { AnalysisResult, VerificationResult } from "../contracts";
import { analyzeReview } from "../analysis/review";
import { buildReview } from "../rules/index.ts";

// Keep Santhosh's source analysis for evaluation. All editable outputs use the
// same decision replay as the workspace, including domain-specific follow-ups.
export function integratedReview(verified: VerificationResult) {
  const {analysis} = analyzeReview(verified);
  const insights: AnalysisResult["insights"] = {
    domains:analysis.domains, estimate:analysis.estimate, engagements:analysis.engagements,
    gaps:analysis.open.filter(r => r.id.startsWith("gap-") && r.parentId &&
      r.method !== "Gemini inference" &&
      !/^(order fulfilment|design deliverables|payment collection and settlement)$/i.test(r.title))
      .map(({id,parentId,topic,title,question,impact,priority}) =>
        ({id,parentId,topic,title,question,impact,priority})),
  };
  return {...buildReview(verified,[],insights), partial:verified.partial, analysis};
}
