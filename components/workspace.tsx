"use client";

import * as React from "react";
import { MotionConfig, motion, AnimatePresence } from "framer-motion";
import {
  ArrowRight,
  Ban,
  BriefcaseBusiness,
  ChevronDown,
  ChevronRight,
  CircleAlert,
  CircleCheck,
  CircleDashed,
  CircleMinus,
  Coffee,
  HardDrive,
  Pencil,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  TriangleAlert,
  X,
} from "lucide-react";
import type { Decision, Finding, Status, Topic } from "@/lib/contracts";
import { replay, reviewRows, LIMIT } from "@/lib/workspace/review";
import { updateDecision, type Review } from "@/lib/rules";
import { criteria, risks } from "@/lib/rules/guidance";
import { alignSources, crossSource, split } from "@/lib/workspace/sources";
import type { Draft } from "@/lib/workspace/projects";
import { auditEvidence } from "@/lib/ai/audit";
import { localReview } from "@/lib/analysis/local";
import { integratedReview } from "@/lib/workspace/integrated";
import {
  computeInsightsMetrics,
  formatLineId,
  formalTopicLabels,
  intentLabels,
  orderedTopics,
  phaseLabels,
  readinessLabel,
  statusMeta,
  supportLabels,
} from "@/lib/ui/present";
import { NavBar, type NavPreset, type NavStatus, type ViewId } from "./nav-bar";
import { SourceViewer } from "./source-viewer";
import { InsightsView } from "./insights-view";
import { BriefView } from "./brief-view";
import { ClarificationsView } from "./clarifications-view";
import { Account } from "./account";
import { Projects } from "./projects";
import { ImportRequest } from "./import";
import { Illustration } from "./illustration";
import { Button } from "./ui/button";
import { Badge, LineBadge, StatusBadge } from "./ui/badge";
import { Card } from "./ui/card";
import { SegmentedControl } from "./ui/segmented-control";
import { ConfirmDialog, type ConfirmRequest } from "./ui/confirm-dialog";
import {
  PipelineMethodology,
  ProvenancePanel,
  ReadinessCallout,
} from "./ui/explainability";
import { cn } from "@/lib/ui/cn";

const presets: readonly (NavPreset & { icon: typeof Coffee })[] = [
  {
    label: "Bakery Ordering Website",
    subtitle: "Vague modifiers, deferred online payments, missing fulfilment & budget.",
    iconKey: "bakery",
    icon: Coffee,
    text: "Build a modern website for my bakery with a menu page and standard online ordering quickly.\nWe do NOT need online payments yet.",
  },
  {
    label: "Online Store — Conflicting Scope",
    subtitle: "3 vs 5 page amendment, urgent timeline clash, login exclusion, future tracking.",
    iconKey: "store",
    icon: ShoppingBag,
    text: "I need a store with 3 pages and guest checkout. We need to launch tomorrow.\nActually, we need exactly 5 pages at launch. No customer login.\nMaybe add order tracking later.",
  },
  {
    label: "Portfolio — High-Clarity Brief",
    subtitle: "Concrete deliverable, content owner, calendar deadline, budget, acceptance test.",
    iconKey: "portfolio",
    icon: BriefcaseBusiness,
    text: "Build a one-page portfolio with a contact form.\nI supply copy and photos. You deploy to my hosting by 10 February 2027.\nBudget ₹8,000. Done when a test message reaches my inbox.",
  },
];

// Frozen localStorage key & JSON contract — do not rename or alter shape.
const STORAGE_KEY = "briefready.draft.v1";

const blank: Draft = { text: "", source: "", result: null };

type WorkspaceFilter = "all" | Status | "blocked";

export default function Workspace() {
  const [draft, setDraft] = React.useState<Draft>(blank);
  const [history, setHistory] = React.useState<Decision[][]>([]);
  const { text, source, result } = draft;
  const [ready, setReady] = React.useState(false);
  const [storageOk, setStorageOk] = React.useState(true);
  const [busy, setBusy] = React.useState(false);
  const [elapsed, setElapsed] = React.useState(0);
  const [deep, setDeep] = React.useState(false);
  const [local, setLocal] = React.useState(false);
  const [error, setError] = React.useState("");
  const [view, setView] = React.useState<ViewId>("workspace");
  const [filter, setFilter] = React.useState<WorkspaceFilter>("all");
  const [editing, setEditing] = React.useState(false);
  const [selected, setSelected] = React.useState("");
  const [pulseKey, setPulseKey] = React.useState(0);
  const [expandedProv, setExpandedProv] = React.useState<string>("");
  const [target, setTarget] = React.useState<Finding>();
  const [answer, setAnswer] = React.useState("");
  const [plain, setPlain] = React.useState(true);
  const [channel, setChannel] = React.useState<"plain" | "whatsapp" | "slack" | "email">("whatsapp");
  const [decisionError, setDecisionError] = React.useState("");
  const [confirmReq, setConfirmReq] = React.useState<ConfirmRequest | null>(null);

  const projectDialog = React.useRef<(signup: boolean, view?: "reviews" | "history") => void>(null);
  const helpDialog = React.useRef<HTMLDialogElement>(null);
  const editorDialog = React.useRef<HTMLDialogElement>(null);
  const inputRef = React.useRef<HTMLTextAreaElement>(null);
  const leftRef = React.useRef<HTMLElement>(null);
  const rightRef = React.useRef<HTMLElement>(null);
  const controllerRef = React.useRef<AbortController | null>(null);
  const manualSeqRef = React.useRef(0);

  React.useEffect(() => {
    if (!busy) return;
    const started = Date.now();
    const timer = setInterval(() => setElapsed(Math.floor((Date.now() - started) / 1000)), 1000);
    return () => clearInterval(timer);
  }, [busy]);

  // Restore draft from frozen localStorage key after hydration.
  React.useEffect(() => {
    const id = setTimeout(() => {
      try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
          let value;
          try {
            value = JSON.parse(saved);
          } catch {
            value = null;
          }
          if (
            typeof value?.text === "string" &&
            typeof value.source === "string" &&
            (!value.result ||
              (["findings", "decisions", "questions", "warnings", "checklist", "blockedClaims"].every(
                (k) => Array.isArray(value.result[k]),
              ) &&
                value.result.findings.every(
                  (f: Finding) => f && typeof f.claim === "string" && typeof f.id === "string",
                )))
          ) {
            try {
              const replayed = value.result ? replay(value.result) : null;
              if (
                replayed &&
                auditEvidence(value.source, replayed).rows.some(
                  (row) => !row.blockedReason && !row.evidence,
                )
              ) {
                throw new Error("Invalid saved evidence");
              }
              setDraft({
                text: value.text,
                source: value.source,
                result: replayed,
                origins: value.origins,
                reviewOrigins: value.reviewOrigins,
                project: value.project,
              });
              setEditing(!!replayed && value.text !== value.source);
            } catch {
              setDraft({ ...blank, text: value.text });
              setError(
                "Saved source text recovered. Re-evaluate the message to rebuild verified findings.",
              );
            }
          } else if (typeof value?.text === "string") {
            setDraft({ ...blank, text: value.text });
            setError(
              "Saved source text recovered. Re-evaluate the message to rebuild verified findings.",
            );
          } else {
            setError(
              "The locally stored draft could not be parsed. Submit a client message to begin a new review.",
            );
          }
        }
      } catch {
        setStorageOk(false);
      }
      setReady(true);
    }, 0);
    return () => {
      clearTimeout(id);
      controllerRef.current?.abort();
    };
  }, []);

  React.useEffect(() => {
    if (!ready) return;
    try {
      if (text || result) localStorage.setItem(STORAGE_KEY, JSON.stringify(draft));
      else localStorage.removeItem(STORAGE_KEY);
    } catch {
      queueMicrotask(() => setStorageOk(false));
    }
  }, [draft, ready, result, text]);

  const auditData = React.useMemo(
    () => (result ? auditEvidence(source, result) : null),
    [result, source],
  );
  const inspected = React.useMemo(
    () =>
      selected && auditData
        ? auditData.rows.find((r) => r.item.id === selected)?.evidence ?? undefined
        : undefined,
    [auditData, selected],
  );
  const hasReview = !!result && !editing;
  const active = React.useMemo(() => (result ? reviewRows(result) : []), [result]);
  const pending = active.filter((f) => f.status === "unclear" || f.status === "missing");
  const oversize = text.length > LIMIT;
  const modified = !!result?.decisions.length;
  const readiness = readinessLabel(result);
  const metrics = React.useMemo(
    () => (result ? computeInsightsMetrics(source, result, active) : null),
    [active, result, source],
  );

  const navStatus: NavStatus = React.useMemo(() => {
    if (busy) return { tone: "busy", label: `Extracting & Verifying · ${elapsed}s` };
    if (error) return { tone: "error", label: "Action Required" };
    if (!result) return { tone: "idle", label: "Idle" };
    const flagCount =
      result.blockedClaims.length + result.conflicts.length + pending.length;
    if (result.partial) return { tone: "flagged", label: "Partial Evidence — Review" };
    if (result.readiness.readyToQuote && result.blockedClaims.length === 0) {
      return { tone: "verified", label: "Verified — Ready" };
    }
    return {
      tone: "flagged",
      label: `Verified — ${flagCount} Flag${flagCount === 1 ? "" : "s"}`,
    };
  }, [busy, elapsed, error, pending.length, result]);

  function replaceText(value: string, origins?: string[]) {
    setDraft((d) => ({
      ...d,
      origins: origins ?? (d.origins?.length ? alignSources(d.text, value, d.origins) : undefined),
      text: value.replace(/\r\n?/g, "\n"),
    }));
    setError("");
  }

  function applySample(value: string) {
    replaceText(value, []);
    if (hasReview) {
      setEditing(true);
      setSelected("");
    }
    setView("workspace");
    requestAnimationFrame(() => inputRef.current?.focus());
  }

  function requestLoadSample(value: string) {
    if (text.trim() && value !== text) {
      setConfirmReq({
        title: "Replace Current Source Message?",
        description: modified
          ? "Loading a reference case will replace the current message text and clear manual review edits once re-evaluated."
          : "Loading a reference case will replace the text currently entered in the workspace.",
        confirmLabel: "Load Reference Case",
        onConfirm: () => applySample(value),
      });
      return;
    }
    applySample(value);
  }

  async function paste() {
    try {
      const pasted = await navigator.clipboard.readText();
      if (!pasted.trim()) {
        setError("Clipboard is empty. Paste or enter a client message directly.");
        return;
      }
      requestLoadSample(pasted);
    } catch {
      inputRef.current?.focus();
      setError("Clipboard access is unavailable. Paste directly into the source input field.");
    }
  }

  function clearWorkspace() {
    setDraft(blank);
    setDeep(false);
    setLocal(false);
    setHistory([]);
    setAnswer("");
    setTarget(undefined);
    setError("");
    setView("workspace");
    setFilter("all");
    setSelected("");
    setExpandedProv("");
    setEditing(false);
    requestAnimationFrame(() => inputRef.current?.focus());
  }

  function requestClearDraft() {
    if (!text && !result) return;
    setConfirmReq({
      title: "Clear Local Working Draft?",
      description:
        "This removes the current message text, verified findings, and unsaved manual edits from this browser. Saved cloud project versions remain intact.",
      confirmLabel: "Clear Draft",
      tone: "destructive",
      onConfirm: clearWorkspace,
    });
  }

  async function executeAnalyze() {
    if (controllerRef.current) return;
    if (local) {
      try {
        const verified = localReview(text);
        if (!verified.findings.length) {
          setError(
            "Local matching identified no supported requirements. Provide additional project details or select Gemini Extraction.",
          );
          return;
        }
        const review = integratedReview({ ...verified, partial: true });
        setDraft((d) => ({
          ...d,
          reviewOrigins: d.origins,
          text,
          source: text,
          result: replay({ ...review, mode: "local" }),
        }));
        setHistory([]);
        setError("");
        setSelected("");
        setFilter("all");
        setEditing(false);
        setView("workspace");
        requestAnimationFrame(() => {
          if (window.innerWidth < 1024) rightRef.current?.scrollIntoView({ block: "start" });
        });
      } catch {
        setError("Local deterministic matching failed. Your previous draft remains preserved.");
      }
      return;
    }

    const request = new AbortController();
    controllerRef.current = request;
    setElapsed(0);
    setBusy(true);
    setError("");
    const timer = setTimeout(() => request.abort(), 58000);
    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, deep }),
        signal: request.signal,
      });
      const data = await response.json();
      request.signal.throwIfAborted();
      if (!response.ok) {
        setError(data.error?.message || "Unable to evaluate this request. Verify input and retry.");
        return;
      }
      if (!Array.isArray(data.findings)) throw new Error();
      setDraft((d) => ({
        ...d,
        reviewOrigins: d.origins,
        text,
        source: text,
        result: replay(data),
      }));
      setHistory([]);
      setSelected("");
      setFilter("all");
      setEditing(false);
      setView("workspace");
      requestAnimationFrame(() => {
        if (window.innerWidth < 1024) rightRef.current?.scrollIntoView({ block: "start" });
      });
    } catch {
      setError(
        request.signal.reason === "cancelled"
          ? "Analysis cancelled. Your submitted message remains unchanged."
          : request.signal.aborted
            ? "Request timed out prior to completion. Retry or shorten the submitted message."
            : "Network or service error encountered. Your message is preserved; retry when connectivity stabilizes.",
      );
    } finally {
      clearTimeout(timer);
      controllerRef.current = null;
      setBusy(false);
    }
  }

  function analyze() {
    if (!ready || controllerRef.current) return;
    if (text.trim().length < 8 || oversize) {
      setError("Enter a project request between 8 and 5,000 characters.");
      inputRef.current?.focus();
      return;
    }
    if (modified) {
      setConfirmReq({
        title: "Overwrite Manual Review Decisions?",
        description: `Re-evaluating this message will discard ${result?.decisions.length ?? 0} recorded manual override${result?.decisions.length === 1 ? "" : "s"}. Save a project version first if you wish to retain them.`,
        confirmLabel: "Re-evaluate Source Message",
        onConfirm: () => {
          void executeAnalyze();
        },
      });
      return;
    }
    void executeAnalyze();
  }

  function inspect(id: string) {
    setSelected(id);
    setPulseKey((k) => k + 1);
    setView("workspace");
    requestAnimationFrame(() => {
      const mark = leftRef.current?.querySelector("mark");
      if (mark) mark.scrollIntoView({ behavior: "smooth", block: "center", inline: "nearest" });
      else leftRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  function selectFromSource(id: string) {
    setSelected(id);
    setPulseKey((k) => k + 1);
    setFilter("all");
    setExpandedProv(id);
    requestAnimationFrame(() => {
      const card = rightRef.current?.querySelector(`[data-finding-id="${CSS.escape(id)}"]`);
      if (card) card.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  }

  function addRequirement(suggestion = "") {
    const topic = suggestion ? "acceptance" : "deliverables";
    if (suggestion && pending.some((f) => f.id === "acceptance")) {
      openEditor("acceptance");
      setAnswer(suggestion);
      return;
    }
    manualSeqRef.current += 1;
    const suffix =
      typeof globalThis.crypto?.randomUUID === "function"
        ? globalThis.crypto.randomUUID()
        : `m-${manualSeqRef.current}`;
    setTarget({
      id: "manual:" + topic + ":" + suffix,
      topic,
      status: "missing",
      claim: "Specify a requirement formally agreed with the client.",
      reason: "Added manually by reviewer",
      quote: null,
      lineId: null,
      start: null,
      end: null,
    });
    setAnswer(suggestion);
    setDecisionError("");
    editorDialog.current?.showModal();
  }

  function openEditor(id: string) {
    const item = result?.findings.find((f) => f.id === id);
    if (!item) return;
    setDecisionError("");
    setTarget(item);
    const decision = result?.decisions.find((d) => d.findingId === id);
    setAnswer(
      decision?.action === "confirm" ? decision.answer : item.status === "confirmed" ? item.claim : "",
    );
    editorDialog.current?.showModal();
    requestAnimationFrame(() => editorDialog.current?.querySelector("textarea")?.focus());
  }

  function applyReview(next: Review) {
    if (!result) return;
    setHistory((prev) => [...prev.slice(-19), result.decisions]);
    setDraft((d) => ({ ...d, result: next }));
    setSelected("");
  }

  function undo() {
    const previous = history.at(-1);
    if (!result || !previous) return;
    setDraft((d) => ({ ...d, result: replay(result, previous) }));
    setHistory((h) => h.slice(0, -1));
    setSelected("");
  }

  function change(id: string, decision?: Decision) {
    if (!result) return;
    const next = replay(result, updateDecision(result.decisions, id, decision ?? null));
    if (decision && !next.decisions.some((d) => d.findingId === id)) {
      setDecisionError(
        "Provide a concrete value including exact dates or amounts where applicable. Avoid duplicate or excluded statements.",
      );
      return;
    }
    applyReview(next);
    editorDialog.current?.close();
  }

  const targetQuestion =
    result &&
    [...result.questions, ...result.remainingQuestions].find((q) => q.findingId === target?.id);

  // Filtered workspace findings
  const confirmedCount = active.filter((f) => f.status === "confirmed").length;
  const unclearCount = active.filter((f) => f.status === "unclear").length;
  const excludedCount = active.filter((f) => f.status === "excluded").length;
  const missingCount = active.filter((f) => f.status === "missing").length;
  const blockedCount = result?.blockedClaims.length ?? 0;

  const visibleFindings =
    filter === "blocked" ? [] : filter === "all" ? active : active.filter((f) => f.status === filter);
  const visibleBlocked =
    result && (filter === "all" || filter === "blocked") ? result.blockedClaims : [];

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-dvh pb-24 md:pb-14">
        <NavBar
          view={view}
          onViewChange={setView}
          presets={presets}
          onSelectPreset={requestLoadSample}
          onClearDraft={requestClearDraft}
          hasDraft={Boolean(text || result)}
          busy={busy}
          disabled={!ready}
          status={navStatus}
          questionCount={result?.questions.length ?? 0}
          blockedCount={blockedCount}
          accountSlot={
            <Account
              busy={!ready || busy}
              onProjects={(signup) => projectDialog.current?.(signup)}
              onReset={requestClearDraft}
              onExit={clearWorkspace}
              onGuide={() => helpDialog.current?.showModal()}
              onReviews={() => projectDialog.current?.(false, "reviews")}
              onHistory={() => projectDialog.current?.(false, "history")}
            />
          }
          projectsSlot={
            <Projects
              control={projectDialog}
              onExit={clearWorkspace}
              draft={draft}
              disabled={busy || !ready}
              onSave={(project) => setDraft((d) => ({ ...d, project }))}
              onOpen={(next) => {
                setDraft(next);
                setHistory([]);
                setError("");
                setSelected("");
                setFilter("all");
                setView("workspace");
                setEditing(!!next.result && next.text !== next.source);
                setLocal(next.result?.mode === "local");
              }}
            />
          }
        />

        <main
          id="main-workspace"
          className="mx-auto flex w-full max-w-[1440px] flex-col gap-5 px-4 pt-5 sm:px-6 sm:pt-6"
        >
          {/* Compact Hero / Command Strip (Above the Fold) */}
          <section className="flex flex-col gap-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
              <div className="min-w-0">
                <h1 className="text-2xl font-semibold tracking-[-0.03em] text-[#F5F7FA] sm:text-3xl">
                  {draft.project?.title || "Scope Verification Workspace"}
                </h1>
                <p className="mt-1 max-w-2xl text-sm text-[#A8B3C5]">
                  Convert unstructured client correspondence into line-verified scope baselines, deterministic audit records, and prioritized clarifications.
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2 text-xs text-[#A8B3C5]">
                <HardDrive className="size-3.5 text-sky-300" aria-hidden="true" />
                <span role="status">
                  {!storageOk
                    ? "Local storage unavailable · session memory only"
                    : text || result
                      ? "Persisted locally on this device"
                      : "Local browser persistence active"}
                </span>
              </div>
            </div>

            {/* Color-covered Readiness Banner (analyzed) OR 3 Reference Case Cards (pre-analysis) */}
            {hasReview && result ? (
              <div className="br-surface-sapphire flex flex-col gap-4 rounded-2xl p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex min-w-0 items-start gap-3.5">
                  <span
                    className={cn(
                      "flex size-10 shrink-0 items-center justify-center rounded-xl border",
                      readiness.tone === "confirmed" &&
                        "border-sky-400/40 bg-sky-500/20 text-[#7DD3FC]",
                      readiness.tone === "unclear" &&
                        "border-amber-400/40 bg-amber-500/20 text-[#FCD34D]",
                      readiness.tone === "missing" &&
                        "border-rose-400/40 bg-rose-500/20 text-[#FDA4AF]",
                    )}
                  >
                    {readiness.tone === "confirmed" ? (
                      <ShieldCheck className="size-5" aria-hidden="true" />
                    ) : (
                      <ShieldAlert className="size-5" aria-hidden="true" />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-base font-semibold text-white">
                        {readiness.headline}
                      </span>
                      <Badge tone="sapphire">
                        <span className="br-mono">{result.coverage}/7</span> dimensions referenced
                      </Badge>
                      <Badge tone={result.readiness.blockers.length ? "missing" : "confirmed"}>
                        <span className="br-mono">{result.readiness.blockers.length}</span> blocker
                        {result.readiness.blockers.length === 1 ? "" : "s"}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[#CBD5E1]">
                      {readiness.detail}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <Button variant="secondary" size="sm" onClick={() => setView("insights")}>
                    <span>Inspect Charts &amp; Audit</span>
                    <ArrowRight aria-hidden="true" />
                  </Button>
                  <Button variant="primary" size="sm" onClick={() => setView("clarifications")}>
                    <span>Open Inquiry Queue ({result.questions.length})</span>
                  </Button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                {presets.map((p, idx) => {
                  const Icon = p.icon;
                  return (
                    <button
                      key={p.label}
                      type="button"
                      disabled={busy || !ready}
                      onClick={() => requestLoadSample(p.text)}
                      className={cn(
                        "br-focus group flex flex-col gap-2 rounded-2xl border p-4 text-left transition-[background-color,border-color,transform] duration-150 active:scale-[0.99] disabled:opacity-50",
                        idx === 0 &&
                          "border-blue-400/28 bg-[linear-gradient(135deg,#0F1E3D_0%,#11162B_100%)] hover:border-blue-400/50",
                        idx === 1 &&
                          "border-amber-400/24 bg-[linear-gradient(135deg,rgba(245,158,11,0.12)_0%,#10131C_100%)] hover:border-amber-400/45",
                        idx === 2 &&
                          "border-indigo-400/28 bg-[linear-gradient(135deg,rgba(79,70,229,0.18)_0%,#0F1320_100%)] hover:border-indigo-400/50",
                      )}
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <span className="flex size-8 items-center justify-center rounded-lg border border-white/[0.12] bg-black/30 text-sky-200">
                          <Icon className="size-4" aria-hidden="true" />
                        </span>
                        <span className="text-[11px] font-medium text-[#A8B3C5] group-hover:text-white">
                          Load Case →
                        </span>
                      </div>
                      <span className="text-sm font-semibold text-[#F5F7FA]">{p.label}</span>
                      <span className="text-xs leading-relaxed text-[#A8B3C5]">{p.subtitle}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Undo Notification Bar */}
          {hasReview && history.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-400/30 bg-blue-500/[0.10] px-4 py-2.5 text-xs">
              <span role="status" className="text-[#E2E8F0]">
                Working draft updated ·{" "}
                <span className="br-mono font-semibold text-sky-200">
                  {result?.decisions.length}
                </span>{" "}
                manual override{result?.decisions.length === 1 ? "" : "s"} active
              </span>
              <Button variant="secondary" size="xs" onClick={undo}>
                <RotateCcw aria-hidden="true" />
                <span>Undo Last Change</span>
              </Button>
            </div>
          )}

          {/* Active View */}
          <AnimatePresence mode="wait">
            <motion.div
              key={view}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            >
              {view === "workspace" && (
                <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
                  {/* Left Pane: Source Viewer / Input */}
                  <section
                    ref={leftRef}
                    aria-label="Client request"
                    className="min-w-0 lg:sticky lg:top-24 lg:col-span-5"
                  >
                    <SourceViewer
                      text={text}
                      source={source}
                      result={result}
                      hasReview={hasReview}
                      editing={editing}
                      busy={busy}
                      ready={ready}
                      oversize={oversize}
                      error={error}
                      deep={deep}
                      local={local}
                      elapsed={elapsed}
                      selectedId={selected}
                      inspected={inspected}
                      pulseKey={pulseKey}
                      reviewOrigins={draft.reviewOrigins}
                      inputRef={inputRef}
                      importSlot={
                        <ImportRequest
                          current={text}
                          disabled={busy || !ready}
                          onUse={(value, labels, append) => {
                            const prior = append
                              ? split(text).map((_, i) => draft.origins?.[i] || "Client message")
                              : [];
                            const duplicate = prior.some(
                              (p) => p.split(" · ")[0] === labels[0]?.split(" · ")[0],
                            );
                            replaceText(value, [
                              ...prior,
                              ...labels.map((p) =>
                                duplicate ? `Import ${prior.length + 1} · ${p}` : p,
                              ),
                            ]);
                            requestAnimationFrame(() => inputRef.current?.focus());
                          }}
                        />
                      }
                      onReplaceText={replaceText}
                      onPaste={paste}
                      onAnalyze={analyze}
                      onCancelAnalysis={() => controllerRef.current?.abort("cancelled")}
                      onCancelEdit={() => {
                        replaceText(source, draft.reviewOrigins ?? []);
                        setEditing(false);
                      }}
                      onStartEdit={() => {
                        setEditing(true);
                        setSelected("");
                      }}
                      onModeChange={(mode) => {
                        setDeep(mode === "deep");
                        setLocal(mode === "local");
                        setError("");
                      }}
                      onClearHighlight={() => setSelected("")}
                      onSelectFromSource={selectFromSource}
                      onOpenAudit={() => setView("insights")}
                      onOpenEditor={openEditor}
                      onClearDraft={requestClearDraft}
                      onFocusResults={() => rightRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })}
                    />
                  </section>

                  {/* Right Pane: Findings, KPIs & Conflict Alerts */}
                  <section
                    ref={rightRef}
                    aria-label="Analysis results"
                    className="flex min-w-0 flex-col gap-4 lg:col-span-7"
                  >
                    {!hasReview || !result ? (
                      <Card surface="obsidian" className="br-dot-grid flex min-h-[460px] flex-col items-center justify-center p-8 text-center">
                        {busy ? (
                          <div className="flex w-full max-w-md flex-col gap-4" role="status">
                            <div className="mx-auto flex size-12 items-center justify-center rounded-2xl border border-blue-400/35 bg-blue-500/18 text-sky-300">
                              <Sparkles className="size-5 animate-pulse motion-reduce:animate-none" aria-hidden="true" />
                            </div>
                            <h2 className="text-lg font-semibold text-[#F5F7FA]">
                              Extracting &amp; Verifying Claims…
                            </h2>
                            <p className="text-xs leading-relaxed text-[#A8B3C5]">
                              {elapsed < 12
                                ? "Parsing source lines, verifying exact quote offsets, and evaluating core dependencies."
                                : "Awaiting extended model verification. You may cancel at any time; your text remains intact."}{" "}
                              <span className="br-mono text-sky-300">({elapsed}s)</span>
                            </p>
                            <div className="flex flex-col gap-2.5 pt-2">
                              <div className="br-skeleton h-14 w-full rounded-xl" />
                              <div className="br-skeleton h-14 w-full rounded-xl" />
                              <div className="br-skeleton h-14 w-4/5 rounded-xl" />
                            </div>
                          </div>
                        ) : (
                          <div className="flex max-w-md flex-col items-center gap-4" role="status">
                            <Illustration />
                            <h2 className="text-xl font-semibold tracking-[-0.02em] text-[#F5F7FA]">
                              {editing
                                ? "Previous Verified Review Preserved"
                                : "Evidence Verification Ready"}
                            </h2>
                            <p className="text-sm leading-relaxed text-[#A8B3C5]">
                              {editing
                                ? "Revise the source message and select Analyze Message to update findings, or cancel to return to the active baseline."
                                : "Select one of the three reference cases above, import a document or voice note, or paste a client message to begin verification."}
                            </p>
                          </div>
                        )}
                      </Card>
                    ) : (
                      <>
                        {/* Semantic KPI Strip (color-covered cards, zero green) */}
                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                          {(
                            [
                              ["confirmed", "Confirmed", confirmedCount, ShieldCheck, "confirmed"],
                              ["unclear", "Unclear", unclearCount, CircleAlert, "unclear"],
                              ["excluded", "Out of Scope", excludedCount, CircleMinus, "excluded"],
                              ["missing", "Missing / Blocked", missingCount + blockedCount, CircleDashed, "missing"],
                            ] as const
                          ).map(([fKey, label, count, Icon, surface]) => (
                            <button
                              key={fKey}
                              type="button"
                              onClick={() => setFilter(fKey)}
                              className="br-focus rounded-2xl text-left transition-transform duration-150 active:scale-[0.98]"
                            >
                              <Card surface={surface} className="p-4">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-[11px] font-medium text-[#E2E8F0]">
                                    {label}
                                  </span>
                                  <Icon
                                    className="size-4 shrink-0"
                                    style={{ color: statusMeta[surface].color }}
                                    aria-hidden="true"
                                  />
                                </div>
                                <p className="br-mono mt-2 text-2xl font-bold tracking-tight text-white">
                                  {count}
                                </p>
                              </Card>
                            </button>
                          ))}
                        </div>

                        {/* Two-part Readiness Callout */}
                        {metrics && (
                          <ReadinessCallout
                            referencedTopics={metrics.referencedTopics}
                            blockerTopics={metrics.blockerTopics}
                            readyToQuote={result.readiness.readyToQuote}
                            partial={result.partial}
                            summary={readiness.detail}
                          />
                        )}

                        {/* Second-pass status notice */}
                        {result.secondPass && (
                          <div
                            role="status"
                            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-400/28 bg-indigo-500/[0.10] px-4 py-2.5 text-xs text-indigo-100"
                          >
                            <span>
                              {result.secondPass === "complete"
                                ? `Second-pass audit complete · ${result.findings.filter((f) => f.status !== "missing" && f.check === "missed").length} potential omission(s) · ${result.findings.filter((f) => f.status !== "missing" && f.check === "questioned").length} interpretation(s) flagged.`
                                : "Second-pass review unavailable. First-pass verified findings remain preserved."}
                            </span>
                          </div>
                        )}

                        {/* Deadline-vs-Scope Clash Warnings */}
                        {result.conflicts.map((conflict) => (
                          <Card key={conflict.findingId} surface="missing" className="p-4">
                            <div className="flex items-start gap-3">
                              <TriangleAlert
                                className="mt-0.5 size-4 shrink-0 text-[#FDA4AF]"
                                aria-hidden="true"
                              />
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <h3 className="text-xs font-semibold text-[#FFE4E6]">
                                    Scope / Schedule Conflict Warning
                                  </h3>
                                  <Badge tone="missing">Resolution Required</Badge>
                                </div>
                                <p className="mt-1 text-xs leading-relaxed text-[#FECDD3]">
                                  {conflict.reason}
                                </p>
                                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                                  {conflict.relatedIds.map((rid) => {
                                    const ev = result.findings.find((f) => f.id === rid);
                                    if (!ev?.quote) return null;
                                    return (
                                      <button
                                        key={rid}
                                        type="button"
                                        onClick={() => inspect(rid)}
                                        className="br-focus inline-flex items-center gap-1.5 rounded-lg border border-rose-400/35 bg-black/30 px-2 py-1 text-[11px] text-[#FFE4E6] transition-colors hover:bg-rose-500/20"
                                      >
                                        <LineBadge lineId={ev.lineId} tone="missing" />
                                        <span className="max-w-52 truncate">“{ev.quote}”</span>
                                      </button>
                                    );
                                  })}
                                  <Button
                                    variant="secondary"
                                    size="xs"
                                    onClick={() => openEditor(conflict.findingId)}
                                  >
                                    Resolve Conflict
                                  </Button>
                                </div>
                              </div>
                            </div>
                          </Card>
                        ))}

                        {/* Cross-source disagreements */}
                        {crossSource(result, draft.reviewOrigins ?? []).map((c) => (
                          <details
                            key={c.findingId}
                            className="rounded-xl border border-amber-400/30 bg-amber-500/[0.08] p-3.5 text-xs"
                          >
                            <summary className="cursor-pointer font-semibold text-[#FCD34D]">
                              Cross-Source Disagreement · {c.reason}
                            </summary>
                            <div className="mt-2 flex flex-col gap-1.5 text-[#E2E8F0]">
                              {c.evidence.map((e, i) => (
                                <p key={i}>
                                  {e.origin} · {formatLineId(e.line)} · “{e.quote}”
                                </p>
                              ))}
                              <Button
                                variant="sapphire"
                                size="xs"
                                className="mt-1 self-start"
                                onClick={() => openEditor(c.findingId)}
                              >
                                Resolve Conflict
                              </Button>
                            </div>
                          </details>
                        ))}

                        {/* Sliding Filter Bar */}
                        <div className="overflow-x-auto pb-1">
                          <SegmentedControl<WorkspaceFilter>
                            id="finding-filter"
                            ariaLabel="Filter findings by status"
                            size="sm"
                            value={filter}
                            onChange={setFilter}
                            options={[
                              { value: "all", label: "All", count: active.length + blockedCount },
                              {
                                value: "confirmed",
                                label: "Confirmed",
                                count: confirmedCount,
                                tone: "confirmed",
                              },
                              {
                                value: "unclear",
                                label: "Unclear",
                                count: unclearCount,
                                tone: "unclear",
                              },
                              {
                                value: "excluded",
                                label: "Out of Scope / Later",
                                count: excludedCount,
                                tone: "excluded",
                              },
                              {
                                value: "missing",
                                label: "Missing",
                                count: missingCount,
                                tone: "missing",
                              },
                              {
                                value: "blocked",
                                label: "Blocked",
                                count: blockedCount,
                                tone: "missing",
                              },
                            ]}
                          />
                        </div>

                        {/* Blocked for Review Downgraded Notices */}
                        {visibleBlocked.length > 0 && (
                          <div className="flex flex-col gap-2.5">
                            {visibleBlocked.map((claim) => (
                              <article
                                key={claim.id}
                                data-finding-id={claim.id}
                                className={cn(
                                  "flex flex-col gap-2.5 rounded-2xl border p-4",
                                  selected === claim.id
                                    ? "border-rose-400/65 bg-rose-500/[0.16]"
                                    : "border-rose-400/35 bg-rose-500/[0.09]",
                                )}
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <StatusBadge status="blocked" label="Blocked for Review" />
                                    <Badge tone="neutral">{formalTopicLabels[claim.topic]}</Badge>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => inspect(claim.id)}
                                    className="br-focus inline-flex items-center gap-1.5 rounded-lg border border-rose-400/35 bg-black/30 px-2 py-1 text-[11px] text-[#FDA4AF] hover:bg-rose-500/20"
                                  >
                                    <LineBadge lineId={claim.lineId} tone="blocked" />
                                    <span>Inspect Line</span>
                                  </button>
                                </div>
                                <h3 className="text-sm font-semibold text-[#FFE4E6]">
                                  {claim.claim}
                                </h3>
                                <p className="text-xs leading-relaxed text-[#FECDD3]">
                                  {claim.blockedReason}
                                </p>
                                <ProvenancePanel
                                  lineId={claim.lineId}
                                  quote={claim.quote}
                                  blockedReason={claim.blockedReason}
                                  status={claim.status}
                                  reason={claim.reason}
                                  support={claim.support ? supportLabels[claim.support] : undefined}
                                />
                              </article>
                            ))}
                          </div>
                        )}

                        {/* Structured Finding Cards */}
                        <div className="flex flex-col gap-2.5">
                          {visibleFindings.length === 0 && visibleBlocked.length === 0 && (
                            <Card surface="obsidian" className="p-6 text-center text-xs text-[#A8B3C5]">
                              No findings match the active classification filter.
                            </Card>
                          )}
                          {visibleFindings.map((f) => {
                            const isSelected = selected === f.id;
                            const showProv = expandedProv === f.id;
                            const conflict = result.conflicts.find((c) => c.findingId === f.id);
                            return (
                              <article
                                key={f.id}
                                data-finding-id={f.id}
                                className={cn(
                                  "flex flex-col gap-2.5 rounded-2xl border p-4 transition-[background-color,border-color,box-shadow] duration-150",
                                  isSelected
                                    ? "border-blue-400/60 bg-blue-500/[0.11] shadow-[0_0_0_1px_rgba(59,130,246,0.28)]"
                                    : "border-white/[0.08] bg-[#0F131C] hover:border-white/[0.15]",
                                )}
                              >
                                <div className="flex flex-wrap items-start justify-between gap-2">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <StatusBadge status={f.status} />
                                    <Badge tone="neutral">{formalTopicLabels[f.topic]}</Badge>
                                    {"phase" in f && f.phase && (
                                      <Badge tone="excluded">{phaseLabels[f.phase]}</Badge>
                                    )}
                                    {"intent" in f && f.intent && (
                                      <Badge tone="indigo">{intentLabels[f.intent]}</Badge>
                                    )}
                                    {"support" in f && f.support && (
                                      <Badge tone="sapphire">{supportLabels[f.support]}</Badge>
                                    )}
                                    {f.manual && <Badge tone="sapphire">User Confirmed</Badge>}
                                  </div>
                                  {(f.status !== "excluded" || f.manual) && (
                                    <Button
                                      variant={f.status === "confirmed" ? "ghost" : "sapphire"}
                                      size="xs"
                                      aria-label={`${f.status === "confirmed" || f.status === "excluded" ? "Edit" : "Resolve"} ${f.claim}`}
                                      onClick={() => openEditor(f.id)}
                                    >
                                      {f.status === "confirmed" || f.status === "excluded" ? (
                                        <>
                                          <Pencil aria-hidden="true" />
                                          <span>Edit</span>
                                        </>
                                      ) : (
                                        <>
                                          <span>Resolve</span>
                                          <ChevronRight aria-hidden="true" />
                                        </>
                                      )}
                                    </Button>
                                  )}
                                </div>

                                <div className="flex flex-col gap-1">
                                  <h3 className="text-sm font-semibold leading-snug text-[#F5F7FA]">
                                    {f.claim}
                                  </h3>
                                  {"english" in f && f.english && (
                                    <p className="text-xs text-sky-200">
                                      Suggested translation: {f.english}
                                    </p>
                                  )}
                                  {!f.manual && (f.status === "unclear" || conflict) && (
                                    <p className="text-xs leading-relaxed text-[#A8B3C5]">
                                      {f.reason}
                                    </p>
                                  )}
                                </div>

                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  {f.quote ? (
                                    <button
                                      type="button"
                                      onClick={() => inspect(f.id)}
                                      className="br-focus inline-flex max-w-full items-center gap-2 rounded-lg border border-white/[0.08] bg-black/30 px-2.5 py-1.5 text-left text-xs text-[#CBD5E1] transition-colors hover:border-blue-400/40 hover:bg-blue-500/10"
                                    >
                                      <LineBadge lineId={f.lineId} tone={f.status} />
                                      <span className="truncate">“{f.quote}”</span>
                                    </button>
                                  ) : (
                                    <span className="text-[11px] text-[#748096]">
                                      No source citation recorded
                                    </span>
                                  )}
                                  <button
                                    type="button"
                                    aria-expanded={showProv}
                                    onClick={() => setExpandedProv(showProv ? "" : f.id)}
                                    className="br-focus inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-[#A8B3C5] hover:bg-white/[0.06] hover:text-white"
                                  >
                                    <span>Provenance</span>
                                    <ChevronDown
                                      className={cn(
                                        "size-3.5 transition-transform duration-150",
                                        showProv && "rotate-180",
                                      )}
                                      aria-hidden="true"
                                    />
                                  </button>
                                </div>

                                {showProv && (
                                  <ProvenancePanel
                                    lineId={f.lineId}
                                    quote={f.quote}
                                    status={f.status}
                                    reason={f.reason}
                                    isManual={f.manual}
                                    support={"support" in f && f.support ? supportLabels[f.support] : undefined}
                                  />
                                )}
                              </article>
                            );
                          })}
                        </div>

                        {/* Supplementary Risk & Acceptance Criteria Tools */}
                        {(risks(result).length > 0 ||
                          criteria(result).length > 0 ||
                          result.decisions.some((d) => d.action === "dismiss")) && (
                          <div className="flex flex-col gap-2.5 pt-1">
                            {risks(result).length > 0 && (
                              <details className="rounded-xl border border-white/[0.08] bg-[#11151E] p-3.5 text-xs">
                                <summary className="cursor-pointer font-semibold text-[#FCD34D]">
                                  Project Risk Register ({risks(result).length})
                                </summary>
                                <div className="mt-2.5 flex flex-col gap-2">
                                  {risks(result).map((item) => (
                                    <div
                                      key={item.id}
                                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/[0.07] bg-black/25 p-2.5"
                                    >
                                      <div className="min-w-0 flex-1">
                                        <p className="font-medium text-[#F5F7FA]">
                                          <span className="mr-1.5 text-[#FDA4AF]">
                                            {item.severity}
                                          </span>
                                          · {item.title}
                                        </p>
                                        <p className="mt-0.5 text-[#A8B3C5]">{item.impact}</p>
                                      </div>
                                      <Button
                                        variant="ghost"
                                        size="xs"
                                        onClick={() => openEditor(item.id)}
                                      >
                                        Resolve
                                      </Button>
                                    </div>
                                  ))}
                                </div>
                              </details>
                            )}

                            {criteria(result).length > 0 && (
                              <details className="rounded-xl border border-white/[0.08] bg-[#11151E] p-3.5 text-xs">
                                <summary className="cursor-pointer font-semibold text-sky-200">
                                  Suggested Acceptance Criteria (Illustrative Only)
                                </summary>
                                <div className="mt-2.5 flex flex-col gap-2">
                                  {criteria(result).map((s) => (
                                    <div
                                      key={s}
                                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/[0.07] bg-black/25 p-2.5"
                                    >
                                      <span className="min-w-0 flex-1 text-[#E2E8F0]">{s}</span>
                                      <Button
                                        variant="sapphire"
                                        size="xs"
                                        onClick={() => addRequirement(s)}
                                      >
                                        Review Suggestion
                                      </Button>
                                    </div>
                                  ))}
                                </div>
                              </details>
                            )}

                            {result.decisions.some((d) => d.action === "dismiss") && (
                              <details className="rounded-xl border border-white/[0.08] bg-[#11151E] p-3.5 text-xs">
                                <summary className="cursor-pointer font-semibold text-[#CBD5E1]">
                                  Not Applicable / Dismissed Entries (
                                  {result.decisions.filter((d) => d.action === "dismiss").length})
                                </summary>
                                <div className="mt-2.5 flex flex-col gap-2">
                                  {result.decisions
                                    .filter((d) => d.action === "dismiss")
                                    .map((d) => (
                                      <div
                                        key={d.findingId}
                                        className="flex items-center justify-between gap-2 rounded-lg border border-white/[0.07] bg-black/25 p-2.5"
                                      >
                                        <span className="text-[#E2E8F0]">
                                          {result.findings.find((f) => f.id === d.findingId)?.claim ??
                                            d.findingId}
                                        </span>
                                        <Button
                                          variant="secondary"
                                          size="xs"
                                          onClick={() => change(d.findingId)}
                                        >
                                          <RotateCcw aria-hidden="true" />
                                          <span>Restore Defaults</span>
                                        </Button>
                                      </div>
                                    ))}
                                </div>
                              </details>
                            )}
                          </div>
                        )}

                        <PipelineMethodology className="mt-1" />
                      </>
                    )}
                  </section>
                </div>
              )}

              {view === "insights" && (
                <InsightsView
                  result={result}
                  source={source}
                  activeRows={active}
                  origins={draft.reviewOrigins}
                  selectedId={selected}
                  onInspect={inspect}
                />
              )}

              {view === "brief" && (
                <BriefView
                  result={result}
                  activeRows={active}
                  projectTitle={draft.project?.title ?? ""}
                  plain={plain}
                  onPlainChange={setPlain}
                  onOpenEditor={openEditor}
                  onAddRequirement={addRequirement}
                  onChangeDecision={change}
                />
              )}

              {view === "clarifications" && (
                <ClarificationsView
                  result={result}
                  channel={channel}
                  onChannelChange={setChannel}
                  onOpenEditor={openEditor}
                  onApplyReply={applyReview}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </main>

        {/* Formal Help / Methodology Dialog */}
        <dialog ref={helpDialog} aria-labelledby="br-help-title" className="w-[min(92vw,540px)]">
          <div className="flex flex-col gap-5 p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id="br-help-title" className="text-lg font-semibold text-[#F5F7FA]">
                  Operating Procedure &amp; Verification Safeguards
                </h2>
                <p className="mt-1 text-xs text-[#A8B3C5]">
                  BriefReady combines structured AI extraction with deterministic verification and human review.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close help"
                onClick={() => helpDialog.current?.close()}
                className="br-focus rounded-lg p-1.5 text-[#748096] hover:bg-white/[0.06] hover:text-white"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>
            <ol className="flex flex-col gap-3 text-xs leading-relaxed text-[#CBD5E1]">
              <li className="rounded-xl border border-white/[0.08] bg-[#11151E] p-3">
                <span className="br-mono mr-2 font-semibold text-sky-300">01</span>
                Submit a single client message, import a supported document or audio note, or load a reference case. Exclude sensitive credentials or confidential identifiers prior to analysis.
              </li>
              <li className="rounded-xl border border-white/[0.08] bg-[#11151E] p-3">
                <span className="br-mono mr-2 font-semibold text-sky-300">02</span>
                Execute evaluation. Select any finding citation to illuminate its verbatim line reference (S1, S2, …) in the source panel and inspect deterministic provenance checks.
              </li>
              <li className="rounded-xl border border-white/[0.08] bg-[#11151E] p-3">
                <span className="br-mono mr-2 font-semibold text-sky-300">03</span>
                Resolve open dependencies, mark non-applicable dimensions, or paste a client reply to stage diff-reviewed updates. Manual overrides remain guarded prior to re-evaluation.
              </li>
              <li className="rounded-xl border border-white/[0.08] bg-[#11151E] p-3">
                <span className="br-mono mr-2 font-semibold text-sky-300">04</span>
                Export the verified brief (Plain Text, Markdown, or PDF) and copy formatted inquiries for WhatsApp, Slack, or Formal Email. No message is ever transmitted automatically.
              </li>
            </ol>
            <div className="flex justify-end">
              <Button variant="primary" onClick={() => helpDialog.current?.close()}>
                Acknowledge
              </Button>
            </div>
          </div>
        </dialog>

        {/* Formal Requirement Editor Dialog */}
        <dialog ref={editorDialog} aria-labelledby="br-editor-title" className="w-[min(92vw,520px)]">
          {target && (
            <form
              className="flex flex-col gap-4 p-6"
              onSubmit={(e) => {
                e.preventDefault();
                if (answer.trim()) {
                  change(target.id, {
                    findingId: target.id,
                    action: "confirm",
                    answer: answer.trim(),
                  });
                }
              }}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex flex-col gap-1">
                  <Badge tone="indigo" className="self-start">
                    {formalTopicLabels[target.topic]}
                  </Badge>
                  <h2 id="br-editor-title" className="text-base font-semibold text-[#F5F7FA]">
                    Record Confirmed Requirement
                  </h2>
                </div>
                <button
                  type="button"
                  aria-label="Close editor"
                  onClick={() => editorDialog.current?.close()}
                  className="br-focus rounded-lg p-1.5 text-[#748096] hover:bg-white/[0.06] hover:text-white"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              </div>

              {target.id.startsWith("manual:") && !result?.findings.some((f) => f.id === target.id) && (
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="br-req-topic" className="text-xs font-medium text-[#A8B3C5]">
                    Scope Dimension
                  </label>
                  <select
                    id="br-req-topic"
                    aria-label="Requirement topic"
                    value={target.topic}
                    onChange={(e) => {
                      const nextTopic = e.target.value as Topic;
                      setTarget({
                        ...target,
                        topic: nextTopic,
                        id: "manual:" + nextTopic + ":" + target.id.split(":")[2],
                      });
                    }}
                    className="br-field-input"
                  >
                    {orderedTopics.map((id) => (
                      <option key={id} value={id}>
                        {formalTopicLabels[id]}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <p className="text-sm leading-relaxed text-[#E2E8F0]">
                {targetQuestion?.question ?? target.claim}
              </p>

              {(targetQuestion?.options.length ?? 0) > 0 && targetQuestion && (
                <p className="rounded-xl border border-amber-400/25 bg-amber-500/[0.08] px-3 py-2 text-xs text-[#FCD34D]">
                  Example options (not agreed yet): {targetQuestion.options.join(" · ")}
                </p>
              )}

              {target.quote && (
                <blockquote className="rounded-xl border border-white/[0.10] bg-black/30 px-3.5 py-2.5 text-xs leading-relaxed text-[#CBD5E1]">
                  {target.lineId && (
                    <span className="mr-2">
                      <LineBadge lineId={target.lineId} />
                    </span>
                  )}
                  “{target.quote}”
                </blockquote>
              )}

              <div className="flex flex-col gap-1.5">
                <label htmlFor="answer" className="text-xs font-semibold text-[#E2E8F0]">
                  Confirmed Detail (User Supplied)
                </label>
                <textarea
                  id="answer"
                  value={answer}
                  maxLength={500}
                  onChange={(e) => setAnswer(e.target.value)}
                  placeholder="Enter the agreed requirement in full, including exact dates or figures…"
                  className="br-field-input min-h-28 resize-y"
                />
                {decisionError ? (
                  <p className="flex items-start gap-1.5 text-xs text-[#FDA4AF]" role="alert">
                    <Ban className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                    <span>{decisionError}</span>
                  </p>
                ) : (
                  <p className="text-[11px] text-[#748096]">
                    Entries confirmed here are attributed as user supplied and replayed against immutable source citations.
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] pt-4">
                <div className="flex flex-wrap items-center gap-2">
                  {!target.id.startsWith("manual:") && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        change(target.id, { findingId: target.id, action: "dismiss" })
                      }
                    >
                      Doesn&apos;t apply to this job
                    </Button>
                  )}
                  {result?.decisions.some((d) => d.findingId === target.id) && (
                    <Button variant="secondary" size="sm" onClick={() => change(target.id)}>
                      {target.id.startsWith("manual:") ? "Remove Requirement" : "Restore Defaults"}
                    </Button>
                  )}
                </div>
                <Button variant="primary" size="md" type="submit" disabled={!answer.trim()}>
                  <CircleCheck aria-hidden="true" />
                  <span>Confirm Detail</span>
                </Button>
              </div>
            </form>
          )}
        </dialog>

        {/* Formal macOS-style Confirmation Modal */}
        <ConfirmDialog request={confirmReq} onClose={() => setConfirmReq(null)} />
      </div>
    </MotionConfig>
  );
}
