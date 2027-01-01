import "server-only";
import { GoogleGenAI } from "@google/genai";
import { guardCandidates } from "./guardrails";
import type { ExtractRequirements } from "../contracts";
import { encodeRequest, systemInstruction } from "./prompt";
import { parseCandidates, responseJsonSchema } from "./schema";

export class ExtractionError extends Error {
  readonly code: string;
  readonly retryable: boolean;

  constructor(code: string, message: string, retryable = false) {
    super(message);
    this.name = "ExtractionError";
    this.code = code;
    this.retryable = retryable;
  }
}

function providerError(error: unknown) {
  const status = Number((error as { status?: number } | null)?.status);
  if (status === 429)
    return new ExtractionError(
      "RATE_LIMIT",
      "AI is busy. Try again shortly.",
      true,
    );
  if (
    status === 408 ||
    status === 504 ||
    (error instanceof Error &&
      ["AbortError", "TimeoutError"].includes(error.name))
  ) {
    return new ExtractionError(
      "TIMEOUT",
      "Analysis timed out. Please retry.",
      true,
    );
  }
  if (status >= 400 && status < 500) {
    return new ExtractionError(
      "PROVIDER_REJECTED",
      "AI analysis is unavailable. Please try again later.",
    );
  }
  return new ExtractionError(
    "UNAVAILABLE",
    "AI is temporarily unavailable.",
    true,
  );
}

export const fallbackModel = "gemini-3.5-flash-lite";
export const primaryModel = () => process.env.GEMINI_MODEL?.trim() || "gemini-3.1-flash-lite";

export const extractRequirements: ExtractRequirements = async (
  text,
  signal,
  onUsage,
  model,
) => {
  if (!text.trim())
    throw new ExtractionError("EMPTY_INPUT", "Paste a project request first.");
  const raw = await generateJson(encodeRequest(text), systemInstruction, responseJsonSchema, signal, onUsage, model);
  try {
    return guardCandidates(parseCandidates(raw), text);
  } catch {
    throw new ExtractionError("INVALID_RESPONSE", "AI returned an unusable response.", true);
  }
};

export async function generateJson(contents: string | {inlineData:{mimeType:string;data:string}}[], instruction: string, schema: object,
  signal?: AbortSignal, onUsage?: Parameters<ExtractRequirements>[2], model = primaryModel()) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey)
    throw new ExtractionError(
      "MISSING_KEY",
      "AI analysis is unavailable. Please try again later.",
    );

  // The API route owns retry policy. Never log raw SDK errors or client messages.
  const client = new GoogleGenAI({
    apiKey,
    httpOptions: { timeout: 25000, retryOptions: { attempts: 1 } },
  });
  const result = await client.models
    .generateContent({
      model,
      contents,
      config: {
        abortSignal: signal,
        systemInstruction: instruction,
        responseMimeType: "application/json",
        responseJsonSchema: schema,
      },
    })
    .catch((error: unknown) => {
      throw providerError(error);
    });

  const usage = result.usageMetadata;
  if (usage) {
    const input = usage.promptTokenCount,
      total = usage.totalTokenCount;
    const output =
      total !== undefined && input !== undefined
        ? total - input
        : usage.candidatesTokenCount;
    const inRate = Number(process.env.GEMINI_INPUT_USD_PER_MILLION || NaN);
    const outRate = Number(process.env.GEMINI_OUTPUT_USD_PER_MILLION || NaN);
    const costUsd =
      input !== undefined &&
      output !== undefined &&
      model === primaryModel() &&
      Number.isFinite(inRate) &&
      Number.isFinite(outRate) &&
      inRate >= 0 &&
      outRate >= 0
        ? (input * inRate + output * outRate) / 1e6
        : undefined;
    onUsage?.({
      model: result.modelVersion || model,
      input,
      output,
      total,
      costUsd,
    });
  }
  const finish = result.candidates?.[0]?.finishReason;
  if (
    result.promptFeedback?.blockReason ||
    (finish && finish !== "STOP" && finish !== "MAX_TOKENS")
  ) {
    throw new ExtractionError(
      "BLOCKED",
      "Analysis was blocked. Please revise the request.",
    );
  }
  if (finish === "MAX_TOKENS") {
    throw new ExtractionError(
      "TRUNCATED",
      "Response incomplete. Try a shorter request.",
    );
  }
  return result.text ?? "";
}
