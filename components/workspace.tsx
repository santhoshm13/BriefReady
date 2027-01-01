"use client";

import * as React from "react";
import { MotionConfig, motion, AnimatePresence } from "framer-motion";
import {
  AlertTriangle,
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
import { risks } from "@/lib/rules/guidance";
import { alignSources, crossSource, split } from "@/lib/workspace/sources";
import { cloud, type Draft } from "@/lib/workspace/projects";
import { auditEvidence } from "@/lib/ai/audit";
import { formatLineId, formalTopicLabels, orderedTopics } from "@/lib/ui/signals";
import { LandingPage } from "./landing-page";
import { BrandIntro, hasSeenIntro } from "./brand-intro";
import { SmartIntake, type IntakePreset } from "./smart-intake";
import { ReadinessGate, ScopeInstruments } from "./scope-instruments";
import { ProjectsDashboard, type ProjectPanel } from "./projects-dashboard";
import { Audit } from "./audit";
import { Reply } from "./reply";
import { ImportRequest } from "./import";
import { DownloadBrief } from "./download";
import { Account, AccountSidebar } from "./account";
import { BrandMark } from "./ui/brand-mark";
import { Button } from "./ui/button";
import { LineBadge, Pill, StatusBadge } from "./ui/badge";
import { SegmentedControl } from "./ui/segmented-control";
import { ConfirmDialog, type ConfirmRequest } from "./ui/confirm-dialog";
import { CopyButton } from "./ui/copy-button";
import { ThemeToggle } from "./ui/theme-toggle";
import { cn } from "@/lib/ui/cn";

// Frozen localStorage key & JSON contract.
const STORAGE_KEY = "briefready.draft.v1";
const EDITS_STORAGE_KEY = "briefready.edits.v1";
const blank: Draft = { text: "", source: "", result: null };

const PRESETS: readonly IntakePreset[] = [
  {
    label: "Bakery site",
    subtitle: "Vague wording & excluded payments",
    expect:
      "Website, menu page & online ordering confirmed. \"Modern\" and \"quickly\" marked unclear. Online payments excluded on L2 — not in checklist.",
    icon: "bakery",
    text: "Build a modern website for my bakery with a menu page and standard online ordering quickly.\nWe do NOT need online payments yet.",
  },
  {
    label: "Online store",
    subtitle: "3 vs 5 page conflict & exclusions",
    expect:
      "Flags 3 vs 5 page conflict — neither count in checklist. \"Tomorrow\" unclear. Customer login excluded (L2); order tracking deferred (L3).",
    icon: "store",
    text: "I need a store with 3 pages and guest checkout. We need to launch tomorrow.\nActually, we need exactly 5 pages at launch. No customer login.\nMaybe add order tracking later.",
  },
  {
    label: "Portfolio",
    subtitle: "Complete 7/7 scope with test",
    expect:
      "All 7 areas confirmed (budget ₹8,000, date 10 Feb 2027, copy/photos, hosting & acceptance test). Zero blockers, zero questions.",
    icon: "portfolio",
    text: "Build a one-page portfolio with a contact form.\nI supply copy and photos. You deploy to my hosting by 10 February 2027.\nBudget ₹8,000. Done when a test message reaches my inbox.",
  },
];

type EntryMode = "landing" | "guest" | "auth";
type AppView = "projects" | "workspace" | "instruments" | "brief" | "questions";
type Screen = { mode: EntryMode; view: AppView; panel: ProjectPanel };
type FindingFilter = "all" | Status | "blocked";
type Channel = "plain" | "whatsapp" | "slack" | "email";

const VIEW_TO_TAB: Record<AppView, string> = {
  workspace: "workspace",
  instruments: "audit",
  brief: "brief",
  questions: "questions",
  projects: "projects",
};

const TAB_TO_VIEW: Record<string, AppView> = {
  workspace: "workspace",
  audit: "instruments",
  brief: "brief",
  questions: "questions",
  projects: "projects",
};

const STATUS_ORDER: Record<Status, number> = {
  confirmed: 0,
  unclear: 1,
  excluded: 2,
  missing: 3,
};

const emptySub = () => () => { };
function useIsClient() {
  return React.useSyncExternalStore(
    emptySub,
    () => true,
    () => false,
  );
}

export default function Workspace() {
  const isClient = useIsClient();
  const [introDone, setIntroDone] = React.useState(false);
  const [entryMode, setEntryMode] = React.useState<EntryMode>("landing");
  const [dashboard, setDashboard] = React.useState<ProjectPanel>({ page: "projects" });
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
  const [editingCopy, setEditingCopy] = React.useState(false);
  const [customCopy, setCustomCopy] = React.useState<Partial<Record<Channel, { base: string; value: string }>>>({});
  const [copyHistory, setCopyHistory] = React.useState<Partial<Record<Channel, { past: string[]; future: string[] }>>>({});
  const [questionEdits, setQuestionEdits] = React.useState<Record<string, { baseQuestion: string; baseOptions: string[]; question: string; options: string[] }>>({});
  const [editingQuestionId, setEditingQuestionId] = React.useState<string | null>(null);
  const [questionDraft, setQuestionDraft] = React.useState<{ question: string; options: string[]; newOption: string } | null>(null);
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
  const focusFindings = React.useRef(false);
  const controllerRef = React.useRef<AbortController | null>(null);
  const manualSeqRef = React.useRef(0);

  // Resume the current history entry on reload/Back/Forward, or honor a direct ?tab= link.
  React.useEffect(() => {
    const navigation = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
    const saved: Screen | undefined = navigation?.type === "reload" || navigation?.type === "back_forward"
      ? window.history.state?.briefReady : undefined;
    const rawTab = new URLSearchParams(window.location.search).get("tab")?.toLowerCase() ?? "";
    const linkedView = TAB_TO_VIEW[rawTab];
    function resume(screen: Screen) {
      setEntryMode(screen.mode);
      setView(screen.view);
      setDashboard(screen.panel);
    }
    if (saved?.mode === "guest") queueMicrotask(() => resume(saved));
    else if (!saved && linkedView && linkedView !== "projects") {
      queueMicrotask(() => resume({ mode: "guest", view: linkedView, panel: { page: "projects" } }));
    }
    if (!cloud) return;
    const sub = cloud.auth.onAuthStateChange((event, session) => {
      const nextUser = session?.user ?? null;
      setUser(nextUser);
      if (event === "INITIAL_SESSION" && nextUser && saved?.mode === "auth") resume(saved);
      if (event === "INITIAL_SESSION" && nextUser && !saved && linkedView) {
        resume({ mode: "auth", view: linkedView, panel: { page: "projects" } });
      }
      if (!nextUser) setEntryMode(mode => mode === "auth" ? "landing" : mode);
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

  // Restore the draft independently from navigation.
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
              if (value.source) {
                try {
                  const rawEdits = localStorage.getItem(EDITS_STORAGE_KEY);
                  const parsed = rawEdits ? JSON.parse(rawEdits) : null;
                  if (parsed?.source === value.source) {
                    if (parsed.questionEdits && typeof parsed.questionEdits === "object") {
                      setQuestionEdits(parsed.questionEdits);
                    }
                    if (parsed.customCopy && typeof parsed.customCopy === "object") {
                      setCustomCopy(parsed.customCopy);
                    }
                  }
                } catch {
                  // Ignore malformed optional edits cache
                }
              }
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

  React.useEffect(() => {
    if (!ready) return;
    try {
      const hasEdits = Object.keys(questionEdits).length > 0 || Object.keys(customCopy).length > 0;
      if (source && hasEdits) {
        localStorage.setItem(EDITS_STORAGE_KEY, JSON.stringify({ source, questionEdits, customCopy }));
      } else {
        localStorage.removeItem(EDITS_STORAGE_KEY);
      }
    } catch {
      // Ignore storage quota errors for optional edits cache
    }
  }, [customCopy, questionEdits, ready, source]);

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
  const isSplit = busy || hasReview;
  const active = React.useMemo(() => (result ? reviewRows(result) : []), [result]);
  const pending = active.filter((f) => f.status === "unclear" || f.status === "missing");
  const oversize = text.length > LIMIT;
  const modified = !!result?.decisions.length;
  const isSignedIn = entryMode === "auth" && !!user;


  React.useEffect(() => {
    function restore(event: PopStateEvent) {
      const screen: Screen | undefined = event.state?.briefReady;
      if (!screen) return;
      const loggedOut = screen.mode === "auth" && !user;
      setEntryMode(loggedOut ? "landing" : screen.mode);
      setView(loggedOut ? "workspace" : screen.view);
      setDashboard(loggedOut ? { page: "projects" } : screen.panel);
      setConfirmReq(null);
      document.querySelectorAll<HTMLDialogElement>("dialog[open]").forEach(dialog => {
        if (!dialog.hasAttribute("data-save-panel")) dialog.close();
      });
    }
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, [user]);

  function visit(viewNext: AppView, mode: EntryMode = entryMode, panel: ProjectPanel = { page: "projects" }, replace = false) {
    const current: Screen = { mode: entryMode, view, panel: dashboard };
    const next: Screen = { mode, view: viewNext, panel };
    if (!replace && JSON.stringify(current) === JSON.stringify(next)) return;
    const browser = window.history;
    const params = new URLSearchParams(location.search);
    if (mode === "landing") params.delete("tab");
    else params.set("tab", VIEW_TO_TAB[viewNext]);
    const qs = params.toString();
    const targetUrl = location.pathname + (qs ? `?${qs}` : "");
    if (!replace) browser.replaceState({ briefReady: current }, "");
    browser[replace ? "replaceState" : "pushState"]({ briefReady: next }, "", targetUrl);
    setEntryMode(mode);
    setView(viewNext);
    setDashboard(panel);
    if (!panel.save) window.scrollTo({ top: 0, behavior: "instant" });
  }

  function enterGuest() {
    visit("workspace", "guest");
  }

  function showHome() {
    visit("workspace", "landing");
  }

  function showProjects(page: "projects" | "history" | "reviews" = "projects") {
    visit("projects", "auth", { page });
  }

  function navigate(next: AppView) {
    visit(next);
  }

  function openSignIn(signup = false) {
    setAuthSignup(signup);
    setAuthError("");
    setAuthNotice("");
    if (user) {
      visit("workspace", "auth");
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

  function pasteMessage(value: string) {
    if (text.trim() && value !== text) {
      setConfirmReq({
        title: "Replace Current Request?",
        description: "Pasting will replace your current message.",
        confirmLabel: "Replace message",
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
      pasteMessage(pasted);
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
    navigate("workspace");
    setFilter("all");
    setTopicFilter("");
    setSelected("");
    setEditing(false);
    setQuestionEdits({});
    setEditingQuestionId(null);
    setQuestionDraft(null);
    setCustomCopy({});
    setCopyHistory({});
    setEditingCopy(false);
    requestAnimationFrame(() => inputRef.current?.focus());
  }

  function requestClear() {
    if (!text && !result) return;
    setConfirmReq({
      title: "Clear this draft?",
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
      setQuestionEdits({});
      setEditingQuestionId(null);
      setQuestionDraft(null);
      setCustomCopy({});
      setCopyHistory({});
      setEditingCopy(false);
      navigate("workspace");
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
    navigate("workspace");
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

  const visibleFindings = active
    .filter((f) => {
      if (topicFilter && f.topic !== topicFilter) return false;
      if (filter === "blocked") return false;
      return filter === "all" || f.status === filter;
    })
    .sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status]);
  const visibleBlocked =
    result && (filter === "all" || filter === "blocked")
      ? result.blockedClaims.filter((b) => !topicFilter || b.topic === topicFilter)
      : [];

  const navOptions = isSignedIn
    ? [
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
      { value: "projects" as const, label: "Projects", icon: FolderOpen },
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
            <h2 id="br-auth-title" className="text-base font-semibold text-[#291913]">
              {authSignup ? "Create Account" : "Sign In"}
            </h2>
            <p className="mt-1 text-xs text-[#503e36]">
              {isClient && cloud
                ? "Sign in to save projects, version history, and client review links to your account."
                : "Sign-in is unavailable. You can still work as a guest."}
            </p>
          </div>
          <button
            type="button"
            aria-label="Close sign in dialog"
            onClick={() => authDialogRef.current?.close()}
            className="br-focus rounded-lg p-1.5 text-[#695951] hover:bg-[#f8efe7]"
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
                  setUser(res.data.session.user);
                  visit("workspace", "auth");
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
                <label className="flex flex-col gap-1 text-xs font-medium text-[#291913]">
                  Display name
                  <input name="name" required maxLength={60} autoComplete="name" className="br-field" />
                </label>
                <label className="flex flex-col gap-1 text-xs font-medium text-[#291913]">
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
            <label className="flex flex-col gap-1 text-xs font-medium text-[#291913]">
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
            <label className="flex flex-col gap-1 text-xs font-medium text-[#291913]">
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
              <p role="status" className="rounded-lg border border-[#63371f] bg-[#f8efe7] px-3 py-2 text-xs text-[#291913]">
                {authNotice}
              </p>
            )}
            {authError && (
              <p role="alert" className="rounded-lg border border-[#8d4a24] bg-[#f3e9e2] px-3 py-2 text-xs text-[#291913]">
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
    const showIntro =
      isClient &&
      !introDone &&
      !hasSeenIntro() &&
      !new URLSearchParams(window.location.search).has("tab");
    return (
      <MotionConfig reducedMotion="user">
        {showIntro && <BrandIntro onComplete={() => setIntroDone(true)} />}
        <LandingPage
          signedIn={!!user}
          onSignUp={() => openSignIn(true)}
          onContinueGuest={enterGuest}
          onSignIn={() => openSignIn(false)}
        />
        {authDialog}
      </MotionConfig>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-dvh bg-transparent pb-24 text-[#291913] md:pb-12">
        {/* Apple-style frosted sticky topbar */}
        <header className="br-nav-glass sticky top-0 z-40 border-b">
          <div className="flex h-16 w-full items-center justify-between gap-3 px-4 sm:px-6 lg:px-5">
            <div className="flex min-w-0 items-center gap-2">
              <Account
                user={isSignedIn ? user : null}
                hasSession={!!user}
                onHome={showHome}
                onNew={() => text || result ? requestClear() : clearWorkspace()}
                onProjects={() => showProjects()}
                onHistory={() => showProjects("history")}
                onReviews={() => showProjects("reviews")}
                onGuide={() => helpDialogRef.current?.showModal()}
                onSignIn={() => openSignIn()}
                busy={!ready || busy}
                onExit={() => {
                  clearWorkspace();
                  visit("workspace", "landing", { page: "projects" }, true);
                }}
              />
              <button
                type="button"
                aria-label="BriefReady home"
                onClick={showHome}
                className="br-focus flex items-center gap-2 rounded-lg py-1 pr-2 text-left"
              >
                <BrandMark className="size-8 shrink-0" />
                <span className="text-[15px] font-semibold tracking-[-0.02em] text-[#291913]" translate="no">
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
                onChange={navigate}
              />
            </div>

            <div className="flex items-center gap-2">
              {!isSignedIn && (
                <button
                  type="button"
                  onClick={() => openSignIn(false)}
                  className="br-focus rounded-lg px-2 py-2 text-sm font-semibold text-[#704027]"
                >
                  {user ? "Account" : "Sign in"}
                </button>
              )}
              <Button aria-label="How it works" variant="ghost" size="sm" onClick={() => helpDialogRef.current?.showModal()}>
                <CircleHelp aria-hidden="true" />
                <span className="hidden sm:inline">How it works</span>
              </Button>
              <ThemeToggle />
            </div>
          </div>

          {/* Medium-screen segmented row */}
          <div className="hidden border-t border-[#e4d8d0] px-4 py-2 md:flex md:justify-center lg:hidden">
            <SegmentedControl<AppView>
              id="sandal-tablet-nav"
              ariaLabel="Workspace navigation"
              options={navOptions}
              value={view}
              onChange={navigate}
              size="sm"
            />
          </div>
        </header>

        <div className="flex w-full items-start">
          <AccountSidebar
            busy={!ready || busy}
            user={isSignedIn ? user : null}
            hasSession={!!user}
            activePage={view === "projects" ? dashboard.page : "workspace"}
            onHome={showHome}
            onNew={requestClear}
            onProjects={() => showProjects("projects")}
            onHistory={() => showProjects("history")}
            onReviews={() => showProjects("reviews")}
            onGuide={() => helpDialogRef.current?.showModal()}
            onSignIn={() => openSignIn()}
            onExit={() => {
              clearWorkspace();
              visit("workspace", "landing", { page: "projects" }, true);
            }}
          />

          <main
            id="main-content"
            className="mx-auto flex w-full max-w-[1380px] min-w-0 flex-1 flex-col gap-5 px-4 pt-6 sm:px-6 lg:px-8"
          >
            {/* Header title row */}
            <div
              className={cn(
                "mx-auto flex w-full flex-wrap items-center justify-between gap-2",
                view === "workspace" && !isSplit && "max-w-4xl",
              )}
            >
              <div>
                <h1 className="text-2xl font-semibold tracking-[-0.025em] text-[#291913] sm:text-3xl">
                  {view === "projects" && isSignedIn
                    ? "Projects"
                    : view === "workspace" ? (isSignedIn && draft.project?.title || "Client request")
                      : navOptions.find(option => option.value === view)?.label}
                </h1>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {!storageOk && <span className="inline-flex items-center gap-1.5 text-xs text-[#594335]" role="status">
                  <HardDrive className="size-3.5 text-[#63371f]" aria-hidden="true" />
                  Storage unavailable · session only
                </span>}
              </div>
            </div>

            {hasReview && history.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#c29b80] bg-[#f8efe7] px-4 py-2 text-xs">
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
                    panel={dashboard}
                    onPanel={(panel, replace) => visit("projects", "auth", panel, replace)}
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
                      navigate("workspace");
                    }}
                  />
                )}

                {/* Primary Workspace */}
                {view === "workspace" && (
                  <>
                    <motion.div
                      layout
                      transition={{ duration: 0.72, ease: [0.22, 1, 0.36, 1] }}
                      className={cn(
                        "mx-auto grid w-full min-w-0 grid-cols-1 gap-5",
                        isSplit ? "lg:grid-cols-12 lg:gap-6" : "max-w-4xl",
                      )}
                    >
                      <motion.section
                        ref={leftRef}
                        layout="position"
                        transition={{ duration: 0.72, ease: [0.22, 1, 0.36, 1] }}
                        aria-label="Client request"
                        className={cn(
                          "min-w-0 scroll-mt-28",
                          isSplit && "lg:col-span-5 lg:sticky lg:top-20 lg:self-start",
                        )}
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
                          onLoadPreset={(value) => {
                            if (text.trim() && value !== text) {
                              setConfirmReq({
                                title: "Replace Current Request?",
                                description: "Loading this example will replace your current message.",
                                confirmLabel: "Load example",
                                onConfirm: () => {
                                  replaceText(value, []);
                                  inputRef.current?.focus();
                                },
                              });
                              return;
                            }
                            replaceText(value, []);
                            inputRef.current?.focus();
                          }}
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
                          reply={result && <Reply review={result} onApply={applyReview} />}
                          onClearDraft={requestClear}
                        />
                      </motion.section>

                      <motion.section
                        ref={rightRef}
                        layout="position"
                        initial={false}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
                        aria-label="Analysis results"
                        className={cn(
                          "flex min-w-0 scroll-mt-28 flex-col gap-4",
                          isSplit && "lg:col-span-7",
                        )}
                      >
                        {!hasReview || !result ? (
                          <motion.div
                            key={busy ? "analyzing" : "empty"}
                            initial={{ opacity: 0, x: busy ? 32 : 0, y: busy ? 0 : 8 }}
                            animate={{ opacity: 1, x: 0, y: 0 }}
                            transition={{ duration: 0.62, delay: busy ? 0.14 : 0, ease: [0.22, 1, 0.36, 1] }}
                            className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-[#cfae93] bg-[#ffffff] p-6 text-center"
                            role="status"
                          >
                            {busy ? (
                              <div className="flex w-full max-w-sm flex-col gap-3">
                                <h2 className="text-base font-semibold text-[#291913]">
                                  Reviewing your request… ({elapsed}s)
                                </h2>
                                <p className="text-xs text-[#503e36]">
                                  Checking the scope and looking for open questions.
                                </p>
                                <div className="br-skeleton h-12 rounded-xl" />
                                <div className="br-skeleton h-12 rounded-xl" />
                                <div className="br-skeleton h-12 w-4/5 rounded-xl" />
                              </div>
                            ) : (
                              <>
                                <h2 className="text-lg font-semibold text-[#291913]">
                                  {editing ? "Your last review is safe" : "Your review starts here"}
                                </h2>
                                <p className="max-w-sm text-xs leading-relaxed text-[#503e36]">
                                  {editing
                                    ? "Analyze your changes or cancel to return to the previous review."
                                    : "Your scope, exclusions and open questions will appear here."}
                                </p>
                              </>
                            )}
                          </motion.div>
                        ) : (
                          <motion.div
                            key="results"
                            initial={{ opacity: 0, y: 18 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.58, ease: [0.22, 1, 0.36, 1] }}
                            className="flex flex-col gap-4"
                          >
                            <ReadinessGate source={source} result={result} onOpenEditor={openEditor} />
                            {result.secondPass && (
                              <p
                                role="status"
                                className="rounded-xl border border-[#c29b80] bg-[#f8efe7] px-4 py-2.5 text-xs text-[#291913]"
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
                                className="rounded-2xl border border-[#8d4a24] border-l-2 bg-[#f3e9e2] p-4 text-xs"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <span className="flex items-center gap-1.5 font-semibold text-[#291913]">
                                    <AlertTriangle className="size-4 text-[#63371f]" aria-hidden="true" />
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
                                <p className="mt-1 text-[#503e36]">{conflict.reason}</p>
                                <div className="mt-2 flex flex-wrap gap-1.5">
                                  {conflict.relatedIds.map((id) => {
                                    const ev = result.findings.find((row) => row.id === id);
                                    return (
                                      ev?.quote && (
                                        <button
                                          key={id}
                                          type="button"
                                          onClick={() => inspect(id)}
                                          className="br-focus inline-flex items-center gap-1.5 rounded-lg border border-[#c29b80] bg-[#ffffff] px-2 py-1 text-[11px] text-[#291913] hover:border-[#63371f]"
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
                                className="rounded-xl border border-dotted border-[#8d4a24] bg-[#ffefd3] p-3.5 text-xs"
                              >
                                <summary className="cursor-pointer font-semibold text-[#291913]">
                                  Sources disagree · {c.reason}
                                </summary>
                                <div className="mt-2 flex flex-col gap-1 text-[#503e36]">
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
                            <div className="flex scroll-mt-36 flex-wrap items-center justify-between gap-2 overflow-x-auto pb-1"
                              ref={element => {
                                if (element && focusFindings.current) {
                                  focusFindings.current = false;
                                  element.scrollIntoView({ block: "start", behavior: "instant" });
                                }
                              }}>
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

                            {/* Finding cards (ordered Confirmed → Unclear → Out of Scope → Missing → Blocked) */}
                            {visibleFindings.map((f) => {
                              const isSelected = selected === f.id;
                              return (
                                <article
                                  key={f.id}
                                  data-finding-id={f.id}
                                  className={cn(
                                    "flex flex-col gap-2 rounded-2xl p-4 transition-colors",
                                    f.status === "confirmed" && "border border-solid border-[#a4d4c7]/70 bg-[#f1fbf7]/80",
                                    f.status === "unclear" && "border border-dotted border-[#dab06c] bg-[#fff9ed]",
                                    f.status === "excluded" && "border border-solid border-[#b9c8ed]/70 bg-[#f3f6ff]/80",
                                    f.status === "missing" && "border border-dashed border-[#c8bbe4] bg-[#f8f6ff]",
                                    isSelected && "ring-2 ring-[#63371f]",
                                  )}
                                >
                                  <div className="flex flex-wrap items-start justify-between gap-2">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <StatusBadge status={f.status} />
                                      <Pill tone="neutral">{formalTopicLabels[f.topic]}</Pill>
                                      {f.manual && <Pill tone="sandal">User supplied</Pill>}
                                    </div>
                                    {(f.status === "unclear" || f.status === "missing") && (
                                      <Button
                                        variant="secondary"
                                        size="xs"
                                        aria-label={`Resolve ${f.claim}`}
                                        onClick={() => openEditor(f.id)}
                                      >
                                        <span>Resolve</span>
                                      </Button>
                                    )}
                                  </div>
                                  <h3 className="text-sm font-semibold text-[#291913]">{f.claim}</h3>
                                  {"english" in f && f.english && (
                                    <p className="text-xs text-[#503e36]">
                                      Suggested translation · {f.english}
                                    </p>
                                  )}
                                  {!f.manual &&
                                    (f.status === "unclear" || f.id.startsWith("conflict-")) && (
                                      <p className="text-xs text-[#503e36]">{f.reason}</p>
                                    )}
                                  {f.quote && (
                                    <button
                                      type="button"
                                      onClick={() => inspect(f.id)}
                                      className="br-focus inline-flex max-w-full items-center gap-2 self-start rounded-lg border border-[#e4d8d0] bg-[#ffffff] px-2.5 py-1 text-left text-xs text-[#291913] hover:border-[#63371f]"
                                    >
                                      <LineBadge lineId={f.lineId} />
                                      <span className="truncate">“{f.quote}”</span>
                                    </button>
                                  )}
                                </article>
                              );
                            })}

                            {/* Blocked for Review notices */}
                            {visibleBlocked.map((claim) => (
                              <article
                                key={claim.id}
                                data-finding-id={claim.id}
                                className="flex flex-col gap-2 rounded-2xl border border-[#8d4a24] border-l-2 bg-[#f3e9e2] p-4"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <StatusBadge status="blocked" />
                                    <Pill tone="neutral">{formalTopicLabels[claim.topic]}</Pill>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => inspect(claim.id)}
                                    className="br-focus inline-flex items-center gap-1.5 rounded-lg border border-[#c29b80] bg-[#ffffff] px-2 py-1 text-[11px] font-medium text-[#291913]"
                                  >
                                    <LineBadge lineId={claim.lineId} />
                                    <span>“{claim.quote}”</span>
                                  </button>
                                </div>
                                <h3 className="text-sm font-semibold text-[#291913]">{claim.claim}</h3>
                                <p className="text-xs text-[#503e36]">
                                  {claim.blockedReason} — omitted from confirmed checklist pending review.
                                </p>
                              </article>
                            ))}

                            {/* Risk Register, Suggested Criteria, Dismissed Items */}
                            {risks(result).length > 0 && (
                              <details className="rounded-xl border border-[#e4d8d0] bg-[#ffffff] p-3.5 text-xs">
                                <summary className="cursor-pointer font-semibold text-[#63371f]">
                                  Project risks · {risks(result).length}
                                </summary>
                                <div className="mt-2 flex flex-col gap-2">
                                  {risks(result).map((item) => (
                                    <div
                                      key={item.id}
                                      className="flex flex-wrap items-center justify-between gap-2 border-t border-[#e4d8d0] pt-2"
                                    >
                                      <div className="min-w-0 flex-1">
                                        <strong className="text-[#291913]">
                                          {item.severity} · {item.title}
                                        </strong>
                                        <p className="text-[#503e36]">{item.impact}</p>
                                      </div>
                                      <Button variant="ghost" size="xs" onClick={() => openEditor(item.id)}>
                                        Resolve
                                      </Button>
                                    </div>
                                  ))}
                                </div>
                              </details>
                            )}



                            {result.decisions.some((d) => d.action === "dismiss") && (
                              <details className="rounded-xl border border-[#e4d8d0] bg-[#ffffff] p-3.5 text-xs">
                                <summary className="cursor-pointer font-semibold text-[#503e36]">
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

                          </motion.div>
                        )}
                      </motion.section>
                    </motion.div>
                  </>
                )}

                {/* Evidence-First Scope Instruments + Full Verification Audit */}
                {view === "instruments" && (
                  <div className="flex flex-col gap-5" data-slot="insights-view">
                    <ScopeInstruments
                      result={result}
                      counts={{ confirmed: confirmedCount, unclear: unclearCount, missing: missingCount, excluded: excludedCount, blocked: blockedCount }}
                      onReview={(topic, status) => {
                        focusFindings.current = true;
                        setTopicFilter(topic);
                        setFilter(status);
                        setEditing(false);
                        navigate("workspace");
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
                      <h2 className="text-base font-semibold text-[#291913]">Your draft brief</h2>
                      <p className="mt-1 text-xs text-[#503e36]">
                        Analyze a request to build an editable brief and a checklist of agreed work.
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12" data-slot="brief-view">
                      <div className="br-paper flex flex-col gap-3 rounded-2xl p-5 lg:col-span-7">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e4d8d0] pb-3">
                          <h2 className="text-base font-semibold text-[#291913]">Project brief</h2>
                          <span className="text-[11px] text-[#695951]">
                            Edit an item to update your brief and client questions.
                          </span>
                        </div>
                        {orderedTopics.map((t) => {
                          const rows = active.filter((f) => f.topic === t && f.status !== "excluded");
                          if (!rows.length) return null;
                          return (
                            <section
                              key={t}
                              className="flex flex-col gap-1.5 rounded-xl border border-[#e4d8d0] bg-[#fcfaf8] p-3.5"
                            >
                              <h3 className="text-xs font-semibold text-[#63371f]">
                                {formalTopicLabels[t]}
                              </h3>
                              {rows.map((f) => (
                                <button
                                  key={f.id}
                                  type="button"
                                  onClick={() => openEditor(f.id)}
                                  className="br-focus flex w-full items-center justify-between gap-2 rounded-lg border border-[#e4d8d0] bg-[#ffffff] px-3 py-2 text-left text-sm hover:border-[#63371f]"
                                >
                                  <span className="min-w-0 flex-1">
                                    <span className="block text-[#291913]">{f.claim}</span>
                                    {(f.status === "unclear" || f.status === "missing") && (
                                      <span className="text-[11px] text-[#8d4a24]">To be confirmed</span>
                                    )}
                                    {f.manual && (
                                      <span className="ml-2 text-[11px] text-[#63371f]">
                                        Confirmed by you
                                      </span>
                                    )}
                                  </span>
                                  <Pencil className="size-3.5 shrink-0 text-[#695951]" aria-hidden="true" />
                                </button>
                              ))}
                            </section>
                          );
                        })}
                        {active.some((f) => f.status === "excluded") && (
                          <section className="rounded-xl border border-[#c29b80] bg-[#e8edff] p-3.5">
                            <h3 className="text-xs font-semibold text-[#291913]">
                              Outside current scope
                            </h3>
                            {active
                              .filter((f) => f.status === "excluded")
                              .map((f) => (
                                <p key={f.id} className="mt-1 text-xs text-[#291913]">
                                  • {f.claim}
                                </p>
                              ))}
                          </section>
                        )}
                      </div>

                      <div className="flex flex-col gap-5 lg:col-span-5">
                        <div className="br-paper flex flex-col gap-3 rounded-2xl p-5">
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="text-sm font-semibold text-[#291913]">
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
                                  className="flex items-center gap-2 rounded-xl border border-[#63371f] bg-[#f8efe7] px-3 py-2 text-xs text-[#291913]"
                                >
                                  <ShieldCheck className="size-4 shrink-0 text-[#63371f]" aria-hidden="true" />
                                  <span className="min-w-0 flex-1 break-words">{c}</span>
                                  {fact && (
                                    <>
                                      <button
                                        type="button"
                                        aria-label={`Edit task ${c}`}
                                        onClick={() => openEditor(fact.id)}
                                        className="br-focus rounded p-1 text-[#503e36] hover:bg-[#f3e9e2]"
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
                                        className="br-focus rounded p-1 text-[#503e36] hover:bg-[#f3e9e2]"
                                      >
                                        <Trash2 className="size-3.5" aria-hidden="true" />
                                      </button>
                                    </>
                                  )}
                                </div>
                              );
                            })
                          ) : (
                            <p className="text-xs text-[#695951]">No confirmed deliverables yet.</p>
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
                          <pre className="br-mono max-h-64 overflow-auto rounded-xl border border-[#e4d8d0] bg-[#fcfaf8] p-3 text-[11px] leading-relaxed whitespace-pre-wrap text-[#291913]">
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
                      <h2 className="text-base font-semibold text-[#291913]">
                        Questions for your client
                      </h2>
                      <p className="mt-1 text-xs text-[#503e36]">
                        Analyze a request to get prioritized questions you can copy into a message.
                      </p>
                    </div>
                  ) : (
                    (() => {
                      const effectiveQuestions = result.questions.map((q) => {
                        const ed = questionEdits[q.findingId];
                        if (
                          ed &&
                          ed.baseQuestion === q.question &&
                          JSON.stringify(ed.baseOptions) === JSON.stringify(q.options)
                        ) {
                          return { ...q, question: ed.question, options: ed.options };
                        }
                        return q;
                      });
                      const generatedCopy = formatQuestions(effectiveQuestions, channel);
                      const savedEdit = customCopy[channel];
                      const activeCopy = savedEdit && savedEdit.base === generatedCopy ? savedEdit.value : generatedCopy;
                      const isCustomCopy = activeCopy !== generatedCopy;
                      const addOptionToDraft = () => {
                        setQuestionDraft((prev) => {
                          if (!prev) return prev;
                          const label = prev.newOption.trim();
                          if (!label) return prev;
                          const otherIdx = prev.options.findIndex((o) => /^other\b/i.test(o));
                          const options =
                            otherIdx >= 0
                              ? [...prev.options.slice(0, otherIdx), label, ...prev.options.slice(otherIdx)]
                              : [...prev.options, label];
                          return { ...prev, options, newOption: "" };
                        });
                      };

                      return (
                        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12" data-slot="questions-view">
                          <div className="flex flex-col gap-3 lg:col-span-7">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div>
                                <h2 className="text-base font-semibold text-[#291913]">
                                  Client questions
                                </h2>
                                <p className="text-xs text-[#503e36]">
                                  Confirm each answer with your client.
                                  {result.remainingQuestions.length > 0 &&
                                    ` ${result.remainingQuestions.length} more in queue.`}
                                </p>
                              </div>
                            </div>

                            {!effectiveQuestions.length ? (
                              <div className="flex items-center gap-2 rounded-2xl border border-[#63371f] bg-[#f8efe7] p-4 text-sm text-[#291913]">
                                <ShieldCheck className="size-4 text-[#63371f]" aria-hidden="true" />
                                <span>No outstanding questions.</span>
                              </div>
                            ) : (
                              effectiveQuestions.map((q, i) => {
                                const orig = result.questions[i];
                                const isEditingCard = editingQuestionId === q.findingId && questionDraft;
                                const isEditedCard =
                                  !!orig &&
                                  (orig.question !== q.question ||
                                    JSON.stringify(orig.options) !== JSON.stringify(q.options));
                                return (
                                  <article
                                    key={q.findingId}
                                    data-question-id={q.findingId}
                                    className={cn(
                                      "flex flex-col gap-2.5 rounded-2xl p-4",
                                      q.priority === "blocker"
                                        ? "border border-[#8d4a24] border-l-2 bg-[#f3e9e2]"
                                        : "border border-dotted border-[#8d4a24] bg-[#ffefd3]",
                                    )}
                                  >
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                      <Pill tone={q.priority === "blocker" ? "chestnut" : "outline"}>
                                        {q.priority === "blocker" ? "Blocker" : "Scope risk"}
                                      </Pill>
                                      <div className="flex items-center gap-1.5">
                                        {isEditedCard && !isEditingCard && (
                                          <button
                                            type="button"
                                            onClick={() =>
                                              setQuestionEdits((prev) => {
                                                const next = { ...prev };
                                                delete next[q.findingId];
                                                return next;
                                              })
                                            }
                                            className="br-focus inline-flex items-center gap-1 rounded-lg border border-[#e4d8d0] bg-[#ffffff] px-2 py-1 text-[11px] font-medium text-[#503e36] transition-colors hover:border-[#c29b80] hover:bg-[#f8efe7] hover:text-[#291913]"
                                            aria-label={`Reset question ${i + 1}`}
                                          >
                                            <RotateCcw className="size-3" aria-hidden="true" />
                                            <span>Reset</span>
                                          </button>
                                        )}
                                        {!isEditingCard && (
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setEditingQuestionId(q.findingId);
                                              setQuestionDraft({
                                                question: q.question,
                                                options: [...q.options],
                                                newOption: "",
                                              });
                                            }}
                                            className="br-focus inline-flex items-center gap-1 rounded-lg border border-[#e4d8d0] bg-[#ffffff] px-2 py-1 text-[11px] font-medium text-[#291913] transition-colors hover:border-[#c29b80] hover:bg-[#f8efe7]"
                                            aria-label={`Edit question ${i + 1}`}
                                          >
                                            <Pencil className="size-3" aria-hidden="true" />
                                            <span>Edit</span>
                                          </button>
                                        )}
                                      </div>
                                    </div>

                                    {isEditingCard ? (
                                      <div className="flex flex-col gap-2.5">
                                        <label className="flex flex-col gap-1">
                                          <span className="text-[11px] font-semibold text-[#503e36]">Question</span>
                                          <input
                                            type="text"
                                            aria-label={`Question ${i + 1} text`}
                                            value={questionDraft.question}
                                            onChange={(e) =>
                                              setQuestionDraft((prev) =>
                                                prev ? { ...prev, question: e.target.value } : prev,
                                              )
                                            }
                                            className="br-field"
                                          />
                                        </label>
                                        <div className="flex flex-col gap-1.5">
                                          <span className="text-[11px] font-semibold text-[#503e36]">Options</span>
                                          {questionDraft.options.map((opt, j) => (
                                            <div key={j} className="flex items-center gap-1.5">
                                              <span className="w-5 shrink-0 text-center text-[11px] font-semibold text-[#695951]">
                                                {/^other\b/i.test(opt) ? "•" : String.fromCharCode(65 + j)}
                                              </span>
                                              <input
                                                type="text"
                                                aria-label={`Option ${j + 1}`}
                                                value={opt}
                                                onChange={(e) => {
                                                  const val = e.target.value;
                                                  setQuestionDraft((prev) =>
                                                    prev
                                                      ? {
                                                        ...prev,
                                                        options: prev.options.map((item, idx) =>
                                                          idx === j ? val : item,
                                                        ),
                                                      }
                                                      : prev,
                                                  );
                                                }}
                                                className="br-field py-1.5 text-xs"
                                              />
                                              <button
                                                type="button"
                                                aria-label={`Remove option ${j + 1}`}
                                                onClick={() =>
                                                  setQuestionDraft((prev) =>
                                                    prev
                                                      ? {
                                                        ...prev,
                                                        options: prev.options.filter((_, idx) => idx !== j),
                                                      }
                                                      : prev,
                                                  )
                                                }
                                                className="br-focus inline-flex size-8 shrink-0 items-center justify-center rounded-lg border border-[#e4d8d0] bg-[#ffffff] text-[#503e36] hover:border-[#8d4a24] hover:text-[#63371f]"
                                              >
                                                <X className="size-3.5" aria-hidden="true" />
                                              </button>
                                            </div>
                                          ))}
                                          <div className="flex items-center gap-1.5 pt-0.5">
                                            <input
                                              type="text"
                                              aria-label="New option"
                                              placeholder="Add another option…"
                                              value={questionDraft.newOption}
                                              onChange={(e) =>
                                                setQuestionDraft((prev) =>
                                                  prev ? { ...prev, newOption: e.target.value } : prev,
                                                )
                                              }
                                              onKeyDown={(e) => {
                                                if (e.key === "Enter") {
                                                  e.preventDefault();
                                                  addOptionToDraft();
                                                }
                                              }}
                                              className="br-field py-1.5 text-xs"
                                            />
                                            <Button
                                              variant="secondary"
                                              size="xs"
                                              disabled={!questionDraft.newOption.trim()}
                                              onClick={addOptionToDraft}
                                            >
                                              <Plus aria-hidden="true" />
                                              <span>Add</span>
                                            </Button>
                                          </div>
                                        </div>
                                        <div className="flex flex-wrap items-center gap-2 pt-1">
                                          <Button
                                            variant="primary"
                                            size="xs"
                                            disabled={!questionDraft.question.trim()}
                                            onClick={() => {
                                              const cleanedOpts = questionDraft.options
                                                .map((o) => o.trim())
                                                .filter(Boolean);
                                              if (questionDraft.newOption.trim()) {
                                                const extra = questionDraft.newOption.trim();
                                                const otherIdx = cleanedOpts.findIndex((o) => /^other\b/i.test(o));
                                                if (otherIdx >= 0) cleanedOpts.splice(otherIdx, 0, extra);
                                                else cleanedOpts.push(extra);
                                              }
                                              if (orig) {
                                                setQuestionEdits((prev) => ({
                                                  ...prev,
                                                  [q.findingId]: {
                                                    baseQuestion: orig.question,
                                                    baseOptions: [...orig.options],
                                                    question: questionDraft.question.trim(),
                                                    options: cleanedOpts,
                                                  },
                                                }));
                                              }
                                              setEditingQuestionId(null);
                                              setQuestionDraft(null);
                                            }}
                                          >
                                            Save
                                          </Button>
                                          <Button
                                            variant="ghost"
                                            size="xs"
                                            onClick={() => {
                                              setEditingQuestionId(null);
                                              setQuestionDraft(null);
                                            }}
                                          >
                                            Cancel
                                          </Button>
                                        </div>
                                      </div>
                                    ) : (
                                      <>
                                        <h3 className="text-sm font-semibold text-[#291913]">
                                          {i + 1}. {q.question}
                                        </h3>
                                        <div className="flex flex-wrap gap-1.5 text-xs">
                                          {q.options.map((o, j) => (
                                            <span
                                              key={`${o}-${j}`}
                                              className="rounded-lg border border-[#e4d8d0] bg-[#ffffff] px-2.5 py-1 text-[#291913]"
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
                                        </Button>
                                      </>
                                    )}
                                  </article>
                                );
                              })
                            )}
                          </div>

                          {effectiveQuestions.length > 0 && (
                            <div className="lg:col-span-5">
                              <div className="br-paper flex flex-col gap-3 rounded-2xl p-5 lg:sticky lg:top-20">
                                <h3 className="text-sm font-semibold text-[#291913]">Copy Questions</h3>
                                <SegmentedControl<Channel>
                                  id="sandal-q-channel"
                                  ariaLabel="Question format"
                                  size="sm"
                                  fullWidth
                                  value={channel}
                                  onChange={(next) => {
                                    setChannel(next);
                                    setEditingCopy(false);
                                  }}
                                  options={[
                                    { value: "whatsapp", label: "WhatsApp" },
                                    { value: "slack", label: "Slack" },
                                    { value: "email", label: "Email" },
                                    { value: "plain", label: "Plain" },
                                  ]}
                                />
                                <div className="relative">
                                  <div className="absolute top-2 right-2 z-10 flex items-center gap-1">
                                    {isCustomCopy && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setCopyHistory((h) => {
                                            const entry = h[channel] ?? { past: [], future: [] };
                                            return {
                                              ...h,
                                              [channel]: { past: [...entry.past.slice(-99), activeCopy], future: [] },
                                            };
                                          });
                                          setCustomCopy((prev) => {
                                            const next = { ...prev };
                                            delete next[channel];
                                            return next;
                                          });
                                        }}
                                        className="br-focus inline-flex items-center gap-1 rounded-lg border border-[#e4d8d0] bg-[#ffffff] px-2 py-1 text-[11px] font-medium text-[#503e36] transition-colors hover:border-[#c29b80] hover:bg-[#f8efe7] hover:text-[#291913]"
                                        aria-label="Reset message to default"
                                      >
                                        <RotateCcw className="size-3" aria-hidden="true" />
                                        <span>Reset</span>
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => setEditingCopy((v) => !v)}
                                      className="br-focus inline-flex items-center gap-1 rounded-lg border border-[#e4d8d0] bg-[#ffffff] px-2 py-1 text-[11px] font-medium text-[#291913] transition-colors hover:border-[#c29b80] hover:bg-[#f8efe7]"
                                      aria-label={editingCopy ? "Save questions message" : "Edit questions message"}
                                    >
                                      {!editingCopy && (
                                        <Pencil className="size-3" aria-hidden="true" />
                                      )}
                                      <span>{editingCopy ? "Save" : "Edit"}</span>
                                    </button>
                                  </div>
                                  {editingCopy ? (
                                    <textarea
                                      aria-label="Edit questions message"
                                      value={activeCopy}
                                      autoFocus
                                      onChange={(e) => {
                                        const val = e.target.value;
                                        setCopyHistory((h) => {
                                          const entry = h[channel] ?? { past: [], future: [] };
                                          return {
                                            ...h,
                                            [channel]: { past: [...entry.past.slice(-99), activeCopy], future: [] },
                                          };
                                        });
                                        setCustomCopy((prev) => ({
                                          ...prev,
                                          [channel]: { base: generatedCopy, value: val },
                                        }));
                                      }}
                                      onKeyDown={(e) => {
                                        const mod = e.ctrlKey || e.metaKey;
                                        if (!mod) return;
                                        const key = e.key.toLowerCase();
                                        const isUndo = key === "z" && !e.shiftKey;
                                        const isRedo = (key === "z" && e.shiftKey) || key === "y";
                                        if (!isUndo && !isRedo) return;
                                        const entry = copyHistory[channel];
                                        if (!entry) return;
                                        if (isUndo && entry.past.length) {
                                          e.preventDefault();
                                          const previous = entry.past[entry.past.length - 1];
                                          setCopyHistory((h) => {
                                            const cur = h[channel] ?? entry;
                                            return {
                                              ...h,
                                              [channel]: {
                                                past: cur.past.slice(0, -1),
                                                future: [activeCopy, ...cur.future.slice(0, 99)],
                                              },
                                            };
                                          });
                                          setCustomCopy((prev) => ({
                                            ...prev,
                                            [channel]: { base: generatedCopy, value: previous },
                                          }));
                                        } else if (isRedo && entry.future.length) {
                                          e.preventDefault();
                                          const nextVal = entry.future[0];
                                          setCopyHistory((h) => {
                                            const cur = h[channel] ?? entry;
                                            return {
                                              ...h,
                                              [channel]: {
                                                past: [...cur.past.slice(-99), activeCopy],
                                                future: cur.future.slice(1),
                                              },
                                            };
                                          });
                                          setCustomCopy((prev) => ({
                                            ...prev,
                                            [channel]: { base: generatedCopy, value: nextVal },
                                          }));
                                        }
                                      }}
                                      className="br-mono br-focus min-h-72 max-h-96 w-full resize-y overflow-auto rounded-xl border border-[#c29b80] bg-[#fcfaf8] p-3.5 pr-28 text-[11px] leading-relaxed text-[#291913] outline-none"
                                    />
                                  ) : (
                                    <pre className="br-mono max-h-96 overflow-auto rounded-xl border border-[#e4d8d0] bg-[#fcfaf8] p-3.5 pr-20 text-[11px] leading-relaxed whitespace-pre-wrap text-[#291913]">
                                      {activeCopy}
                                    </pre>
                                  )}
                                </div>
                                <CopyButton
                                  text={activeCopy}
                                  label="Copy questions"
                                  className="w-full"
                                />
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })()
                  )
                )}
              </motion.div>
            </AnimatePresence>
          </main>
        </div>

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
                  onClick={() => navigate(opt.value)}
                  className={cn(
                    "br-focus flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-[10px] font-medium transition-colors",
                    activeTab ? "bg-[#63371f] text-[#fcfaf8]" : "text-[#503e36]",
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
              <h2 id="br-help-title" className="text-base font-semibold text-[#291913]">
                How it works
              </h2>
              <button
                type="button"
                aria-label="Close help"
                onClick={() => helpDialogRef.current?.close()}
                className="br-focus rounded-lg p-1.5 text-[#695951] hover:bg-[#f8efe7]"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>
            <ol className="grid gap-4 text-sm leading-relaxed text-[#503e36]">
              <li><strong>1. Add the request.</strong> Paste a message, upload a file or record a note. Remove sensitive details before analysis.</li>
              <li><strong>2. Review the scope.</strong> Select a quote to see the original wording. Resolve unclear items or add the client’s reply.</li>
              <li><strong>3. Share the brief.</strong> Copy open questions or download your brief. Sign in to save versions under Projects.</li>
            </ol>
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
                  <h2 id="br-editor-title" className="mt-1.5 text-base font-semibold text-[#291913]">
                    Confirm detail
                  </h2>
                </div>
                <button
                  type="button"
                  aria-label="Close editor"
                  onClick={() => editorDialogRef.current?.close()}
                  className="br-focus rounded-lg p-1.5 text-[#695951] hover:bg-[#f8efe7]"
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

              <p className="text-sm text-[#291913]">{targetQuestion?.question ?? target.claim}</p>

              {target.quote && (
                <blockquote className="rounded-xl border border-[#e4d8d0] bg-[#ffffff] px-3 py-2 text-xs text-[#503e36]">
                  {target.lineId && <LineBadge lineId={target.lineId} className="mr-2" />}“{target.quote}”
                </blockquote>
              )}

              <label className="flex flex-col gap-1.5 text-xs font-semibold text-[#291913]">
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
                <p role="alert" className="text-xs text-[#63371f]">
                  {decisionError}
                </p>
              ) : (
                <p className="text-[11px] text-[#695951]">
                  Your answer will be marked as user supplied.
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#e4d8d0] pt-3">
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
