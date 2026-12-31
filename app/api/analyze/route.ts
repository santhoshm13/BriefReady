import { extractRequirements } from "@/lib/ai/extract";
import { secondPass } from "@/lib/ai/second";
import { reconcile } from "@/lib/analysis/local";
import { integratedReview } from "@/lib/workspace/integrated";
import { createHandler } from "@/lib/verifier/api";

export const maxDuration = 60;
export const POST = createHandler(
  extractRequirements,
  reconcile,
  integratedReview,26000,700,secondPass,
);
