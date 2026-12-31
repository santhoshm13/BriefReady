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

export interface Candidate {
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

export type ExtractRequirements = (text: string) => Promise<Candidate[]>;
export type VerifyFindings = (text: string, candidates: Candidate[]) => VerificationResult;
export type BuildReview = (verified: VerificationResult, decisions: Decision[]) => AnalysisResult;
