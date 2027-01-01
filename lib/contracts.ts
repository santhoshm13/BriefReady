export type Topic =
  | "deliverables"
  | "features"
  | "content"
  | "timeline"
  | "budget"
  | "roles"
  | "acceptance";

export type Status = "confirmed" | "unclear" | "missing" | "excluded";

export interface AnalyzeRequest {
  text: string;
}

export type Priority = "critical" | "high" | "medium" | "low";
export interface Context {
  domains: string[];
  gaps: {
    title: string;
    question: string;
    impact: string;
    priority: Priority;
    kind: "missing" | "unclear";
  }[];
}
export interface Candidate {
  english?: string;
  check?: "questioned" | "missed";
  offset?: number;
  intent?:
    | "service"
    | "context"
    | "reference"
    | "commercial"
    | "responsibility"
    | "constraint"
    | "defect"
    | "preference"
    | "requirement";
  phase?: "future" | "superseded" | "conditional";
  evidence?: { lineId: number; start: number; end: number; quote: string }[];
  support?: "literal" | "model-reviewed" | "uncertain";
  assessment?: {
    action: string;
    actor: string;
    object: string;
    supported: boolean;
  };
  context?: Context;
  lineId: number; // One-based, including blank lines
  quote: string;
  status: Exclude<Status, "missing">;
  claim: string;
  topic: Topic;
  id: string;
  reason: string;
}

// Half-open UTF-16 offsets into the entire original text, for text.slice(start, end).
export type VerifiedFinding = Candidate & { start: number; end: number };

export interface MissingFinding {
  id: string;
  topic: Topic;
  status: "missing";
  claim: string;
  reason: string;
  quote: null;
  lineId: null;
  start: null;
  end: null;
}

export type Finding = VerifiedFinding | MissingFinding;

export interface VerificationResult {
  source?: string;
  partial?: boolean;
  findings: VerifiedFinding[];
  blockedClaims: (Candidate & { blockedReason: string })[];
}

export type Decision =
  | { findingId: string; action: "confirm"; answer: string }
  | { findingId: string; action: "dismiss" };

export interface ClientQuestion {
  findingId: string;
  question: string;
  options: string[];
  priority: "blocker" | "risk";
}

export interface AnalysisResult {
  secondPass?: "complete" | "unavailable";
  mode?: "ai" | "partial" | "local";
  telemetry?: {usage:Usage[];attempts:number;elapsedMs:number};
  insights?: {
    domains: string[];
    estimate: string;
    engagements: string[];
    gaps: {id:string;parentId?:string;topic:Topic;title:string;question:string;impact:string;priority:Priority}[];
  };
  partial?: boolean;
  findings: Finding[];
  blockedClaims: VerificationResult["blockedClaims"];
  decisions: Decision[];
  questions: ClientQuestion[];
  checklist: string[];
  brief: string;
  coverage: number; // Distinct topics mentioned, 0–7
  warnings: string[];
}

export interface ApiError {
  error: { code: string; message: string; retryable: boolean };
}

export type Usage = {
  model: string;
  input?: number;
  output?: number;
  total?: number;
  costUsd?: number;
};
export type ExtractRequirements = (
  text: string,
  signal?: AbortSignal,
  onUsage?: (u: Usage) => void,
  model?: string,
) => Promise<Candidate[]>;
export type VerifyFindings = (
  text: string,
  candidates: Candidate[],
) => VerificationResult;
export type BuildReview = (
  verified: VerificationResult,
  decisions: Decision[],
) => AnalysisResult;
