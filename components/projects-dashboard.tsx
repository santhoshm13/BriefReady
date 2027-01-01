"use client";
import { ConfirmDialog, type ConfirmRequest } from "./ui/confirm-dialog";
import { deleteSaved } from "@/lib/workspace/projects";
import { Trash2 } from "lucide-react";

import * as React from "react";
import {
  CloudUpload,
  FolderOpen,
  GitCompare,
  History,
  Plus,
  Search,
  Share2,
  X,
} from "lucide-react";
import {
  cloud,
  listProjects,
  openVersion,
  saveVersion,
  type Draft,
  type ProjectRef,
  type ProjectRow,
} from "@/lib/workspace/projects";
import { createLink } from "@/lib/workspace/sharing";
import type { User } from "@supabase/supabase-js";
import { Invitations } from "./invitations";
import { ComparisonStudio } from "./comparison-studio";
import { Button } from "./ui/button";
import { Pill, StatusBadge } from "./ui/badge";
import { relativeTimeLabel } from "@/lib/ui/signals";
import { cn } from "@/lib/ui/cn";

export function ProjectsDashboard({
  initialPanel,
  user,
  draft,
  disabled,
  onOpen,
  onSave,
}: {
  initialPanel: "projects" | "reviews" | "history";
  user: User;
  draft: Draft;
  disabled: boolean;
  onOpen: (next: Draft) => void;
  onSave: (project?: ProjectRef) => void;
}) {
  const [projects, setProjects] = React.useState<ProjectRow[]>([]);
  const [versions, setVersions] = React.useState<ProjectRow[]>([]);
  const [selectedProject, setSelectedProject] = React.useState<ProjectRow | null>(null);
  const [showReviews, setShowReviews] = React.useState(initialPanel === "reviews");
  const [pickHistory, setPickHistory] = React.useState(initialPanel === "history");
  const [showCompare, setShowCompare] = React.useState(false);
  const [search, setSearch] = React.useState("");
  const [sort, setSort] = React.useState<"recent" | "alpha">("recent");
  const [title, setTitle] = React.useState(
    draft.project?.owner === user.id ? draft.project.title : "",
  );
  const [busy, setBusy] = React.useState(false);
  const [notice, setNotice] = React.useState("");
  const [error, setError] = React.useState("");
  const drawerRef = React.useRef<HTMLDialogElement>(null);
  const [saveCopy, setSaveCopy] = React.useState(false);

  React.useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(""), 1000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const [confirmation, setConfirmation] = React.useState<ConfirmRequest | null>(null);

  function requestDelete(row: ProjectRow, whole: boolean) {
    const label = whole ? "project" : "version";
    const last = !whole && versions.length === 1;
    setConfirmation({
      title: whole ? `Delete “${row.title}”?` : `Delete version ${row.revision} of “${row.title}”?`,
      description: (whole ? "All saved versions and their client reviews will be deleted."
        : "This version and its client reviews will be deleted." + (last ? " This is the last version, so the project will also disappear." : ""))
        + " Related links will stop working. Your browser draft will stay. This cannot be undone.",
      confirmLabel: "Delete " + label,
      onConfirm: () => void run(async () => {
        await deleteSaved(user.id, row.project_id, whole ? undefined : row.revision);
        const remaining = versions.filter(v => v.revision !== row.revision);
        setShowCompare(false);
        if (!whole) {
          setVersions(remaining);
          setSelectedProject(remaining[0] ?? null);
        }
        if (activeRef?.project_id === row.project_id && (whole || activeRef.revision === row.revision)) {
          onSave(whole || !remaining.length ? undefined : { ...remaining[0], owner: user.id });
        }
        setProjects(rows => rows.filter(p => p.project_id !== row.project_id));
        setNotice(whole ? "Project deleted." : "Version deleted.");
        await loadList();
      }),
    });
  }

  const activeRef = draft.project?.owner === user.id ? draft.project : undefined;
  const canSave = Boolean(draft.text.trim() || draft.result);

  const loadList = React.useCallback(async (projectId?: string) => {
    if (!cloud) return;
    setError("");
    try {
      const rows = await listProjects(projectId);
      if (projectId) setVersions(rows);
      else setProjects(rows);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load projects.");
    }
  }, []);

  React.useEffect(() => {
    if (!cloud) return;
    let active = true;
    listProjects()
      .then((rows) => {
        if (active) setProjects(rows);
      })
      .catch((e) => {
        if (active) setError(e instanceof Error ? e.message : "Could not load projects.");
      });
    return () => {
      active = false;
    };
  }, []);

  React.useEffect(() => {
    if (!cloud || !selectedProject) return;
    let active = true;
    listProjects(selectedProject.project_id)
      .then((rows) => {
        if (active) setVersions(rows);
      })
      .catch((e) => {
        if (active) setError(e instanceof Error ? e.message : "Could not load versions.");
      });
    return () => {
      active = false;
    };
  }, [selectedProject]);

  async function run(fn: () => Promise<void>) {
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

  function openSave(copy: boolean) {
    setSaveCopy(copy);
    setTitle(copy ? "" : activeRef?.title ?? "");
    setError("");
    drawerRef.current?.showModal();
  }

  function handleSave() {
    void run(async () => {
      const ref = await saveVersion(draft, title, user.id, saveCopy);
      onSave(ref);
      setNotice(saveCopy ? "Project created" : "Saved");
      drawerRef.current?.close();
      if (saveCopy) {
        setSelectedProject(null);
        setShowReviews(false);
        setPickHistory(false);
        setShowCompare(false);
        setSearch("");
      }
      await loadList();
      if (selectedProject?.project_id === ref.project_id) {
        await loadList(ref.project_id);
      }
    });
  }

  function handleOpen(row: ProjectRow) {
    void run(async () => {
      const latest = selectedProject ? (versions[0] ?? row) : row;
      const next = await openVersion(row, latest, user.id);
      onOpen(next);
    });
  }

  const filtered = projects
    .filter((p) => p.title.toLowerCase().includes(search.trim().toLowerCase()))
    .sort((a, b) =>
      sort === "alpha"
        ? a.title.localeCompare(b.title)
        : Date.parse(b.saved_at) - Date.parse(a.saved_at),
    );

  return (
    <div className="flex flex-col gap-5" data-slot="projects-dashboard">
      <ConfirmDialog request={confirmation} onClose={() => setConfirmation(null)} />
      {/* Top Control Bar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[#D6CCC2] bg-[#FAF5EF] p-4 sm:flex-row sm:items-center sm:justify-between">
        {!selectedProject && !showReviews && <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
          <div className="relative min-w-[min(100%,14rem)] flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#6E6158]"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Search projects"
              placeholder="Search saved projects…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="br-field text-xs"
            />
          </div>
          <select
            aria-label="Sort projects"
            value={sort}
            onChange={(e) => setSort(e.target.value as "recent" | "alpha")}
            className="br-field w-auto text-xs"
          >
            <option value="recent">Recently Updated</option>
            <option value="alpha">Alphabetical</option>
          </select>
        </div>}
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant={showReviews ? "warm" : "secondary"}
            size="sm"
            onClick={() => {
              setShowReviews((v) => !v);
              setPickHistory(false);
              setSelectedProject(null);
              setShowCompare(false);
            }}
          >
            <span>{showReviews ? "Back to Projects" : "Client reviews"}</span>
          </Button>
          {activeRef && (
            <Button variant="secondary" size="sm" disabled={disabled || busy || !canSave} onClick={() => openSave(true)}>
              Save as new project
            </Button>
          )}
          <Button variant="primary" size="sm" disabled={disabled || busy} onClick={() => openSave(false)}>
            <Plus aria-hidden="true" />
            <span>{activeRef ? "Save new version" : "Save project"}</span>
          </Button>
        </div>
      </div>

      {notice && (
        <p role="status" className="pointer-events-none fixed bottom-24 left-1/2 z-50 -translate-x-1/2 rounded-full bg-[#20594d] px-4 py-2 text-sm font-medium text-white md:bottom-6">
          {notice}
        </p>
      )}
      {error && (
        <p role="alert" className="rounded-xl border border-[#9C6644] bg-[#E3D5CA] px-4 py-2.5 text-xs text-[#2C221B]">
          {error}
        </p>
      )}

      {/* Client reviews panel OR Selected Project Revision Timeline OR Project Card Grid */}
      {showReviews ? (
        <div className="br-paper rounded-2xl p-5">
          <Invitations />
        </div>
      ) : selectedProject ? (
        <div className="flex flex-col gap-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setSelectedProject(null);
                  setVersions([]);
                  setShowCompare(false);
                }}
              >
                ← All projects
              </Button>
              <div>
                <h2 className="text-lg font-semibold text-[#2C221B]">{selectedProject.title}</h2>
                <p className="text-xs text-[#56483E]">
                  Saved to your account · {versions.length} revision{versions.length === 1 ? "" : "s"}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                variant={showCompare ? "warm" : "secondary"}
                size="sm"
                disabled={versions.length < 1}
                onClick={() => setShowCompare((v) => !v)}
              >
                <GitCompare aria-hidden="true" />
                <span>{showCompare ? "Hide Comparison" : "Compare versions"}</span>
              </Button>
            </div>
          </div>

          {showCompare && (
            <ComparisonStudio rows={versions} draft={draft} owner={user.id} />
          )}

          {/* Vertical Visual Revision Timeline */}
          <div className="br-paper rounded-2xl p-5">
            <h3 className="mb-4 flex items-center gap-2 text-sm font-semibold text-[#2C221B]">
              <History className="size-4 text-[#7F5539]" aria-hidden="true" />
              Revision Timeline
            </h3>
            <ol className="relative flex flex-col gap-3 border-l-2 border-[#B08968]/45 pl-5">
              {versions.map((row, idx) => {
                const isLatest = idx === 0;
                const isActive =
                  activeRef?.project_id === row.project_id && activeRef?.revision === row.revision;
                return (
                  <li
                    key={row.project_id + ":" + row.revision}
                    className="relative flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#D6CCC2] bg-[#F5EBE0] p-4"
                  >
                    <span
                      className={cn(
                        "absolute top-5 -left-[27px] size-3 rounded-full border-2 border-[#F5EBE0]",
                        isLatest ? "bg-[#7F5539]" : "bg-[#B08968]",
                      )}
                      aria-hidden="true"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="br-mono text-xs font-bold text-[#7F5539]">
                          v{row.revision}
                        </span>
                        <span className="text-sm font-semibold text-[#2C221B]">{row.title}</span>
                        {isActive && <Pill tone="chestnut">Active</Pill>}
                        {isLatest && !isActive && <Pill tone="sandal">Latest</Pill>}
                      </div>
                      <p className="br-mono mt-1 text-[11px] text-[#6E6158]">
                        {relativeTimeLabel(row.saved_at)} · {new Date(row.saved_at).toLocaleString()}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Button
                        variant="secondary"
                        size="xs"
                        disabled={busy}
                        onClick={() => handleOpen(row)}
                      >
                        Open
                      </Button>
                    <Button variant="ghost" size="xs" className="text-[#982f27]" disabled={disabled || busy} onClick={() => requestDelete(row, false)}>
                      <Trash2 aria-hidden="true" /> Delete version
                    </Button>
                      <Button
                        variant="ghost"
                        size="xs"
                        disabled={busy}
                        onClick={() =>
                          void run(async () => {
                            if (await createLink(row, user.id)) setShowReviews(true);
                          })
                        }
                      >
                        <Share2 aria-hidden="true" />
                        <span>Share</span>
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>
        </div>
      ) : pickHistory ? (
        <section className="br-paper rounded-2xl p-5">
          <h2 className="font-semibold">Version history</h2>
          <p className="my-2 text-sm">{filtered.length ? "Select a project to see its saved versions." : search ? "No matching projects." : "No saved projects yet."}</p>
          {filtered.map(project => (
            <button key={project.project_id} type="button" className="br-focus flex w-full items-center justify-between gap-3 border-t border-[#D6CCC2] py-3 text-left text-sm hover:text-[#7F5539]"
              onClick={() => { setPickHistory(false); setVersions([]); setSelectedProject(project); }}>
              <span className="break-all">{project.title}</span>
              <Pill>v{project.revision}</Pill>
            </button>
          ))}
          <Button size="sm" onClick={() => setPickHistory(false)}>All projects</Button>
        </section>
      ) : filtered.length === 0 ? (
        <div className="br-paper br-paper-grid flex flex-col items-center gap-4 rounded-2xl p-10 text-center">
          <span className="flex size-12 items-center justify-center rounded-2xl border border-[#D6CCC2] bg-[#EDE0D4] text-[#7F5539]">
            <FolderOpen className="size-5" aria-hidden="true" />
          </span>
          <div>
            <h3 className="text-base font-semibold text-[#2C221B]">
              {search ? "No matching projects found" : "No saved projects yet"}
            </h3>
            <p className="mt-1 max-w-md text-xs leading-relaxed text-[#56483E]">
              {search
                ? "Try a different project name or clear your search filter."
                : "Analyze a client message in the Workspace, then save it as your first project to unlock revision timelines and version comparison."}
            </p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((p) => {
            const isActive = activeRef?.project_id === p.project_id && !!draft.result;
            const resolved = isActive ? draft.result!.readiness.resolved : null;
            const blockers = isActive ? draft.result!.readiness.blockers.length : null;
            return (
              <article
                key={p.project_id}
                className={cn(
                  "br-paper flex flex-col justify-between gap-4 rounded-2xl p-5 transition-[border-color] duration-150 hover:border-[#B08968]",
                  isActive && "border-[#7F5539] bg-[#EDE0D4]",
                )}
              >
                <div className="flex flex-col gap-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-base font-semibold leading-snug text-[#2C221B]">
                      {p.title}
                    </h3>
                    <Pill tone={isActive ? "chestnut" : "sandal"}>
                      <span className="br-mono">v{p.revision}</span>
                    </Pill>
                  </div>
                  <p className="br-mono text-[11px] text-[#6E6158]">
                    Updated {relativeTimeLabel(p.saved_at)}
                  </p>
                  {isActive && resolved !== null && (
                    <div className="flex flex-col gap-1.5 rounded-xl border border-[#D6CCC2] bg-[#FAF5EF] p-3">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-medium text-[#56483E]">Readiness Gate</span>
                        <span className="br-mono font-semibold text-[#7F5539]">{resolved} / 7</span>
                      </div>
                      <div className="flex gap-1" aria-hidden="true">
                        {Array.from({ length: 7 }).map((_, i) => (
                          <span
                            key={i}
                            className={cn(
                              "h-1.5 flex-1 rounded-full",
                              i < resolved ? "bg-[#7F5539]" : "bg-[#D6CCC2]",
                            )}
                          />
                        ))}
                      </div>
                      <div className="flex items-center justify-between pt-0.5">
                        <StatusBadge
                          status={draft.result!.readiness.readyToQuote ? "confirmed" : "unclear"}
                          label={draft.result!.readiness.readyToQuote ? "Quote-Ready" : "Clarification Pending"}
                        />
                        {blockers !== null && blockers > 0 && (
                          <span className="br-mono text-[10px] font-semibold text-[#9C6644]">
                            {blockers} blocker{blockers === 1 ? "" : "s"}
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-1.5 border-t border-[#D6CCC2] pt-3">
                  <Button
                    variant="primary"
                    size="xs"
                    disabled={busy}
                    onClick={() => handleOpen(p)}
                  >
                    Open
                  </Button>
                  <Button
                    variant="secondary"
                    size="xs"
                    disabled={busy}
                    onClick={() => {
                      setVersions([]);
                      setShowCompare(false);
                      setSelectedProject(p);
                    }}
                  >
                    <History aria-hidden="true" />
                    <span>History</span>
                  </Button>
                  <Button
                    variant="ghost"
                    size="xs"
                    disabled={busy}
                    onClick={() =>
                      void run(async () => {
                        if (await createLink(p, user.id)) setShowReviews(true);
                      })
                    }
                  >
                    Share
                  </Button>
                  <Button variant="ghost" size="xs" className="text-[#982f27]" disabled={disabled || busy} onClick={() => requestDelete(p, true)}>
                    <Trash2 aria-hidden="true" /> Delete project
                  </Button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Save Project / New Version Slide-Over Drawer */}
      <dialog ref={drawerRef} className="br-drawer" aria-labelledby="br-save-proj-title">
        <div className="flex h-full flex-col gap-5 p-6">
          <div className="flex items-start justify-between gap-3 border-b border-[#D6CCC2] pb-4">
            <div>
              <h2 id="br-save-proj-title" className="text-base font-semibold text-[#2C221B]">
                {saveCopy ? "Create a new project" : activeRef ? "Save new version" : "Save project"}
              </h2>
              <p className="mt-0.5 text-xs text-[#56483E]">
                {saveCopy ? "Start a separate project with this draft. The original project and its versions will stay unchanged." : "Each save keeps a separate version you can revisit."}
              </p>
            </div>
            <button
              type="button"
              aria-label="Close"
              onClick={() => drawerRef.current?.close()}
              className="br-focus rounded-lg p-1.5 text-[#6E6158] hover:bg-[#EDE0D4]"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>
          {!canSave ? (
            <p className="rounded-xl border border-dashed border-[#B08968] bg-[#EDEDE9] p-4 text-xs text-[#56483E]">
              Enter or analyze a client message in the Workspace before saving a revision.
            </p>
          ) : (
            <div className="flex flex-col gap-4">
              <label className="flex flex-col gap-1.5 text-xs font-semibold text-[#2C221B]">
                {saveCopy ? "New project name" : "Project name"}
                <input
                  value={title}
                  maxLength={90}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Project name"
                  className="br-field"
                />
              </label>
              <p className="text-[11px] leading-relaxed text-[#56483E]">
                Later local edits remain saved in this browser until you explicitly save a new revision.
              </p>
              {error && <p role="alert" className="text-sm text-[#982f27]">{error}</p>}
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="primary"
                  size="md"
                  disabled={busy || !title.trim()}
                  onClick={handleSave}
                >
                  <CloudUpload aria-hidden="true" />
                  <span>{saveCopy ? "Create project" : activeRef ? "Save version" : "Save project"}</span>
                </Button>
              </div>
            </div>
          )}
        </div>
      </dialog>
    </div>
  );
}
