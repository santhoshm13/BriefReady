import { extractRequirements } from "@/lib/ai/extract";
import { reconcile } from "@/lib/analysis/local";
import { analyzeReview } from "@/lib/analysis/review";
import { createHandler } from "@/lib/verifier/api";

export const maxDuration = 60;
export const POST = createHandler(
  extractRequirements,
  reconcile,
  analyzeReview,
);
