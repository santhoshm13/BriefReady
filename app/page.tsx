"use client";
import { useState, useEffect } from "react";
import {
  ArrowRight,
  FileCheck2,
  LockKeyhole,
  Copy,
  Trash2,
  ScanText,
} from "lucide-react";
import { localReview, summarize, topics, type Draft } from "./workspace";

const samples = [
  [
    "Bakery chat",
    "Build a modern website for my bakery with a menu page and standard online ordering quickly.\nWe do NOT need online payments yet.",
  ],
  [
    "Conflicting scope",
    "We need a site with 3 pages.\nWe need exactly 5 pages at launch.\nMaybe add login.",
  ],
  [
    "Detailed brief",
    "Build one page with a contact form. I supply copy and photos.\nYou deploy to my hosting by 10 February 2027.\nBudget ₹8,000. Done when a test message reaches my inbox.",
  ],
];
const key = "briefready.workspace.1";
export default function Home() {
  const [text, setText] = useState(""),
    [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false),
    [note, setNote] = useState(""),
    [active, setActive] = useState("");
  const [tab, setTab] = useState("Evidence"),
    [ai, setAi] = useState(false),
    [email, setEmail] = useState(false);
  useEffect(() => {
    const restore = window.setTimeout(() => {
      try {
        const saved = JSON.parse(localStorage.getItem(key) || "null");
        if (saved?.data?.findings && saved.edits) {
          summarize(saved);
          setDraft(saved);
          setText(saved.text);
        }
      } catch {
        setNote("Could not restore your saved draft.");
      }
    }, 0);
    return () => window.clearTimeout(restore);
  }, []);
  function save(next: Draft | null) {
    setDraft(next);
    setNote("");
    try {
      if (next) localStorage.setItem(key, JSON.stringify(next));
      else localStorage.removeItem(key);
    } catch {
      setNote("Browser storage unavailable. Copy your work before leaving.");
    }
  }
  function edit(id: string, value?: string | null) {
    if (!draft) return;
    const edits = { ...draft.edits };
    if (value === undefined) delete edits[id];
    else edits[id] = value;
    save({ ...draft, edits });
  }
  async function analyze() {
    if (text.trim().length < 3)
      return setNote("Paste a project request or choose an example.");
    if (
      draft &&
      Object.keys(draft.edits).length &&
      !confirm("Replace your edited review?")
    )
      return;
    setBusy(true);
    setNote("");
    try {
      let data;
      if (ai) {
        const response = await fetch("/api/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text }),
        });
        const body = await response.json();
        if (!response.ok) {
          if (response.status < 429 && body.error?.code !== "TRUNCATED")
            return setNote(body.error?.message || "Check your request.");
          data = localReview(text);
          if (!data.findings.length)
            return setNote(
              body.error?.message + " Local review found no supported phrases.",
            );
          save({
            text,
            mode: "Local fallback · reduced coverage",
            data,
            edits: {},
          });
          setNote(body.error?.message + " Using limited local matching.");
          setActive("");
          setTab("Evidence");
          return;
        }
        data = {
          findings: body.findings.filter(
            (f: { status: string }) => f.status !== "missing",
          ),
          blockedClaims: body.blockedClaims,
          partial: Boolean(body.partial),
        };
      } else data = localReview(text);
      if (!data.findings.length && !data.blockedClaims.length)
        return setNote(
          "No recognizable project details. Add a deliverable or try Gemini.",
        );
      save({
        text,
        mode: ai
          ? data.partial
            ? "Gemini · partial review"
            : "Gemini"
          : "Local · limited coverage",
        data,
        edits: {},
      });
      setTab("Evidence");
      setActive("");
    } catch {
      setNote(
        "Analysis failed. Your previous review is preserved. Select Local review for limited offline matching.",
      );
    } finally {
      setBusy(false);
    }
  }
  const review = draft && summarize(draft);
  const selected = draft?.data.findings.find((f) => f.id === active);
  const output =
    tab === "Brief"
      ? review?.output
      : (email
          ? "Hello,\n\nCould you clarify these project details?\n\n"
          : "") +
        review?.questions.map((q, i) => i + 1 + ". " + q).join("\n\n") +
        (email ? "\n\nThank you!" : "");
  const stale = draft && draft.text !== text;
  return (
    <main>
      <header>
        <strong>
          <FileCheck2 /> BriefReady
        </strong>
        <button
          disabled={busy}
          onClick={() => {
            if (confirm("Clear the request and saved review?")) {
              save(null);
              setText("");
              setActive("");
            }
          }}
        >
          <Trash2 size={15} /> Clear draft
        </button>
      </header>
      <div className="intro">
        <small>01 &nbsp; / &nbsp; PROJECT INTAKE</small>
        <h1>
          What did the client <em>ask for?</em>
        </h1>
        <p>
          Trace each requirement to its source and turn open decisions into
          client questions.
        </p>
      </div>
      <div className="gridbox">
        <section>
          <h2>
            <ScanText /> Client request
          </h2>
          <div className="choices">
            {samples.map(([name, s]) => (
              <button key={name} disabled={busy} onClick={() => setText(s)}>
                {name}
              </button>
            ))}
          </div>
          {selected && !stale ? (
            <>
              <pre className="source">
                {text.slice(0, selected.start)}
                <mark>{selected.quote}</mark>
                {text.slice(selected.end)}
              </pre>
              <button onClick={() => setActive("")}>Edit request</button>
            </>
          ) : (
            <textarea
              aria-label="Client request"
              disabled={busy}
              maxLength={10000}
              placeholder="Paste a client email or chat here…"
              value={text}
              onChange={(e) => {
                setActive("");
                setText(e.target.value);
              }}
            />
          )}
          <div className="bar">
            <select
              disabled={busy}
              aria-label="Analysis mode"
              value={ai ? "ai" : "local"}
              onChange={(e) => setAi(e.target.value === "ai")}
            >
              <option value="local">Local review</option>
              <option value="ai">Gemini AI</option>
            </select>
            <span>{text.length} / 10,000</span>
          </div>
          <button className="primary" disabled={busy} onClick={analyze}>
            {busy ? "Analyzing…" : "Analyze request"}
            <ArrowRight size={18} />
          </button>
          <p className="hint">
            <LockKeyhole size={16} />
            {ai
              ? "Text goes to Gemini. Remove confidential details first."
              : "Local review uses limited phrase matching. Check every finding."}{" "}
            Reviews save in this browser.
          </p>
          <p role="status">{note}</p>
        </section>
        <section>
          {!review || !draft ? (
            <div className="empty">
              <FileCheck2 size={44} />
              <h2>Your scope review</h2>
              <p>
                Choose a sample or paste a message, then select Analyze request.
              </p>
            </div>
          ) : (
            <>
              <div className="bar">
                <h2>{review.coverage}/7 topics mentioned</h2>
                <span>
                  {draft.mode} · {review.open.length} open
                </span>
              </div>
              <p>
                <b>{review.domains.join(" · ")}</b>
              </p>
              <p className="hint">
                {review.estimate} ·{" "}
                {review.readiness === "conditional"
                  ? "Conditionally ready"
                  : review.readiness}{" "}
                · Fixed price {review.fixedReady ? "ready" : "not ready"}
              </p>
              <p>{review.explanation}</p>
              {review.assumptions.length > 0 && (
                <p className="hint">
                  Clarify first — {review.assumptions.join(", ")}
                </p>
              )}
              {stale && (
                <p role="alert">
                  Showing the previous review. Analyze the new text to update
                  it.
                </p>
              )}
              <nav>
                {["Evidence", "Brief", "Questions"].map((t) => (
                  <button
                    key={t}
                    aria-pressed={tab === t}
                    onClick={() => setTab(t)}
                  >
                    {t}
                  </button>
                ))}
              </nav>
              {tab === "Evidence" ? (
                <>
                  {review.visible.map((f) => (
                    <article key={f.id}>
                      <small className={f.status}>
                        {f.status} · {topics[f.topic][0]}{" "}
                        {f.resolution === "open" && " · " + f.priority}
                      </small>
                      <h3>{f.claim}</h3>
                      <p>{f.reason}</p>
                      <p className="hint">
                        {f.origin}
                        {f.parentId &&
                          " · Context from “" +
                            draft.data.findings.find(
                              (item) => item.id === f.parentId,
                            )?.quote +
                            "”"}
                      </p>
                      {f.resolution === "open" && <p>{f.question}</p>}
                      {f.quote && (
                        <button
                          disabled={!!stale}
                          onClick={() => {
                            setActive(f.id);
                            document
                              .querySelector("section")
                              ?.scrollIntoView({ block: "nearest" });
                          }}
                        >
                          L{f.lineId} · {f.quote}
                        </button>
                      )}
                      {f.status !== "excluded" && (
                        <button
                          onClick={() => {
                            const value = prompt(
                              "Enter the agreed detail. This will be marked user supplied.",
                              f.status === "confirmed" ? f.claim : "",
                            );
                            if (value?.trim()) edit(f.id, value.trim());
                          }}
                        >
                          {f.status === "confirmed" ? "Edit" : "Resolve"}
                        </button>
                      )}
                      {f.resolution === "open" && (
                        <button onClick={() => edit(f.id, null)}>
                          Dismiss
                        </button>
                      )}
                      {draft.edits[f.id] && (
                        <button onClick={() => edit(f.id)}>Undo</button>
                      )}
                    </article>
                  ))}
                  {Object.entries(draft.edits).map(
                    ([id, v]) =>
                      v === null && (
                        <button key={id} onClick={() => edit(id)}>
                          Restore {id}
                        </button>
                      ),
                  )}
                  {draft.data.blockedClaims.map((b) => (
                    <article key={b.id}>
                      <b>Blocked · {b.claim}</b>
                      <p>{b.blockedReason}</p>
                    </article>
                  ))}
                </>
              ) : tab === "Questions" && !review.open.length ? (
                <p>No open questions.</p>
              ) : (
                <>
                  {tab === "Questions" && (
                    <button onClick={() => setEmail(!email)}>
                      Format · {email ? "Email" : "WhatsApp"}
                    </button>
                  )}
                  <pre>{output}</pre>
                  <button
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(output || "");
                        setNote("Copied.");
                      } catch {
                        setNote("Select the text and copy manually.");
                      }
                    }}
                  >
                    <Copy size={15} /> Copy {tab.toLowerCase()}
                  </button>
                  <button onClick={() => setTab("Evidence")}>
                    Edit in evidence
                  </button>
                </>
              )}
            </>
          )}
        </section>
      </div>
    </main>
  );
}
