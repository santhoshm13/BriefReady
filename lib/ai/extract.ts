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
      "Gemini is busy. Try again shortly.",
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
      "Gemini rejected the request. Check the server configuration.",
    );
  }
  return new ExtractionError(
    "UNAVAILABLE",
    "Gemini is temporarily unavailable.",
    true,
  );
}

export const extractRequirements: ExtractRequirements = async (
  text,
  signal,
  onUsage,
) => {
  if (!text.trim())
    throw new ExtractionError("EMPTY_INPUT", "Paste a project request first.");
  const raw = await generateJson(encodeRequest(text), systemInstruction, responseJsonSchema, signal, onUsage);
  try {
    return guardCandidates(parseCandidates(raw), text);
  } catch {
    throw new ExtractionError("INVALID_RESPONSE", "Gemini returned an unusable response.", true);
  }
};

export async function generateJson(contents: string | {inlineData:{mimeType:string;data:string}}[], instruction: string, schema: object,
  signal?: AbortSignal, onUsage?: Parameters<ExtractRequirements>[2]) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey)
    throw new ExtractionError(
      "MISSING_KEY",
      "Gemini is not configured on the server.",
    );

  // The API route owns retry policy. Never log raw SDK errors or client messages.
  const client = new GoogleGenAI({
    apiKey,
    httpOptions: { timeout: 25000, retryOptions: { attempts: 1 } },
  });
  const result = await client.models
    .generateContent({
      model: process.env.GEMINI_MODEL?.trim() || "gemini-3.1-flash-lite",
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
      Number.isFinite(inRate) &&
      Number.isFinite(outRate) &&
      inRate >= 0 &&
      outRate >= 0
        ? (input * inRate + output * outRate) / 1e6
        : undefined;
    onUsage?.({
      model:
        result.modelVersion ||
        process.env.GEMINI_MODEL ||
        "gemini-3.1-flash-lite",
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
