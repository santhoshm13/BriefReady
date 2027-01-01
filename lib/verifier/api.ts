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
type Verified = ReturnType<VerifyFindings>;
type Recovery = {
  primary: () => string;
  fallback: string;
  local: (text: string) => Verified;
};

export function needsReview(text: string, result: Verified) {
  if (result.partial || result.blockedClaims.length || result.findings.length >= 6) return true;
  if (text.length >= 600 || text.split(/\r?\n/).filter(line => line.trim()).length >= 5) return true;
  if (/[\u0B80-\u0BFF]|\b(?:venum|vendam|venam|pannanum|koodathu)\b/i.test(text)) return true;
  if (/\b(?:unless|except|instead|actually|provided that|only if|but|however|phase \d+|competitor)\b/i.test(text)) return true;
  const counts = text.match(/\b(?:\d+|one|two|three|four|five)[ -](?:pages?|screens?)\b/gi);
  if (counts && counts.length > 1) return true;
  const topics = new Set(result.findings.map(f => f.topic));
  const uncertain = result.findings.filter(f => f.status === "unclear").length;
  return topics.size >= 4 || (result.findings.length >= 4 &&
    (uncertain >= 2 || result.findings.some(f => f.status === "excluded" || f.topic === "timeline")));
}

const recoverable = new Set(["RATE_LIMIT","TIMEOUT","UNAVAILABLE","INVALID_RESPONSE","PROVIDER_REJECTED","MISSING_KEY"]);

export function createHandler(
  extract: ExtractRequirements,
  verify: VerifyFindings,
  review: BuildReview,
  timeout = 26000,
  pause = 700,
  check?: (text:string,verified:ReturnType<VerifyFindings>,signal:AbortSignal,onUsage:(u:Usage)=>void,model?:string)=>Promise<Verified>,
  recovery?: Recovery,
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
    const primary = recovery?.primary();
    const backup = primary !== recovery?.fallback ? recovery?.fallback : undefined;
    const track = (u: Usage) => usage.push(u);
    function respond(verified: Verified, attempts: number, local = false, secondPass?: "complete"|"unavailable") {
      return Response.json({
        ...review(verified, []),
        ...(secondPass && {secondPass}),
        mode: local ? "local" : verified.partial ? "partial" : "ai",
        telemetry: {usage, attempts, elapsedMs: Date.now() - started},
      }, {headers: {"Cache-Control":"no-store"}});
    }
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
          extract(text, controller.signal, track, attempt ? backup : primary),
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
        if (check && (deep || needsReview(text, verified))) {
          clearTimeout(timer);
          // A failed primary extraction must not send the audit back to that model.
          const models = attempt && backup ? [backup] : backup ? [primary, backup] : [primary];
          for (const model of models) {
            const budget = 54500 - (Date.now() - started);
            if (budget < 1500 || request.signal.aborted) break;
            const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(Math.min(25000, budget))]);
            try {
              verified = await check(text, verified, signal, track, model);
              secondPass = "complete";
              break;
            } catch (error) {
              const code = (error as {code?:string})?.code;
              if (!signal.aborted && (!code || !recoverable.has(code))) break;
            }
          }
          if (!secondPass) {
            verified = {...verified,partial:true};
            secondPass = "unavailable";
          }
        }
        if (request.signal.aborted) return fail("CANCELLED",499,"Request cancelled.");
        return respond(verified, attempt + 1, false, secondPass);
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
        if (request.signal.aborted) return fail("CANCELLED",499,"Request cancelled.");
        if (recovery && recoverable.has(code)) {
          if (attempt || !backup || code === "MISSING_KEY") {
            const local = recovery.local(text);
            if (!local.findings.length)
              return fail("NO_PROJECT",422,"AI is unavailable and the rules could not identify a project. Add specific requirements or try again later.",true);
            return respond({...local,partial:true}, attempt + 1, true);
          }
        } else if (attempt || !retryable) {
          return fail(code, status, message, retryable);
        }
      } finally {
        clearTimeout(timer);
        request.signal.removeEventListener("abort", cancel);
      }
      await new Promise((resolve) => setTimeout(resolve, pause));
    }
  };
}
