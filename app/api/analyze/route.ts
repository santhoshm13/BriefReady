import { extractRequirements, ExtractionError } from "@/lib/ai/extract";
import { verifyFindings } from "@/lib/workspace/verify";
import { buildReview } from "@/lib/rules";
import { LIMIT } from "@/lib/workspace/review";

function failure(code: string, message: string, status: number, retryable = false) {
  return Response.json({ error: { code, message, retryable } }, { status });
}

export async function POST(request: Request) {
  if (!request.headers.get("content-type")?.includes("application/json")) {
    return failure("INVALID_INPUT", "Send a JSON request.", 415);
  }
  const body = await request.json().catch(() => null);
  const text = body?.text;
  if (typeof text !== "string" || text.trim().length < 8 || text.length > LIMIT) {
    return failure("INVALID_INPUT", "Enter a project request between 8 and 5,000 characters.", 400);
  }
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const candidates = await extractRequirements(text);
      if (!candidates.length)
        return failure(
          "NO_SCOPE",
          "We couldn’t find a project request. Add what the client wants built or try a sample.",
          422,
        );
      return Response.json(buildReview(verifyFindings(text, candidates), []), {
        headers: { "Cache-Control": "no-store" },
      });
    } catch (e) {
      if (!(e instanceof ExtractionError)) break;
      if (attempt === 0 && e.retryable && e.code !== "RATE_LIMIT" && !request.signal.aborted) continue;
      return failure(e.code, e.message, e.code === "RATE_LIMIT" ? 429 : 502, e.retryable);
    }
  }
  return failure(
    "ANALYSIS_FAILED",
    "Analysis failed. Your request is still here. Please try again.",
    500,
    true,
  );
}
