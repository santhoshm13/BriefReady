"use client";

import * as React from "react";
import { MotionConfig, motion, AnimatePresence } from "framer-motion";
import {
  AlertTriangle,
  ArrowRight,
  ChevronRight,
  CircleCheck,
  CircleHelp,
  FolderOpen,
  HardDrive,
  LayoutGrid,
  MessagesSquare,
  Pencil,
  Plus,
  RotateCcw,
  ScanSearch,
  ShieldCheck,
  Trash2,
  X,
  FileText,
} from "lucide-react";
import type { User } from "@supabase/supabase-js";
import type { Decision, Finding, Status, Topic } from "@/lib/contracts";
import { replay, reviewRows, LIMIT } from "@/lib/workspace/review";
import { updateDecision, type Review } from "@/lib/rules";
import { display, formatBrief, formatQuestions } from "@/lib/outputs";
import { criteria, risks } from "@/lib/rules/guidance";
import { alignSources, crossSource, split } from "@/lib/workspace/sources";
import { cloud, type Draft } from "@/lib/workspace/projects";
import { auditEvidence } from "@/lib/ai/audit";
import { formatLineId, formalTopicLabels, orderedTopics } from "@/lib/ui/signals";
import { LandingPage } from "./landing-page";
import { SmartIntake, type IntakePreset } from "./smart-intake";
import { ReadinessGate, ScopeInstruments } from "./scope-instruments";
import { ProjectsDashboard } from "./projects-dashboard";
import { Audit } from "./audit";
import { Reply } from "./reply";
import { ImportRequest } from "./import";
import { DownloadBrief } from "./download";
import { Account } from "./account";
import { Illustration } from "./illustration";
import { BrandMark } from "./ui/brand-mark";
import { Button } from "./ui/button";
import { LineBadge, Pill, StatusBadge } from "./ui/badge";
import { SegmentedControl } from "./ui/segmented-control";
import { ConfirmDialog, type ConfirmRequest } from "./ui/confirm-dialog";
import { CopyButton } from "./ui/copy-button";
import { cn } from "@/lib/ui/cn";

const PRESETS: readonly IntakePreset[] = [
  {
    label: "Bakery site",
    subtitle: "Vague modifiers, deferred online payments, missing fulfilment & budget.",
    icon: "bakery",
    text: "Build a modern website for my bakery with a menu page and standard online ordering quickly.\nWe do NOT need online payments yet.",
  },
  {
    label: "Online store",
    subtitle: "Contradictory 3 vs 5 pages, urgent deadline, login exclusion, future tracking.",
    icon: "store",
    text: "I need a store with 3 pages and guest checkout. We need to launch tomorrow.\nActually, we need exactly 5 pages at launch. No customer login.\nMaybe add order tracking later.",
  },
  {
    label: "Portfolio",
    subtitle: "Clear deliverable, owner, calendar deadline, budget, and acceptance test.",
    icon: "portfolio",
    text: "Build a one-page portfolio with a contact form.\nI supply copy and photos. You deploy to my hosting by 10 February 2027.\nBudget ₹8,000. Done when a test message reaches my inbox.",
  },
];

// Frozen localStorage key & JSON contract.
const STORAGE_KEY = "briefready.draft.v1";
const blank: Draft = { text: "", source: "", result: null };

type EntryMode = "landing" | "guest" | "auth";
type AppView = "projects" | "workspace" | "instruments" | "brief" | "questions";
type FindingFilter = "all" | Status | "blocked";
type Channel = "plain" | "whatsapp" | "slack" | "email";

const emptySub = () => () => {};
function useIsClient() {
  return React.useSyncExternalStore(
    emptySub,
    () => true,
    () => false,
  );
}

export default function Workspace() {
  const isClient = useIsClient();
  const [entryMode, setEntryMode] = React.useState<EntryMode>("landing");
  const [user, setUser] = React.useState<User | null>(null);
  const [draft, setDraft] = React.useState<Draft>(blank);
  const [history, setHistory] = React.useState<Decision[][]>([]);
  const { text, source, result } = draft;
  const [ready, setReady] = React.useState(false);
  const [storageOk, setStorageOk] = React.useState(true);
  const [busy, setBusy] = React.useState(false);
  const [elapsed, setElapsed] = React.useState(0);
  const [error, setError] = React.useState("");
  const [view, setView] = React.useState<AppView>("workspace");
  const [filter, setFilter] = React.useState<FindingFilter>("all");
  const [topicFilter, setTopicFilter] = React.useState<Topic | "">("");
  const [editing, setEditing] = React.useState(false);
  const [selected, setSelected] = React.useState("");
  const [pulseKey, setPulseKey] = React.useState(0);
  const [target, setTarget] = React.useState<Finding>();
  const [answer, setAnswer] = React.useState("");
  const [plain, setPlain] = React.useState(true);
  const [channel, setChannel] = React.useState<Channel>("whatsapp");
  const [decisionError, setDecisionError] = React.useState("");
  const [confirmReq, setConfirmReq] = React.useState<ConfirmRequest | null>(null);

  // Auth dialog state (real Supabase auth)
  const authDialogRef = React.useRef<HTMLDialogElement>(null);
  const [authSignup, setAuthSignup] = React.useState(false);
  const [authBusy, setAuthBusy] = React.useState(false);
  const [authNotice, setAuthNotice] = React.useState("");
  const [authError, setAuthError] = React.useState("");

  const helpDialogRef = React.useRef<HTMLDialogElement>(null);
  const editorDialogRef = React.useRef<HTMLDialogElement>(null);
  const inputRef = React.useRef<HTMLTextAreaElement>(null);
  const leftRef = React.useRef<HTMLElement>(null);
  const rightRef = React.useRef<HTMLElement>(null);
  const controllerRef = React.useRef<AbortController | null>(null);
  const manualSeqRef = React.useRef(0);

  // Subscribe to real Supabase auth state
  React.useEffect(() => {
    if (!cloud) return;
    const sub = cloud.auth.onAuthStateChange((_event, session) => {
      const nextUser = session?.user ?? null;
      setUser(nextUser);
      if (nextUser) {
        setEntryMode("auth");
      }
    });
    return () => sub.data.subscription.unsubscribe();
  }, []);

  // Elapsed timer while analyzing
  React.useEffect(() => {
    if (!busy) return;
    const started = Date.now();
    const timer = setInterval(() => setElapsed(Math.floor((Date.now() - started) / 1000)), 1000);
    return () => clearInterval(timer);
  }, [busy]);

  // Restore saved localStorage draft & URL mode hint after hydration
  React.useEffect(() => {
    const id = setTimeout(() => {
      try {
        const params = new URLSearchParams(window.location.search);
        if (params.get("mode") === "guest") setEntryMode("guest");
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
              setError("Recovered your message. Analyze it again to rebuild the review.");
            }
          } else if (typeof value?.text === "string") {
            setDraft({ ...blank, text: value.text });
            setError("Recovered your message. Analyze it again to rebuild the review.");
          } else {
            setError("The saved draft could not be read. Paste your request to start again.");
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
  const isSignedIn = entryMode === "auth" && !!user;

  function enterGuest() {
    setEntryMode("guest");
    setView("workspace");
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("mode", "guest");
      window.history.replaceState({}, "", url.toString());
    }
  }

  function openSignIn(signup = false) {
    setAuthSignup(signup);
    setAuthError("");
    setAuthNotice("");
    if (user) {
      setEntryMode("auth");
      setView("projects");
      return;
    }
    authDialogRef.current?.showModal();
  }

  function replaceText(value: string, origins?: string[]) {
    setDraft((d) => ({
      ...d,
      origins: origins ?? (d.origins?.length ? alignSources(d.text, value, d.origins) : undefined),
      text: value.replace(/\r\n?/g, "\n"),
    }));
    setError("");
  }

  function loadPreset(value: string) {
    if (text.trim() && value !== text) {
      setConfirmReq({
        title: "Replace Current Request?",
        description: "Loading this starter scenario will replace the current message text.",
        confirmLabel: "Load Scenario",
        onConfirm: () => {
          replaceText(value, []);
          inputRef.current?.focus();
        },
      });
      return;
    }
    replaceText(value, []);
    inputRef.current?.focus();
  }

  async function paste() {
    try {
      const pasted = await navigator.clipboard.readText();
      if (!pasted.trim()) {
        setError("Your clipboard is empty. Paste or type a request.");
        return;
      }
      loadPreset(pasted);
    } catch {
      inputRef.current?.focus();
      setError("Clipboard access is unavailable. Paste directly into the message box.");
    }
  }

  function clearWorkspace() {
    setDraft(blank);
    setHistory([]);
    setAnswer("");
    setTarget(undefined);
    setError("");
    setView("workspace");
    setFilter("all");
    setTopicFilter("");
    setSelected("");
    setEditing(false);
    requestAnimationFrame(() => inputRef.current?.focus());
  }

  function requestClear() {
    if (!text && !result) return;
    setConfirmReq({
      title: "Clear Local Working Draft?",
      description: isSignedIn
        ? "This removes the local message and unsaved edits from this browser. Saved versions in your account remain intact."
        : "This removes your current message, verified review, and manual edits from this browser.",
      confirmLabel: "Clear draft",
      onConfirm: clearWorkspace,
    });
  }

  async function executeAnalyze() {
    if (controllerRef.current) return;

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
        body: JSON.stringify({ text }),
        signal: request.signal,
      });
      const data = await response.json();
      request.signal.throwIfAborted();
      if (!response.ok) {
        setError(data.error?.message || "Unable to analyze this request. Try again.");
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
      setTopicFilter("");
      setEditing(false);
      setView("workspace");
    } catch {
      setError(
        request.signal.reason === "cancelled"
          ? "Analysis cancelled. Your message is unchanged."
          : request.signal.aborted
            ? "Analysis timed out. Try again or shorten the request."
            : "Couldn’t finish the analysis. Your request is safe. Check your connection and retry.",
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
        title: "Replace Manual Review Decisions?",
        description: "A new analysis will replace your manual decisions. Continue?",
        confirmLabel: "Analyze request",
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
      if (mark) mark.scrollIntoView({ behavior: "smooth", block: "center" });
      else leftRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  function selectFromSource(id: string) {
    setSelected(id);
    setPulseKey((k) => k + 1);
    setFilter("all");
    setTopicFilter("");
    requestAnimationFrame(() => {
      const el = rightRef.current?.querySelector(`[data-finding-id="${CSS.escape(id)}"]`);
      if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  }

  function addRequirement(suggestion = "") {
    const topic: Topic = suggestion ? "acceptance" : "deliverables";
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
      claim: "Add a requirement agreed with the client.",
      reason: "Added by you",
      quote: null,
      lineId: null,
      start: null,
      end: null,
    });
    setAnswer(suggestion);
    setDecisionError("");
    editorDialogRef.current?.showModal();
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
    editorDialogRef.current?.showModal();
    requestAnimationFrame(() => editorDialogRef.current?.querySelector("textarea")?.focus());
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
        "Enter a specific answer. Use an exact date or amount where needed. Avoid duplicate or excluded requirements.",
      );
      return;
    }
    applyReview(next);
    editorDialogRef.current?.close();
  }

  const targetQuestion =
    result &&
    [...result.questions, ...result.remainingQuestions].find((q) => q.findingId === target?.id);
  const briefText = result ? formatBrief(result, plain ? "plain" : "markdown") : "";

  const confirmedCount = active.filter((f) => f.status === "confirmed").length;
  const unclearCount = active.filter((f) => f.status === "unclear").length;
  const excludedCount = active.filter((f) => f.status === "excluded").length;
  const missingCount = active.filter((f) => f.status === "missing").length;
  const blockedCount = result?.blockedClaims.length ?? 0;

  const visibleFindings = active.filter((f) => {
    if (topicFilter && f.topic !== topicFilter) return false;
    if (filter === "blocked") return false;
    return filter === "all" || f.status === filter;
  });
  const visibleBlocked =
    result && (filter === "all" || filter === "blocked")
      ? result.blockedClaims.filter((b) => !topicFilter || b.topic === topicFilter)
      : [];

  const navOptions = isSignedIn
    ? [
        { value: "projects" as const, label: "Projects", icon: FolderOpen },
        { value: "workspace" as const, label: "Workspace", icon: LayoutGrid },
        {
          value: "instruments" as const,
          label: "Audit",
          icon: ScanSearch,
          count: blockedCount > 0 ? blockedCount : undefined,
        },
        { value: "brief" as const, label: "Brief", icon: FileText },
        {
          value: "questions" as const,
          label: "Questions",
          icon: MessagesSquare,
          count: result?.questions.length || undefined,
        },
      ]
    : [
        { value: "workspace" as const, label: "Workspace", icon: LayoutGrid },
        {
          value: "instruments" as const,
          label: "Audit",
          icon: ScanSearch,
          count: blockedCount > 0 ? blockedCount : undefined,
        },
        { value: "brief" as const, label: "Brief", icon: FileText },
        {
          value: "questions" as const,
          label: "Questions",
          icon: MessagesSquare,
          count: result?.questions.length || undefined,
        },
      ];

  const authDialog = (
    <dialog ref={authDialogRef} aria-labelledby="br-auth-title" className="w-[min(92vw,440px)]">
      <div className="flex flex-col gap-4 p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="br-auth-title" className="text-base font-semibold text-[#2C221B]">
              {authSignup ? "Create Account" : "Sign In"}
            </h2>
            <p className="mt-1 text-xs text-[#56483E]">
              {isClient && cloud
                ? "Sign in to save projects, version history, and client review links to your account."
                : "Cloud storage is not configured in this environment. Continue as Guest to use local browser storage."}
            </p>
          </div>
          <button
            type="button"
            aria-label="Close sign in dialog"
            onClick={() => authDialogRef.current?.close()}
            className="br-focus rounded-lg p-1.5 text-[#6E6158] hover:bg-[#EDE0D4]"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>

        {isClient && cloud ? (
          <form
            className="flex flex-col gap-3"
            onSubmit={async (e) => {
              e.preventDefault();
              if (!cloud || authBusy) return;
              const fields = new FormData(e.currentTarget);
              const credentials = {
                email: String(fields.get("email")).trim(),
                password: String(fields.get("password")),
              };
              setAuthBusy(true);
              setAuthError("");
              setAuthNotice("");
              try {
                const res = authSignup
                  ? await cloud.auth.signUp({
                      ...credentials,
                      options: {
                        emailRedirectTo: location.origin,
                        data: {
                          display_name: String(fields.get("name")).trim(),
                          specialty: String(fields.get("specialty")).trim(),
                        },
                      },
                    })
                  : await cloud.auth.signInWithPassword(credentials);
                if (res.error) throw res.error;
                if (!res.data.session) {
                  setAuthSignup(false);
                  setAuthNotice("Check your email to confirm your account, then sign in.");
                } else {
                  authDialogRef.current?.close();
                  setEntryMode("auth");
                  setView("projects");
                }
              } catch (err) {
                setAuthError(err instanceof Error ? err.message : "Authentication failed.");
              } finally {
                setAuthBusy(false);
              }
            }}
          >
            {authSignup && (
              <>
                <label className="flex flex-col gap-1 text-xs font-medium text-[#2C221B]">
                  Display name
                  <input name="name" required maxLength={60} autoComplete="name" className="br-field" />
                </label>
                <label className="flex flex-col gap-1 text-xs font-medium text-[#2C221B]">
                  Freelance specialty
                  <input
                    name="specialty"
                    maxLength={90}
                    placeholder="Web developer, designer…"
                    className="br-field"
                  />
                </label>
              </>
            )}
            <label className="flex flex-col gap-1 text-xs font-medium text-[#2C221B]">
              Email
              <input
                type="email"
                name="email"
                required
                spellCheck={false}
                autoComplete="email"
                className="br-field"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium text-[#2C221B]">
              Password
              <input
                type="password"
                name="password"
                required
                minLength={authSignup ? 8 : 1}
                autoComplete={authSignup ? "new-password" : "current-password"}
                className="br-field"
              />
            </label>
            {authNotice && (
              <p role="status" className="rounded-lg border border-[#7F5539] bg-[#EDE0D4] px-3 py-2 text-xs text-[#2C221B]">
                {authNotice}
              </p>
            )}
            {authError && (
              <p role="alert" className="rounded-lg border border-[#9C6644] bg-[#E3D5CA] px-3 py-2 text-xs text-[#2C221B]">
                {authError}
              </p>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setAuthSignup((v) => !v);
                  setAuthError("");
                }}
              >
                {authSignup ? "Use existing account" : "Create account"}
              </Button>
              <Button variant="primary" size="md" type="submit" disabled={authBusy}>
                {authBusy ? "Please wait…" : authSignup ? "Create account" : "Sign In"}
              </Button>
            </div>
          </form>
        ) : (
          <div className="flex justify-end">
            <Button
              variant="primary"
              onClick={() => {
                authDialogRef.current?.close();
                enterGuest();
              }}
            >
              Continue as Guest
            </Button>
          </div>
        )}
      </div>
    </dialog>
  );

  // Render Landing Page at `/` until user chooses Guest or Sign In
  if (entryMode === "landing") {
    return (
      <MotionConfig reducedMotion="user">
        <LandingPage
          cloudAvailable={isClient && Boolean(cloud)}
          onContinueGuest={enterGuest}
          onSignIn={() => openSignIn(false)}
        />
        {authDialog}
      </MotionConfig>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-dvh bg-[#F5EBE0] pb-24 text-[#2C221B] md:pb-12">
        {/* Apple-style frosted sticky topbar */}
        <header className="br-nav-glass sticky top-0 z-40 border-b">
          <div className="mx-auto flex h-16 max-w-[1380px] items-center justify-between gap-3 px-4 sm:px-6">
            <div className="flex min-w-0 items-center gap-2">
              {isSignedIn && (
                <Account
                  busy={!ready || busy}
                  onProjects={(signup) => {
                    if (user) setView("projects");
                    else openSignIn(signup);
                  }}
                  onReset={requestClear}
                  onExit={() => {
                    clearWorkspace();
                    setEntryMode("landing");
                  }}
                  onGuide={() => helpDialogRef.current?.showModal()}
                  onReviews={() => setView("projects")}
                  onHistory={() => setView("projects")}
                />
              )}
              <button
                type="button"
                onClick={() => {
                  setEntryMode("landing");
                  if (typeof window !== "undefined") {
                    const url = new URL(window.location.href);
                    url.searchParams.delete("mode");
                    window.history.replaceState({}, "", url.toString());
                  }
                }}
                className="br-focus flex items-center gap-2 rounded-lg py-1 pr-2 text-left"
              >
                <BrandMark className="size-8 shrink-0" />
                <span className="text-[15px] font-semibold tracking-[-0.02em] text-[#2C221B]" translate="no">
                  BriefReady
                </span>
              </button>
            </div>

            <div className="hidden lg:flex">
              <SegmentedControl<AppView>
                id="sandal-primary-nav"
                ariaLabel="Workspace navigation"
                options={navOptions}
                value={view}
                onChange={setView}
              />
            </div>

            <div className="flex items-center gap-2">
              {!isSignedIn && (
                <button
                  type="button"
                  onClick={() => openSignIn(false)}
                  className="br-focus hidden items-center gap-1.5 rounded-full border border-[#B08968]/55 bg-[#EDE0D4] px-3 py-1.5 text-[11px] font-medium text-[#56483E] transition-colors hover:border-[#7F5539] hover:text-[#2C221B] xl:inline-flex"
                >
                  <span>Guest Session · Sign in to save projects &amp; versions</span>
                </button>
              )}
              <Button variant="ghost" size="sm" onClick={() => helpDialogRef.current?.showModal()}>
                <CircleHelp aria-hidden="true" />
                <span className="hidden sm:inline">How it works</span>
              </Button>
              <Button variant="secondary" size="sm" disabled={busy || !ready} onClick={requestClear}>
                <Plus aria-hidden="true" />
                <span className="hidden sm:inline">New brief</span>
              </Button>
            </div>
          </div>

          {/* Medium-screen segmented row */}
          <div className="hidden border-t border-[#D6CCC2] px-4 py-2 md:flex md:justify-center lg:hidden">
            <SegmentedControl<AppView>
              id="sandal-tablet-nav"
              ariaLabel="Workspace navigation"
              options={navOptions}
              value={view}
              onChange={setView}
              size="sm"
            />
          </div>
        </header>

        <main id="main-content" className="mx-auto flex max-w-[1380px] flex-col gap-5 px-4 pt-5 sm:px-6">
          {/* Header title & persistence strip */}
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h1 className="text-2xl font-semibold tracking-[-0.025em] text-[#2C221B] sm:text-3xl">
                {view === "projects" && isSignedIn
                  ? "Projects Dashboard"
                  : isSignedIn && draft.project?.title
                    ? draft.project.title
                    : "Scope Verification Workspace"}
              </h1>
              <p className="mt-1 text-sm text-[#56483E]">
                Turn a client request into a line-verified brief, checklist, and prioritized questions.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#56483E]">
              {!isSignedIn && (
                <button
                  type="button"
                  onClick={() => openSignIn(false)}
                  className="br-focus inline-flex items-center rounded-full border border-[#B08968]/60 bg-[#EDE0D4] px-3 py-1 text-[11px] font-medium text-[#56483E] xl:hidden"
                >
                  Guest Session · Sign in to save
                </button>
              )}
              <span className="inline-flex items-center gap-1.5" role="status">
                <HardDrive className="size-3.5 text-[#7F5539]" aria-hidden="true" />
                {!storageOk
                  ? "Storage unavailable · session only"
                  : isSignedIn && draft.project?.owner === user?.id
                    ? "Saved to your account"
                    : "Saved in this browser"}
              </span>
            </div>
          </div>

          {hasReview && history.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#B08968] bg-[#EDE0D4] px-4 py-2 text-xs">
              <span role="status">
                Draft updated ·{" "}
                <strong className="br-mono">{result?.decisions.length}</strong> decisions
              </span>
              <Button variant="secondary" size="xs" onClick={undo}>
                <RotateCcw aria-hidden="true" />
                <span>Undo last change</span>
              </Button>
            </div>
          )}

          {/* Active View */}
          <AnimatePresence mode="wait">
            <motion.div
              key={view}
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -3 }}
              transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
              className="flex flex-col gap-5"
            >
              {/* Signed-In Projects Dashboard (Never rendered in Guest Mode) */}
              {view === "projects" && isSignedIn && user && (
                <ProjectsDashboard
                  user={user}
                  draft={draft}
                  disabled={busy || !ready}
                  onSave={(project) => setDraft((d) => ({ ...d, project }))}
                  onOpen={(next) => {
                    setDraft(next);
                    setHistory([]);
                    setError("");
                    setSelected("");
                    setFilter("all");
                    setTopicFilter("");
                    setEditing(!!next.result && next.text !== next.source);
                    setView("workspace");
                  }}
                  onStartNewGuestDraft={() => setView("workspace")}
                />
              )}

              {/* Primary Workspace */}
              {view === "workspace" && (
                <>
                  {hasReview && result && (
                    <ReadinessGate source={source} result={result} onOpenEditor={openEditor} />
                  )}

                  <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
                    <section
                      ref={leftRef}
                      aria-label="Client request"
                      className="min-w-0 lg:sticky lg:top-20 lg:col-span-5"
                    >
                      <SmartIntake
                        text={text}
                        source={source}
                        result={result}
                        hasReview={hasReview}
                        editing={editing}
                        busy={busy}
                        ready={ready}
                        oversize={oversize}
                        error={error}
                        elapsed={elapsed}
                        selectedId={selected}
                        inspected={inspected}
                        pulseKey={pulseKey}
                        reviewOrigins={draft.reviewOrigins}
                        presets={PRESETS}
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
                        onLoadPreset={loadPreset}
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
                        onClearHighlight={() => setSelected("")}
                        onSelectFromSource={selectFromSource}
                        onOpenInstruments={() => setView("instruments")}
                        onOpenEditor={openEditor}
                        onClearDraft={requestClear}
                      />
                    </section>

                    <section
                      ref={rightRef}
                      aria-label="Analysis results"
                      className="flex min-w-0 flex-col gap-4 lg:col-span-7"
                    >
                      {!hasReview || !result ? (
                        <div
                          className="br-paper br-paper-grid flex min-h-[420px] flex-col items-center justify-center gap-4 rounded-2xl p-8 text-center"
                          role="status"
                        >
                          {busy ? (
                            <div className="flex w-full max-w-sm flex-col gap-3">
                              <h2 className="text-base font-semibold text-[#2C221B]">
                                Reviewing your request… ({elapsed}s)
                              </h2>
                              <p className="text-xs text-[#56483E]">
                                Checking verbatim quotes, negation boundaries, and open decisions.
                              </p>
                              <div className="br-skeleton h-12 rounded-xl" />
                              <div className="br-skeleton h-12 rounded-xl" />
                              <div className="br-skeleton h-12 w-4/5 rounded-xl" />
                            </div>
                          ) : (
                            <>
                              <Illustration />
                              <h2 className="text-lg font-semibold text-[#2C221B]">
                                {editing ? "Your last review is safe" : "Your review starts here"}
                              </h2>
                              <p className="max-w-sm text-xs leading-relaxed text-[#56483E]">
                                {editing
                                  ? "Analyze the updated request or cancel to return to the active baseline."
                                  : "Paste a client request, drop a .txt / .md file, or select a starter scenario to inspect verified scope evidence."}
                              </p>
                            </>
                          )}
                        </div>
                      ) : (
                        <>
                          {/* Second review status */}
                          {result.secondPass && (
                            <p
                              role="status"
                              className="rounded-xl border border-[#B08968] bg-[#EDE0D4] px-4 py-2.5 text-xs text-[#2C221B]"
                            >
                              {result.secondPass === "complete"
                                ? `Second review completed · ${result.findings.filter((f) => f.status !== "missing" && f.check === "missed").length} possible omissions · ${result.findings.filter((f) => f.status !== "missing" && f.check === "questioned").length} flagged interpretations`
                                : "Second review unavailable. First-pass findings are preserved. Retry before quoting."}
                            </p>
                          )}

                          {/* Clash alerts */}
                          {result.conflicts.map((conflict) => (
                            <div
                              key={conflict.findingId}
                              className="rounded-2xl border border-[#9C6644] border-l-2 bg-[#E3D5CA] p-4 text-xs"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="flex items-center gap-1.5 font-semibold text-[#2C221B]">
                                  <AlertTriangle className="size-4 text-[#7F5539]" aria-hidden="true" />
                                  Scope / Deadline Clash
                                </span>
                                <Button
                                  variant="secondary"
                                  size="xs"
                                  onClick={() => openEditor(conflict.findingId)}
                                >
                                  Resolve
                                </Button>
                              </div>
                              <p className="mt-1 text-[#56483E]">{conflict.reason}</p>
                              <div className="mt-2 flex flex-wrap gap-1.5">
                                {conflict.relatedIds.map((id) => {
                                  const ev = result.findings.find((row) => row.id === id);
                                  return (
                                    ev?.quote && (
                                      <button
                                        key={id}
                                        type="button"
                                        onClick={() => inspect(id)}
                                        className="br-focus inline-flex items-center gap-1.5 rounded-lg border border-[#B08968] bg-[#FAF5EF] px-2 py-1 text-[11px] text-[#2C221B] hover:border-[#7F5539]"
                                      >
                                        <LineBadge lineId={ev.lineId} />
                                        <span className="max-w-52 truncate">“{ev.quote}”</span>
                                      </button>
                                    )
                                  );
                                })}
                              </div>
                            </div>
                          ))}

                          {/* Cross-source disagreements */}
                          {crossSource(result, draft.reviewOrigins ?? []).map((c) => (
                            <details
                              key={c.findingId}
                              className="rounded-xl border border-dotted border-[#9C6644] bg-[#E6CCB2] p-3.5 text-xs"
                            >
                              <summary className="cursor-pointer font-semibold text-[#2C221B]">
                                Sources disagree · {c.reason}
                              </summary>
                              <div className="mt-2 flex flex-col gap-1 text-[#56483E]">
                                {c.evidence.map((e, i) => (
                                  <p key={i}>
                                    {e.origin} · {formatLineId(e.line)} · “{e.quote}”
                                  </p>
                                ))}
                                <Button
                                  variant="secondary"
                                  size="xs"
                                  className="mt-1 self-start"
                                  onClick={() => openEditor(c.findingId)}
                                >
                                  Resolve conflict
                                </Button>
                              </div>
                            </details>
                          ))}

                          {/* Filter bar */}
                          <div className="flex flex-wrap items-center justify-between gap-2 overflow-x-auto pb-1">
                            <SegmentedControl<FindingFilter>
                              id="sandal-finding-filter"
                              ariaLabel="Filter findings"
                              size="sm"
                              value={filter}
                              onChange={setFilter}
                              options={[
                                { value: "all", label: "All", count: active.length + blockedCount },
                                { value: "confirmed", label: "Confirmed", count: confirmedCount },
                                { value: "unclear", label: "Unclear", count: unclearCount },
                                { value: "excluded", label: "Out of Scope", count: excludedCount },
                                { value: "missing", label: "Missing", count: missingCount },
                                { value: "blocked", label: "Blocked", count: blockedCount },
                              ]}
                            />
                            {topicFilter && (
                              <Button variant="ghost" size="xs" onClick={() => setTopicFilter("")}>
                                <X aria-hidden="true" />
                                <span>{formalTopicLabels[topicFilter]}</span>
                              </Button>
                            )}
                          </div>

                          {/* Blocked for Review notices */}
                          {visibleBlocked.map((claim) => (
                            <article
                              key={claim.id}
                              data-finding-id={claim.id}
                              className="flex flex-col gap-2 rounded-2xl border border-[#9C6644] border-l-2 bg-[#E3D5CA] p-4"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex flex-wrap items-center gap-2">
                                  <StatusBadge status="blocked" />
                                  <Pill tone="neutral">{formalTopicLabels[claim.topic]}</Pill>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => inspect(claim.id)}
                                  className="br-focus inline-flex items-center gap-1.5 rounded-lg border border-[#B08968] bg-[#FAF5EF] px-2 py-1 text-[11px] font-medium text-[#2C221B]"
                                >
                                  <LineBadge lineId={claim.lineId} />
                                  <span>“{claim.quote}”</span>
                                </button>
                              </div>
                              <h3 className="text-sm font-semibold text-[#2C221B]">{claim.claim}</h3>
                              <p className="text-xs text-[#56483E]">
                                {claim.blockedReason} — omitted from confirmed checklist pending review.
                              </p>
                            </article>
                          ))}

                          {/* Finding cards */}
                          {visibleFindings.map((f) => {
                            const isSelected = selected === f.id;
                            return (
                              <article
                                key={f.id}
                                data-finding-id={f.id}
                                className={cn(
                                  "flex flex-col gap-2 rounded-2xl p-4 transition-colors",
                                  f.status === "confirmed" && "border border-solid border-[#7F5539] bg-[#EDE0D4]",
                                  f.status === "unclear" && "border border-dotted border-[#9C6644] bg-[#E6CCB2]",
                                  f.status === "excluded" && "border border-solid border-[#B08968] bg-[#D5BDAF]",
                                  f.status === "missing" && "border border-dashed border-[#B08968] bg-[#EDEDE9]",
                                  isSelected && "ring-2 ring-[#7F5539]",
                                )}
                              >
                                <div className="flex flex-wrap items-start justify-between gap-2">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <StatusBadge status={f.status} />
                                    <Pill tone="neutral">{formalTopicLabels[f.topic]}</Pill>
                                    {f.manual && <Pill tone="sandal">User supplied</Pill>}
                                  </div>
                                  {(f.status !== "excluded" || f.manual) && (
                                    <Button
                                      variant="secondary"
                                      size="xs"
                                      aria-label={`${f.status === "confirmed" || f.status === "excluded" ? "Edit" : "Resolve"} ${f.claim}`}
                                      onClick={() => openEditor(f.id)}
                                    >
                                      {f.status === "confirmed" || f.status === "excluded" ? (
                                        <Pencil aria-hidden="true" />
                                      ) : (
                                        <>
                                          <span>Resolve</span>
                                          <ChevronRight aria-hidden="true" />
                                        </>
                                      )}
                                    </Button>
                                  )}
                                </div>
                                <h3 className="text-sm font-semibold text-[#2C221B]">{f.claim}</h3>
                                {"english" in f && f.english && (
                                  <p className="text-xs text-[#56483E]">
                                    Suggested translation · {f.english}
                                  </p>
                                )}
                                {!f.manual &&
                                  (f.status === "unclear" || f.id.startsWith("conflict-")) && (
                                    <p className="text-xs text-[#56483E]">{f.reason}</p>
                                  )}
                                {f.quote && (
                                  <button
                                    type="button"
                                    onClick={() => inspect(f.id)}
                                    className="br-focus inline-flex max-w-full items-center gap-2 self-start rounded-lg border border-[#D6CCC2] bg-[#FAF5EF] px-2.5 py-1 text-left text-xs text-[#2C221B] hover:border-[#7F5539]"
                                  >
                                    <LineBadge lineId={f.lineId} />
                                    <span className="truncate">“{f.quote}”</span>
                                  </button>
                                )}
                              </article>
                            );
                          })}

                          {/* Risk Register, Suggested Criteria, Dismissed Items */}
                          {risks(result).length > 0 && (
                            <details className="rounded-xl border border-[#D6CCC2] bg-[#FAF5EF] p-3.5 text-xs">
                              <summary className="cursor-pointer font-semibold text-[#7F5539]">
                                Project risks · {risks(result).length}
                              </summary>
                              <div className="mt-2 flex flex-col gap-2">
                                {risks(result).map((item) => (
                                  <div
                                    key={item.id}
                                    className="flex flex-wrap items-center justify-between gap-2 border-t border-[#D6CCC2] pt-2"
                                  >
                                    <div className="min-w-0 flex-1">
                                      <strong className="text-[#2C221B]">
                                        {item.severity} · {item.title}
                                      </strong>
                                      <p className="text-[#56483E]">{item.impact}</p>
                                    </div>
                                    <Button variant="ghost" size="xs" onClick={() => openEditor(item.id)}>
                                      Resolve
                                    </Button>
                                  </div>
                                ))}
                              </div>
                            </details>
                          )}

                          {criteria(result).length > 0 && (
                            <details className="rounded-xl border border-[#D6CCC2] bg-[#FAF5EF] p-3.5 text-xs">
                              <summary className="cursor-pointer font-semibold text-[#7F5539]">
                                Suggested acceptance criteria
                              </summary>
                              <p className="mt-1 text-[#56483E]">
                                Examples only. Confirm each test with the client before adding it.
                              </p>
                              <div className="mt-2 flex flex-col gap-2">
                                {criteria(result).map((s) => (
                                  <div
                                    key={s}
                                    className="flex flex-wrap items-center justify-between gap-2 border-t border-[#D6CCC2] pt-2"
                                  >
                                    <span className="min-w-0 flex-1 text-[#2C221B]">{s}</span>
                                    <Button variant="secondary" size="xs" onClick={() => addRequirement(s)}>
                                      Review suggestion
                                    </Button>
                                  </div>
                                ))}
                              </div>
                            </details>
                          )}

                          {result.decisions.some((d) => d.action === "dismiss") && (
                            <details className="rounded-xl border border-[#D6CCC2] bg-[#FAF5EF] p-3.5 text-xs">
                              <summary className="cursor-pointer font-semibold text-[#56483E]">
                                Dismissed items
                              </summary>
                              <div className="mt-2 flex flex-col gap-2">
                                {result.decisions
                                  .filter((d) => d.action === "dismiss")
                                  .map((d) => (
                                    <div key={d.findingId} className="flex items-center justify-between gap-2">
                                      <span>{result.findings.find((f) => f.id === d.findingId)?.claim}</span>
                                      <Button variant="ghost" size="xs" onClick={() => change(d.findingId)}>
                                        <RotateCcw aria-hidden="true" />
                                        <span>Restore</span>
                                      </Button>
                                    </div>
                                  ))}
                              </div>
                            </details>
                          )}

                          <div className="flex flex-wrap gap-2">
                            <Button variant="secondary" className="flex-1" onClick={() => setView("brief")}>
                              <span>View draft brief</span>
                              <ArrowRight aria-hidden="true" />
                            </Button>
                            <Button variant="primary" className="flex-1" onClick={() => setView("instruments")}>
                              <span>Open Scope Instruments</span>
                              <ArrowRight aria-hidden="true" />
                            </Button>
                          </div>
                        </>
                      )}
                    </section>
                  </div>
                </>
              )}

              {/* Evidence-First Scope Instruments + Full Verification Audit */}
              {view === "instruments" && (
                <div className="flex flex-col gap-5" data-slot="insights-view">
                  <ScopeInstruments
                    source={source}
                    result={result}
                    onInspectLine={inspect}
                    onFilterTopic={(topic) => {
                      setTopicFilter(topic);
                      setFilter("all");
                      setView("workspace");
                    }}
                  />
                  <Audit
                    origins={draft.reviewOrigins}
                    result={result}
                    source={source}
                    inspect={inspect}
                    selected={selected}
                  />
                </div>
              )}

              {/* Draft Brief & Checklist */}
              {view === "brief" && (
                !result ? (
                  <div className="br-paper rounded-2xl p-8 text-center">
                    <h2 className="text-base font-semibold text-[#2C221B]">Your draft brief</h2>
                    <p className="mt-1 text-xs text-[#56483E]">
                      Analyze a request to build an editable brief and a checklist of agreed work.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-5 lg:grid-cols-12" data-slot="brief-view">
                    <div className="br-paper flex flex-col gap-3 rounded-2xl p-5 lg:col-span-7">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D6CCC2] pb-3">
                        <h2 className="text-base font-semibold text-[#2C221B]">Project brief</h2>
                        <span className="text-[11px] text-[#6E6158]">
                          Edit an item to update your brief and client questions.
                        </span>
                      </div>
                      {orderedTopics.map((t) => {
                        const rows = active.filter((f) => f.topic === t && f.status !== "excluded");
                        if (!rows.length) return null;
                        return (
                          <section
                            key={t}
                            className="flex flex-col gap-1.5 rounded-xl border border-[#D6CCC2] bg-[#F5EBE0] p-3.5"
                          >
                            <h3 className="text-xs font-semibold text-[#7F5539]">
                              {formalTopicLabels[t]}
                            </h3>
                            {rows.map((f) => (
                              <button
                                key={f.id}
                                type="button"
                                onClick={() => openEditor(f.id)}
                                className="br-focus flex w-full items-center justify-between gap-2 rounded-lg border border-[#D6CCC2] bg-[#FAF5EF] px-3 py-2 text-left text-sm hover:border-[#7F5539]"
                              >
                                <span className="min-w-0 flex-1">
                                  <span className="block text-[#2C221B]">{f.claim}</span>
                                  {(f.status === "unclear" || f.status === "missing") && (
                                    <span className="text-[11px] text-[#9C6644]">To be confirmed</span>
                                  )}
                                  {f.manual && (
                                    <span className="ml-2 text-[11px] text-[#7F5539]">
                                      Confirmed by you
                                    </span>
                                  )}
                                </span>
                                <Pencil className="size-3.5 shrink-0 text-[#6E6158]" aria-hidden="true" />
                              </button>
                            ))}
                          </section>
                        );
                      })}
                      {active.some((f) => f.status === "excluded") && (
                        <section className="rounded-xl border border-[#B08968] bg-[#D5BDAF] p-3.5">
                          <h3 className="text-xs font-semibold text-[#2C221B]">
                            Outside current scope
                          </h3>
                          {active
                            .filter((f) => f.status === "excluded")
                            .map((f) => (
                              <p key={f.id} className="mt-1 text-xs text-[#2C221B]">
                                • {f.claim}
                              </p>
                            ))}
                        </section>
                      )}
                    </div>

                    <div className="flex flex-col gap-5 lg:col-span-5">
                      <div className="br-paper flex flex-col gap-3 rounded-2xl p-5">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="text-sm font-semibold text-[#2C221B]">
                            Deliverables checklist
                          </h3>
                          <Button variant="secondary" size="xs" onClick={() => addRequirement()}>
                            <Plus aria-hidden="true" />
                            <span>Add requirement</span>
                          </Button>
                        </div>
                        {result.checklist.length ? (
                          result.checklist.map((c) => {
                            const fact = result.dimensions
                              .filter((d) => ["deliverables", "features", "roles"].includes(d.topic))
                              .flatMap((d) => d.agreed)
                              .find((f) => display(f) === c);
                            return (
                              <div
                                key={c}
                                className="flex items-center gap-2 rounded-xl border border-[#7F5539] bg-[#EDE0D4] px-3 py-2 text-xs text-[#2C221B]"
                              >
                                <ShieldCheck className="size-4 shrink-0 text-[#7F5539]" aria-hidden="true" />
                                <span className="min-w-0 flex-1 break-words">{c}</span>
                                {fact && (
                                  <>
                                    <button
                                      type="button"
                                      aria-label={`Edit task ${c}`}
                                      onClick={() => openEditor(fact.id)}
                                      className="br-focus rounded p-1 text-[#56483E] hover:bg-[#E3D5CA]"
                                    >
                                      <Pencil className="size-3.5" aria-hidden="true" />
                                    </button>
                                    <button
                                      type="button"
                                      aria-label={`Remove task ${c}`}
                                      onClick={() =>
                                        change(
                                          fact.id,
                                          fact.id.startsWith("manual:")
                                            ? undefined
                                            : { findingId: fact.id, action: "dismiss" },
                                        )
                                      }
                                      className="br-focus rounded p-1 text-[#56483E] hover:bg-[#E3D5CA]"
                                    >
                                      <Trash2 className="size-3.5" aria-hidden="true" />
                                    </button>
                                  </>
                                )}
                              </div>
                            );
                          })
                        ) : (
                          <p className="text-xs text-[#6E6158]">No confirmed deliverables yet.</p>
                        )}
                      </div>

                      <div className="br-paper flex flex-col gap-3 rounded-2xl p-5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <SegmentedControl<"text" | "md">
                            id="sandal-brief-format"
                            ariaLabel="Brief format"
                            size="sm"
                            value={plain ? "text" : "md"}
                            onChange={(v) => setPlain(v === "text")}
                            options={[
                              { value: "text", label: "Plain text" },
                              { value: "md", label: "Markdown" },
                            ]}
                          />
                          <DownloadBrief review={result} title={draft.project?.title ?? ""} />
                        </div>
                        <pre className="br-mono max-h-64 overflow-auto rounded-xl border border-[#D6CCC2] bg-[#F5EBE0] p-3 text-[11px] leading-relaxed whitespace-pre-wrap text-[#2C221B]">
                          {briefText}
                        </pre>
                        <CopyButton text={briefText} label="Copy brief & checklist" className="w-full" />
                      </div>
                    </div>
                  </div>
                )
              )}

              {/* Client Questions */}
              {view === "questions" && (
                !result ? (
                  <div className="br-paper rounded-2xl p-8 text-center">
                    <h2 className="text-base font-semibold text-[#2C221B]">
                      Questions for your client
                    </h2>
                    <p className="mt-1 text-xs text-[#56483E]">
                      Analyze a request to get prioritized questions you can copy into a message.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-5 lg:grid-cols-12" data-slot="questions-view">
                    <div className="flex flex-col gap-3 lg:col-span-7">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h2 className="text-base font-semibold text-[#2C221B]">
                            Client questions
                          </h2>
                          <p className="text-xs text-[#56483E]">
                            Example choices only — nothing is agreed until confirmed.
                            {result.remainingQuestions.length > 0 &&
                              ` ${result.remainingQuestions.length} more in queue.`}
                          </p>
                        </div>
                        <Reply review={result} onApply={applyReview} />
                      </div>

                      {!result.questions.length ? (
                        <div className="flex items-center gap-2 rounded-2xl border border-[#7F5539] bg-[#EDE0D4] p-4 text-sm text-[#2C221B]">
                          <ShieldCheck className="size-4 text-[#7F5539]" aria-hidden="true" />
                          <span>No outstanding questions.</span>
                        </div>
                      ) : (
                        result.questions.map((q, i) => (
                          <article
                            key={q.findingId}
                            className={cn(
                              "flex flex-col gap-2.5 rounded-2xl p-4",
                              q.priority === "blocker"
                                ? "border border-[#9C6644] border-l-2 bg-[#E3D5CA]"
                                : "border border-dotted border-[#9C6644] bg-[#E6CCB2]",
                            )}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <Pill tone={q.priority === "blocker" ? "chestnut" : "outline"}>
                                {q.priority === "blocker" ? "Blocker" : "Scope risk"}
                              </Pill>
                              <span className="text-[11px] text-[#56483E]">
                                Illustrative — not agreed yet
                              </span>
                            </div>
                            <h3 className="text-sm font-semibold text-[#2C221B]">
                              {i + 1}. {q.question}
                            </h3>
                            <div className="flex flex-wrap gap-1.5 text-xs">
                              {q.options.map((o, j) => (
                                <span
                                  key={o}
                                  className="rounded-lg border border-[#D6CCC2] bg-[#FAF5EF] px-2.5 py-1 text-[#2C221B]"
                                >
                                  {/^other\b/i.test(o) ? "Other" : `${String.fromCharCode(65 + j)}) ${o}`}
                                </span>
                              ))}
                            </div>
                            <Button
                              variant="secondary"
                              size="xs"
                              className="self-start"
                              onClick={() => openEditor(q.findingId)}
                            >
                              <span>Add answer</span>
                              <ChevronRight aria-hidden="true" />
                            </Button>
                          </article>
                        ))
                      )}
                    </div>

                    {result.questions.length > 0 && (
                      <div className="lg:col-span-5">
                        <div className="br-paper flex flex-col gap-3 rounded-2xl p-5 lg:sticky lg:top-20">
                          <h3 className="text-sm font-semibold text-[#2C221B]">Copy Questions</h3>
                          <SegmentedControl<Channel>
                            id="sandal-q-channel"
                            ariaLabel="Question format"
                            size="sm"
                            fullWidth
                            value={channel}
                            onChange={setChannel}
                            options={[
                              { value: "whatsapp", label: "WhatsApp" },
                              { value: "slack", label: "Slack" },
                              { value: "email", label: "Email" },
                              { value: "plain", label: "Plain" },
                            ]}
                          />
                          <pre className="br-mono max-h-96 overflow-auto rounded-xl border border-[#D6CCC2] bg-[#F5EBE0] p-3.5 text-[11px] leading-relaxed whitespace-pre-wrap text-[#2C221B]">
                            {formatQuestions(result.questions, channel)}
                          </pre>
                          <CopyButton
                            text={formatQuestions(result.questions, channel)}
                            label="Copy questions"
                            className="w-full"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                )
              )}
            </motion.div>
          </AnimatePresence>
        </main>

        {/* Mobile bottom frosted tab bar */}
        <nav
          aria-label="Mobile workspace navigation"
          className="br-nav-glass fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 rounded-2xl border p-1 shadow-[0_12px_32px_rgba(127,85,57,0.16)] md:hidden"
        >
          <div
            className={cn(
              "grid gap-1",
              isSignedIn ? "grid-cols-5" : "grid-cols-4",
            )}
          >
            {navOptions.map((opt) => {
              const Icon = opt.icon;
              const activeTab = view === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-current={activeTab ? "page" : undefined}
                  onClick={() => setView(opt.value)}
                  className={cn(
                    "br-focus flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-[10px] font-medium transition-colors",
                    activeTab ? "bg-[#7F5539] text-[#F5EBE0]" : "text-[#56483E]",
                  )}
                >
                  <Icon className="size-4" aria-hidden="true" />
                  <span className="truncate">{opt.label}</span>
                </button>
              );
            })}
          </div>
        </nav>

        {/* How It Works Modal */}
        <dialog ref={helpDialogRef} aria-labelledby="br-help-title" className="w-[min(92vw,500px)]">
          <div className="flex flex-col gap-4 p-6">
            <div className="flex items-start justify-between gap-3">
              <h2 id="br-help-title" className="text-base font-semibold text-[#2C221B]">
                How it works
              </h2>
              <button
                type="button"
                aria-label="Close help"
                onClick={() => helpDialogRef.current?.close()}
                className="br-focus rounded-lg p-1.5 text-[#6E6158] hover:bg-[#EDE0D4]"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>
            <ol className="flex flex-col gap-2.5 text-xs leading-relaxed text-[#56483E]">
              <li className="rounded-xl border border-[#D6CCC2] bg-[#FAF5EF] p-3">
                1. Paste one client message or choose a starter scenario. Remove private details before sending to Gemini.
              </li>
              <li className="rounded-xl border border-[#D6CCC2] bg-[#FAF5EF] p-3">
                2. Analyze the request. Click any quote to compare the finding with its indexed line (S1, S2, …).
              </li>
              <li className="rounded-xl border border-[#D6CCC2] bg-[#FAF5EF] p-3">
                3. Resolve open items with confirmed answers or mark non-applicable topics. Edits replay safely against immutable evidence.
              </li>
              <li className="rounded-xl border border-[#D6CCC2] bg-[#FAF5EF] p-3">
                4. Copy the brief or questions manually. Nothing is ever sent automatically.
              </li>
            </ol>
            <div className="flex justify-end">
              <Button variant="primary" onClick={() => helpDialogRef.current?.close()}>
                Got it
              </Button>
            </div>
          </div>
        </dialog>

        {/* Requirement Editor Modal */}
        <dialog ref={editorDialogRef} aria-labelledby="br-editor-title" className="w-[min(92vw,500px)]">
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
                <div>
                  <Pill tone="sandal">{formalTopicLabels[target.topic]}</Pill>
                  <h2 id="br-editor-title" className="mt-1.5 text-base font-semibold text-[#2C221B]">
                    Confirm detail
                  </h2>
                </div>
                <button
                  type="button"
                  aria-label="Close editor"
                  onClick={() => editorDialogRef.current?.close()}
                  className="br-focus rounded-lg p-1.5 text-[#6E6158] hover:bg-[#EDE0D4]"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              </div>

              {target.id.startsWith("manual:") && !result?.findings.some((f) => f.id === target.id) && (
                <select
                  aria-label="Requirement topic"
                  value={target.topic}
                  onChange={(e) => {
                    const topic = e.target.value as Topic;
                    setTarget({
                      ...target,
                      topic,
                      id: "manual:" + topic + ":" + target.id.split(":")[2],
                    });
                  }}
                  className="br-field text-xs"
                >
                  {orderedTopics.map((id) => (
                    <option key={id} value={id}>
                      {formalTopicLabels[id]}
                    </option>
                  ))}
                </select>
              )}

              <p className="text-sm text-[#2C221B]">{targetQuestion?.question ?? target.claim}</p>
              {(targetQuestion?.options.length ?? 0) > 0 && targetQuestion && (
                <p className="rounded-xl border border-dotted border-[#9C6644] bg-[#E6CCB2] px-3 py-2 text-xs text-[#2C221B]">
                  Examples (not agreed yet): {targetQuestion.options.join(" · ")}
                </p>
              )}
              {target.quote && (
                <blockquote className="rounded-xl border border-[#D6CCC2] bg-[#FAF5EF] px-3 py-2 text-xs text-[#56483E]">
                  {target.lineId && <LineBadge lineId={target.lineId} className="mr-2" />}“{target.quote}”
                </blockquote>
              )}

              <label className="flex flex-col gap-1.5 text-xs font-semibold text-[#2C221B]">
                Confirmed detail
                <textarea
                  id="answer"
                  value={answer}
                  maxLength={500}
                  onChange={(e) => setAnswer(e.target.value)}
                  placeholder="Enter the agreed requirement in full…"
                  className="br-field min-h-28 resize-y"
                />
              </label>

              {decisionError ? (
                <p role="alert" className="text-xs text-[#7F5539]">
                  {decisionError}
                </p>
              ) : (
                <p className="text-[11px] text-[#6E6158]">
                  Your answer will be marked as user supplied.
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#D6CCC2] pt-3">
                <div className="flex flex-wrap gap-1.5">
                  {!target.id.startsWith("manual:") && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => change(target.id, { findingId: target.id, action: "dismiss" })}
                    >
                      Doesn’t apply
                    </Button>
                  )}
                  {result?.decisions.some((d) => d.findingId === target.id) && (
                    <Button variant="secondary" size="sm" onClick={() => change(target.id)}>
                      {target.id.startsWith("manual:") ? "Remove requirement" : "Restore original"}
                    </Button>
                  )}
                </div>
                <Button variant="primary" type="submit" disabled={!answer.trim()}>
                  <CircleCheck aria-hidden="true" />
                  <span>Confirm detail</span>
                </Button>
              </div>
            </form>
          )}
        </dialog>

        {authDialog}
        <ConfirmDialog request={confirmReq} onClose={() => setConfirmReq(null)} />
      </div>
    </MotionConfig>
  );
}
