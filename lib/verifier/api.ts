import type {
  BuildReview,
  ExtractRequirements,
  VerifyFindings,
  ApiError,
  Usage,
} from "../contracts";

// Minimal review for standalone operation until the full rules module is integrated.
export const basicReview: BuildReview = (verified, decisions) => {
  const { findings } = verified;
  const confirmed = findings.filter((f) => f.status === "confirmed");
  return {
    ...verified,
    decisions,
    questions: [],
    coverage: new Set(findings.map((f) => f.topic)).size,
    checklist: confirmed
      .filter((f) => ["features", "deliverables"].includes(f.topic))
      .map((f) => f.claim),
    brief: confirmed.map((f) => f.claim).join("\n") || "To be confirmed",
    warnings: [
      "Evidence review only. Check unresolved decisions before quoting.",
    ],
  };
};

const failures = {
  TIMEOUT: [504, "Analysis timed out.", true],
  RATE_LIMIT: [429, "Too many requests. Please retry shortly.", true],
  INVALID_RESPONSE: [502, "Unable to read the analysis.", true],
  UNAVAILABLE: [503, "Analysis temporarily unavailable.", true],
  MISSING_KEY: [503, "AI analysis is unavailable. Please try again later.", false],
  PROVIDER_REJECTED: [502, "Check server configuration.", false],
  BLOCKED: [422, "Please revise the request.", false],
  TRUNCATED: [422, "Please shorten the request.", false],
  INTERNAL: [500, "Unable to analyze the request.", false],
} as const;

function fail(
  code: string,
  status: number,
  message: string,
  retryable = false,
) {
  return Response.json(
    { error: { code, message, retryable } } satisfies ApiError,
    { status, headers: { "Cache-Control":"no-store" } },
  );
}

// Per-process capacity guard. Only use the platform-authored header on Vercel.
const quotas = new Map<string, { until: number; used: number }>();
export function admitted(request: Request) {
  const now = Date.now();
  for (const [id, v] of quotas) if (v.until <= now) quotas.delete(id);
  const id =
    (process.env.VERCEL === "1" &&
      request.headers.get("x-vercel-forwarded-for")) ||
    "shared";
  if (quotas.size >= 4096 && !quotas.has(id)) return false;
  const bucket = quotas.get(id) ?? { until: now + 60000, used: 0 };
  quotas.set(id, bucket);
  return ++bucket.used <= (id === "shared" ? 60 : 12);
}
export function createHandler(
  extract: ExtractRequirements,
  verify: VerifyFindings,
  review: BuildReview,
  timeout = 26000,
  pause = 700,
  check?: (text:string,verified:ReturnType<VerifyFindings>,signal:AbortSignal,onUsage:(u:Usage)=>void)=>Promise<ReturnType<VerifyFindings>>,
) {
  return async (request: Request) => {
    if (
      request.headers
        .get("content-type")
        ?.split(";")[0]
        .trim()
        .toLowerCase() !== "application/json"
    )
      return fail("CONTENT_TYPE", 415, "Send application/json.");
    const limit = 64000;
    const tooLarge = () =>
      fail("TOO_LARGE", 413, "Use at most 10,000 characters.");
    if (Number(request.headers.get("content-length")) > limit)
      return tooLarge();
    let text: unknown;
    let deep=false;
    try {
      const reader = request.body?.getReader();
      const decoder = new TextDecoder("utf-8", { fatal: true });
      let raw = "",
        bytes = 0;
      while (reader) {
        const chunk = await reader.read();
        if (chunk.done) break;
        bytes += chunk.value.length;
        if (bytes > limit) {
          await reader.cancel();
          return tooLarge();
        }
        raw += decoder.decode(chunk.value, { stream: true });
      }
      const body=JSON.parse(raw+decoder.decode());
      text=body?.text;
      deep=body?.deep===true;
    } catch {
      return fail("INVALID_JSON", 400, "Send valid JSON.");
    }
    if (typeof text !== "string" || text.trim().length < 3)
      return fail("INVALID_INPUT", 400, "Paste a project description.");
    if (text.length > 10000) return tooLarge();

    if (!admitted(request))
      return fail(
        "QUOTA",
        429,
        "Request limit reached. Retry in a minute.",
        true,
      );
    const usage: Usage[] = [];
    const started = Date.now();
    for (let attempt = 0; ; attempt++) {
      if (request.signal.aborted)
        return fail("CANCELLED", 499, "Request cancelled.");
      const controller = new AbortController();
      const cancel = () => controller.abort();
      request.signal.addEventListener("abort", cancel, { once: true });
      let timer: ReturnType<typeof setTimeout> | undefined;
      try {
        const deadline = new Promise<never>((_, reject) => {
          timer = setTimeout(() => {
            reject({ code: "TIMEOUT" });
            controller.abort();
          }, timeout);
        });
        const candidates = await Promise.race([
          extract(text, controller.signal, (u) => usage.push(u)),
          deadline,
        ]);
        if (!Array.isArray(candidates)) throw { code: "INVALID_RESPONSE" };
        if (!candidates.length)
          return fail(
            "NO_PROJECT",
            422,
            "Describe the project and what you need built.",
          );
        let verified = verify(text, candidates);
        let secondPass: "complete"|"unavailable"|undefined;
        if(deep && check){
          clearTimeout(timer);
          const budget=54500-(Date.now()-started);
          try{
            if(budget<1500) throw Error("Time budget exhausted");
            const deadline=AbortSignal.timeout(Math.min(25000,budget));
            verified=await check(text,verified,AbortSignal.any([controller.signal,deadline]),u=>usage.push(u));
            secondPass="complete";
          }catch{
            if(request.signal.aborted)return fail("CANCELLED",499,"Request cancelled.");
            verified={...verified,partial:true};
            secondPass="unavailable";
          }
        }
        return Response.json(
          {
            ...review(verified, []),
            ...(secondPass && {secondPass}),
            mode: verified.partial ? "partial" : "ai",
            telemetry: {
              usage,
              attempts: attempt + 1,
              elapsedMs: Date.now() - started,
            },
          },
          {
            headers: { "Cache-Control": "no-store" },
          },
        );
      } catch (error) {
        const key = (error as { code?: string })?.code;
        const code =
          key && Object.hasOwn(failures, key)
            ? (key as keyof typeof failures)
            : "INTERNAL";
        const [status, message, retryable] = failures[code];
        if (process.env.NODE_ENV === "production")
          console.warn("analysis failure", {
            code,
            attempt: attempt + 1,
            elapsedMs: Date.now() - started,
          });
        if (attempt || !retryable || request.signal.aborted)
          return fail(code, status, message, retryable);
      } finally {
        clearTimeout(timer);
        request.signal.removeEventListener("abort", cancel);
      }
      await new Promise((resolve) => setTimeout(resolve, pause));
    }
  };
}
