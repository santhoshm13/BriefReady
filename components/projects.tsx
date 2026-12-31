"use client";

import { Invitations } from "./invitations";
import { createLink } from "@/lib/workspace/sharing";
import { Compare } from "./compare";
import { useEffect, useRef, useState } from "react";
import { CloudUpload, FolderOpen, History, LogIn, X } from "lucide-react";
import {
  cloud as client,
  listProjects,
  openVersion,
  saveVersion,
  type Draft,
  type ProjectRef,
  type ProjectRow,
} from "@/lib/workspace/projects";
import type { User } from "@supabase/supabase-js";
import { Button } from "./ui/button";


export function Projects({
  draft,
  disabled,
  onOpen,
  onSave,
}: {
  draft: Draft;
  disabled: boolean;
  onOpen: (draft: Draft) => void;
  onSave: (project?: ProjectRef) => void;
}) {
  const cloud = client;
  const dialog = useRef<HTMLDialogElement>(null);
  const [user, setUser] = useState<User | null>(null);
  const [reviews, setReviews] = useState(false);
  const [shown, setShown] = useState(false);
  const [title, setTitle] = useState("");
  const [list, setList] = useState<ProjectRow[]>([]);
  const [selected, setSelected] = useState<ProjectRow>();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [signup, setSignup] = useState(false);
  const active = user && draft.project?.owner === user.id ? draft.project : undefined;
  const canSave = Boolean(draft.text.trim() || draft.result);

  useEffect(() => {
    const subscription = client?.auth.onAuthStateChange((event, session) => {
      setUser(session?.user ?? null);
      if (event === "SIGNED_IN" || event === "SIGNED_OUT") {
        setNotice("");
        setError("");
        if (!session) { setList([]); setSelected(undefined); }
      }
    });
    return () => subscription?.data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!shown || !user) return;
    let ignore = false;
    listProjects(selected?.project_id)
      .then((rows) => {
        if (!ignore) setList(rows);
      })
      .catch((e) => {
        if (!ignore) setError(e.message);
      });
    return () => {
      ignore = true;
    };
  }, [user, shown, selected]);

  function show() {
    setReviews(false);
    setSelected(undefined);
    setList([]);
    setError("");
    setNotice("");
    setSignup(false);
    setTitle(active?.title ?? "");
    setShown(true);
    dialog.current?.showModal();
  }

  async function perform(fn: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Operation failed. Retry shortly.");
    } finally {
      setBusy(false);
    }
  }

  function save(copy: boolean) {
    if (!user) return;
    void perform(async () => {
      const ref = await saveVersion(draft, title, user.id, copy);
      onSave(ref);
      setNotice(`Saved ${ref.title} · Version ${ref.revision}`);
      setSelected(undefined);
      setList(await listProjects());
    });
  }

  function open(row: ProjectRow) {
    if (!user) return;
    if (
      canSave &&
      !confirm(
        `Replace the local workspace with ${row.title} version ${row.revision}? Save any local changes first. Cloud versions will be retained.`,
      )
    ) {
      return;
    }
    void perform(async () => {
      const next = await openVersion(row, selected ? (list[0] ?? selected) : row, user.id);
      onOpen(next);
      dialog.current?.close();
    });
  }

  return (
    <>
      <Button
        variant="secondary"
        size="sm"
        disabled={disabled}
        onClick={() => show()}
        className="max-sm:px-2"
      >
        {user ? <FolderOpen aria-hidden="true" /> : <LogIn aria-hidden="true" />}
        <span>{user ? "Projects" : "Sign in"}</span>
      </Button>
      <dialog
        ref={dialog}
        aria-labelledby="project-title"
        className="w-[min(94vw,600px)]"
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
        onClose={() => { setShown(false); }}
      >
        <div className="flex flex-col gap-4 p-6">
          <div className="flex items-start justify-between gap-3">
            <div className="flex flex-col gap-1">
              <h2 id="project-title" className="text-base font-semibold text-[#faf9f5]">
                {shown && !user
                  ? signup
                    ? "Create account"
                    : "Sign in"
                  : selected
                    ? "Version History"
                    : "Saved projects"}
              </h2>
            </div>
            <button
              type="button"
              disabled={busy}
              aria-label="Close projects"
              onClick={() => dialog.current?.close()}
              className="br-focus rounded-lg p-1.5 text-[#98968e] hover:bg-white/[0.06] hover:text-white"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>

          {!shown ? null : !cloud ? (
            <p className="rounded-xl border border-white/[0.08] bg-[#121212] p-4 text-xs text-[#bbb9b1]">
              Cloud persistence is not configured in this environment. Your active draft remains stored locally in this browser.
            </p>
          ) : !user ? (
            <form
              className="flex flex-col gap-3"
              onSubmit={(e) => {
                e.preventDefault();
                const fields = new FormData(e.currentTarget);
                const credentials = {
                  email: String(fields.get("email")).trim(),
                  password: String(fields.get("password")),
                };
                void perform(async () => {
                  const response = signup
                    ? await cloud.auth.signUp({
                        ...credentials,
                        options: {
                          data: {
                            display_name: String(fields.get("name")).trim(),
                            specialty: String(fields.get("specialty")).trim(),
                          },
                        },
                      })
                    : await cloud.auth.signInWithPassword(credentials);
                  if (response.error) {
                    if (response.error.code === "invalid_credentials") {
                      throw Error("Check your email and password and try again.");
                    }
                    if (response.error.code === "user_already_exists") {
                      setSignup(false);
                      throw Error("An account with this email already exists. Sign in with your password.");
                    }
                    throw response.error;
                  }
                  if (!response.data.session) throw Error("Sign-in failed. Please try again.");
                });
              }}
            >
              <p className="text-xs leading-relaxed text-[#bbb9b1]">
                {signup ? "Use your email to sign in. Choose a password of at least 8 characters and keep it safe. Email resets are unavailable." : "Save projects, access previous versions and share briefs with clients."}
              </p>
              {signup && (
                <>
                  <label className="flex flex-col gap-1 text-xs font-medium text-[#d9d7cf]">
                    Display name
                    <input name="name" required maxLength={60} autoComplete="name" className="br-field-input" />
                  </label>
                  <label className="flex flex-col gap-1 text-xs font-medium text-[#d9d7cf]">
                    Specialty (optional)
                    <input
                      name="specialty"
                      maxLength={90}
                      placeholder="Web engineering, product design…"
                      className="br-field-input"
                    />
                  </label>
                </>
              )}
              <label className="flex flex-col gap-1 text-xs font-medium text-[#d9d7cf]">
                Email address
                <input
                  type="email"
                  name="email"
                  autoComplete="email"
                  spellCheck={false}
                  required
                  className="br-field-input"
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium text-[#d9d7cf]">
                Password
                <input
                  type="password"
                  name="password"
                  autoComplete={signup ? "new-password" : "current-password"}
                  minLength={signup ? 8 : 1}
                  required
                  className="br-field-input"
                />
              </label>
              <div className="flex flex-wrap items-center gap-2 pt-2">
                <Button variant="primary" size="sm" type="submit" disabled={busy}>
                  {signup ? "Create account" : "Sign in"}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={busy}
                  onClick={() => {
                    setSignup(!signup);
                    setNotice("");
                    setError("");
                  }}
                >
                  {signup ? "Sign in instead" : "Create account"}
                </Button>
              </div>
            </form>
          ) : (
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-[#121212] px-3.5 py-2.5 text-xs">
                <span className="truncate text-[#d9d7cf]">{user.email}</span>
                <div className="flex items-center gap-2">
                  <Button
                    variant="ghost"
                    size="xs"
                    onClick={() => {
                      setReviews(!reviews);
                      setSelected(undefined);
                      setError("");
                    }}
                  >
                    {reviews ? "View Projects" : "Client Reviews"}
                  </Button>
                </div>
              </div>

              {reviews ? (
                <Invitations />
              ) : (
                <>
                  {selected ? (
                    <div className="flex flex-col gap-3">
                      <Button
                        variant="ghost"
                        size="xs"
                        className="self-start"
                        onClick={() => {
                          setList([]);
                          setSelected(undefined);
                        }}
                      >
                        ← All Projects
                      </Button>
                      <h3 className="text-sm font-semibold text-white">{selected.title}</h3>
                      <Compare rows={list} owner={user.id} draft={draft} />
                      <p className="text-[11px] text-[#98968e]">
                        Opening a prior revision loads it into your local workspace without overwriting cloud history.
                      </p>
                    </div>
                  ) : (
                    <>
                      {canSave && (
                        <div className="flex flex-col gap-3 rounded-xl border border-accent/25 bg-accent/[0.08] p-4">
                          <label className="flex flex-col gap-1 text-xs font-medium text-[#eae7e0]">
                            Project Title
                            <input
                              maxLength={90}
                              value={title}
                              placeholder="e.g. Bakery Ordering Website"
                              onChange={(e) => setTitle(e.target.value)}
                              className="br-field-input"
                            />
                          </label>
                          <p className="text-[11px] text-[#d9d7cf]">
                            Each save keeps a new version of your request and review.
                          </p>
                          <div className="flex flex-wrap gap-2">
                            <Button
                              variant="primary"
                              size="sm"
                              disabled={busy || !title.trim()}
                              onClick={() => save(false)}
                            >
                              <CloudUpload aria-hidden="true" />
                              <span>{active ? "Save New Version" : "Save Project"}</span>
                            </Button>
                            {active && (
                              <Button
                                variant="secondary"
                                size="sm"
                                disabled={busy || !title.trim()}
                                onClick={() => save(true)}
                              >
                                Save as New Project
                              </Button>
                            )}
                          </div>
                        </div>
                      )}
                      <h3 className="text-xs font-semibold text-[#bbb9b1]">Your projects</h3>
                    </>
                  )}

                  {!list.length && !error && (
                    <p className="text-xs text-[#98968e]">
                      {selected ? "Loading revision history…" : "No saved projects yet."}
                    </p>
                  )}

                  <div className="flex flex-col gap-2">
                    {list.map((row) => (
                      <div
                        key={row.project_id + ":" + row.revision}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-[#121212] px-3.5 py-3 text-xs"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-semibold text-[#faf9f5]">{row.title}</p>
                          <p className="br-mono mt-0.5 text-[11px] text-[#98968e]">
                            v{row.revision} · {new Date(row.saved_at).toLocaleString()}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {!selected && (
                            <Button
                              variant="ghost"
                              size="xs"
                              disabled={busy}
                              onClick={() => {
                                setList([]);
                                setSelected(row);
                              }}
                            >
                              <History aria-hidden="true" />
                              <span>History</span>
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="xs"
                            disabled={busy}
                            onClick={() =>
                              void perform(async () => {
                                if (await createLink(row, user.id)) setReviews(true);
                              })
                            }
                          >
                            Share
                          </Button>
                          <Button
                            variant="secondary"
                            size="xs"
                            disabled={busy}
                            onClick={() => open(row)}
                          >
                            Open
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}

          {(busy || notice) && (
            <p role="status" className="text-xs text-accent">
              {busy ? "Processing request…" : notice}
            </p>
          )}
          {error && (
            <p className="rounded-xl border border-rose-400/35 bg-rose-500/12 px-3 py-2 text-xs text-[#fda4af]" role="alert">
              {error}
            </p>
          )}
        </div>
      </dialog>
    </>
  );
}
