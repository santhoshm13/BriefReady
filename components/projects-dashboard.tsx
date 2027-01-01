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

export type ProjectPanel = {
  page: "projects" | "history" | "reviews";
  projectId?: string;
  compare?: boolean;
  save?: "project" | "version";
};

export function ProjectsDashboard({
  panel,
  onPanel,
  user,
  draft,
  disabled,
  onOpen,
  onSave,
}: {
  panel: ProjectPanel;
  onPanel: (panel: ProjectPanel, replace?: boolean) => void;
  user: User;
  draft: Draft;
  disabled: boolean;
  onOpen: (next: Draft) => void;
  onSave: (project?: ProjectRef) => void;
}) {
  const [projects, setProjects] = React.useState<ProjectRow[]>([]);
  const [versions, setVersions] = React.useState<ProjectRow[]>([]);
  const selectedProject = projects.find(p => p.project_id === panel.projectId);
  const showReviews = panel.page === "reviews";
  const pickHistory = panel.page === "history";
  const showCompare = panel.compare;
  const [search, setSearch] = React.useState("");
  const [sort, setSort] = React.useState<"recent" | "alpha">("recent");
  const [title, setTitle] = React.useState("");
  const [destination, setDestination] = React.useState("");
  const target = projects.find(project => project.project_id === destination);
  const [busy, setBusy] = React.useState(false);
  const [notice, setNotice] = React.useState("");
  const [error, setError] = React.useState("");
  const drawerRef = React.useRef<HTMLDialogElement>(null);
  const creating = panel.save === "project";

  React.useEffect(() => {
    const drawer = drawerRef.current;
    if (panel.save) drawer?.showModal();
    else drawer?.close();
  }, [panel.save]);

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
        if (!mounted.current) return;
        const remaining = versions.filter(v => v.revision !== row.revision);
        if (!whole) {
          setVersions(remaining);
          if (!remaining.length) onPanel({page: "projects"}, true);
          else if (showCompare) onPanel({...panel, compare: false}, true);
        }
        if (activeRef?.project_id === row.project_id && (whole || activeRef.revision === row.revision)) {
          onSave(undefined);
        }
        if (whole || !remaining.length) setProjects(rows => rows.filter(p => p.project_id !== row.project_id));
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

  function openSave(save: "project" | "version") {
    setTitle("");
    setDestination(selectedProject?.project_id ?? "");
    setError("");
    onPanel({...panel, save});
    if (save === "version") void loadList();
  }

  const mounted = React.useRef(false);
  React.useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  function handleSave() {
    if (disabled || busy || !panel.save || !canSave || (creating ? !title.trim() : !target)) return;
    void run(async () => {
      const destination = creating ? {title} : target;
      if (!destination) return;
      const ref = await saveVersion(draft, destination, user.id);
      if (!mounted.current) return;
      onSave(ref);
      setNotice(creating ? "Project created" : "Saved");
      setSearch("");
      if (drawerRef.current?.open) window.history.back();
      await loadList();
    });
  }

  function handleOpen(row: ProjectRow) {
    if (disabled || busy) return;
    const open = () => void run(async () => {
      const next = await openVersion(row, user.id);
      if (mounted.current) onOpen(next);
    });
    if (!canSave) return open();
    setConfirmation({
      title: "Open “" + row.title + "” v" + row.revision + "?",
      description: "This replaces your browser draft. Save any changes you want to keep before opening this version.",
      confirmLabel: "Open version",
      onConfirm: open,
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
      <div className="flex flex-col gap-3 rounded-2xl border border-[#e4d8d0] bg-[#ffffff] p-4 sm:flex-row sm:items-center sm:justify-between">
        {!selectedProject && !showReviews && <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
          <div className="relative min-w-[min(100%,14rem)] flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#695951]"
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
            onClick={() => onPanel({page: showReviews ? "projects" : "reviews"})}
          >
            <span>{showReviews ? "Back to Projects" : "Client reviews"}</span>
          </Button>
          {!showReviews && !pickHistory && (
            <>
              <Button variant="secondary" size="sm" disabled={disabled || busy} onClick={() => openSave("version")}>
                <CloudUpload aria-hidden="true" /> Save version
              </Button>
              {!panel.projectId && (
                <Button variant="primary" size="sm" disabled={disabled || busy} onClick={() => openSave("project")}>
                  <Plus aria-hidden="true" /> Save project
                </Button>
              )}
            </>
          )}
        </div>
      </div>

      {notice && (
        <p role="status" className="pointer-events-none fixed bottom-24 left-1/2 z-50 -translate-x-1/2 rounded-full bg-[#20594d] px-4 py-2 text-sm font-medium text-white md:bottom-6">
          {notice}
        </p>
      )}
      {error && (
        <p role="alert" className="rounded-xl border border-[#8d4a24] bg-[#f3e9e2] px-4 py-2.5 text-xs text-[#291913]">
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
                onClick={() => onPanel({page: "projects"})}
              >
                ← All projects
              </Button>
              <div>
                <h2 className="text-lg font-semibold text-[#291913]">{selectedProject.title}</h2>
                <p className="text-xs text-[#503e36]">
                  Saved to your account · {versions.length} revision{versions.length === 1 ? "" : "s"}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                variant={showCompare ? "warm" : "secondary"}
                size="sm"
                disabled={versions.length < 1}
                onClick={() => onPanel({...panel, compare: !showCompare})}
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
            <h3 className="mb-4 flex items-center gap-2 text-sm font-semibold text-[#291913]">
              <History className="size-4 text-[#63371f]" aria-hidden="true" />
              Revision Timeline
            </h3>
            <ol className="relative flex flex-col gap-3 border-l-2 border-[#c29b80]/45 pl-5">
              {versions.map((row, idx) => {
                const isLatest = idx === 0;
                const isActive =
                  activeRef?.project_id === row.project_id && activeRef?.revision === row.revision;
                return (
                  <li
                    key={row.project_id + ":" + row.revision}
                    className="relative flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e4d8d0] bg-[#fcfaf8] p-4"
                  >
                    <span
                      className={cn(
                        "absolute top-5 -left-[27px] size-3 rounded-full border-2 border-[#fcfaf8]",
                        isLatest ? "bg-[#63371f]" : "bg-[#c29b80]",
                      )}
                      aria-hidden="true"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="br-mono text-xs font-bold text-[#63371f]">
                          v{row.revision}
                        </span>
                        <span className="text-sm font-semibold text-[#291913]">{row.title}</span>
                        {isActive && <Pill tone="chestnut">Active</Pill>}
                        {isLatest && !isActive && <Pill tone="sandal">Latest</Pill>}
                      </div>
                      <p className="br-mono mt-1 text-[11px] text-[#695951]">
                        {relativeTimeLabel(row.saved_at)} · {new Date(row.saved_at).toLocaleString()}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Button
                        variant="secondary"
                        size="xs"
                        disabled={disabled || busy}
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
                            if (await createLink(row, user.id)) onPanel({page: "reviews"});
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
            <button key={project.project_id} type="button" className="br-focus flex w-full items-center justify-between gap-3 border-t border-[#e4d8d0] py-3 text-left text-sm hover:text-[#63371f]"
              onClick={() => { setVersions([]); onPanel({page:"projects", projectId: project.project_id}); }}>
              <span className="break-all">{project.title}</span>
              <Pill>v{project.revision}</Pill>
            </button>
          ))}
          <Button size="sm" onClick={() => onPanel({page:"projects"})}>All projects</Button>
        </section>
      ) : filtered.length === 0 ? (
        <div className="br-paper br-paper-grid flex flex-col items-center gap-4 rounded-2xl p-10 text-center">
          <span className="flex size-12 items-center justify-center rounded-2xl border border-[#e4d8d0] bg-[#f8efe7] text-[#63371f]">
            <FolderOpen className="size-5" aria-hidden="true" />
          </span>
          <div>
            <h3 className="text-base font-semibold text-[#291913]">
              {search ? "No matching projects found" : "No saved projects yet"}
            </h3>
            <p className="mt-1 max-w-md text-xs leading-relaxed text-[#503e36]">
              {search
                ? "Try a different project name or clear your search filter."
                : "Analyze a client message in the Workspace, then save it as your first project to unlock revision timelines and version comparison."}
            </p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((p) => {
            const isActive = activeRef?.project_id === p.project_id && activeRef.revision === p.revision && !!draft.result;
            const resolved = isActive ? draft.result!.readiness.resolved : null;
            const blockers = isActive ? draft.result!.readiness.blockers.length : null;
            return (
              <article
                key={p.project_id}
                className={cn(
                  "br-paper flex flex-col justify-between gap-4 rounded-2xl p-5 transition-[border-color] duration-150 hover:border-[#c29b80]",
                  isActive && "border-[#63371f] bg-[#f8efe7]",
                )}
              >
                <div className="flex flex-col gap-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-base font-semibold leading-snug text-[#291913]">
                      {p.title}
                    </h3>
                    <Pill tone={isActive ? "chestnut" : "sandal"}>
                      <span className="br-mono">v{p.revision}</span>
                    </Pill>
                  </div>
                  <p className="br-mono text-[11px] text-[#695951]">
                    Updated {relativeTimeLabel(p.saved_at)}
                  </p>
                  {isActive && resolved !== null && (
                    <div className="flex flex-col gap-1.5 rounded-xl border border-[#e4d8d0] bg-[#ffffff] p-3">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-medium text-[#503e36]">Readiness Gate</span>
                        <span className="br-mono font-semibold text-[#63371f]">{resolved} / 7</span>
                      </div>
                      <div className="flex gap-1" aria-hidden="true">
                        {Array.from({ length: 7 }).map((_, i) => (
                          <span
                            key={i}
                            className={cn(
                              "h-1.5 flex-1 rounded-full",
                              i < resolved ? "bg-[#63371f]" : "bg-[#e4d8d0]",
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
                          <span className="br-mono text-[11px] font-semibold text-[#8d4a24]">
                            {blockers} blocker{blockers === 1 ? "" : "s"}
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-1.5 border-t border-[#e4d8d0] pt-3">
                  <Button
                    variant="primary"
                    size="xs"
                    disabled={disabled || busy}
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
                      onPanel({page: "projects", projectId: p.project_id});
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
                        if (await createLink(p, user.id)) onPanel({page: "reviews"});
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
      <dialog ref={drawerRef} data-save-panel className="br-drawer" aria-labelledby="br-save-proj-title"
        onCancel={event => { event.preventDefault(); if (!busy) window.history.back(); }}>
        <form className="flex h-full flex-col gap-5 overflow-y-auto p-6"
          onSubmit={event => { event.preventDefault(); handleSave(); }}>
          <div className="flex items-center justify-between gap-3 border-b border-[#e4d8d0] pb-4">
            <h2 id="br-save-proj-title" className="font-semibold">
              {creating ? "Create a new project" : "Choose a project"}
            </h2>
            <Button variant="ghost" size="icon" aria-label="Close" disabled={busy} onClick={() => window.history.back()}>
              <X aria-hidden="true" />
            </Button>
          </div>
          {creating ? (
            <label className="grid gap-2 text-sm font-medium">
              Project name
              <input value={title} maxLength={90} required onChange={e => setTitle(e.target.value)}
                placeholder="New project name" className="br-field" />
              <span className="text-xs font-normal">Your current draft will become version 1 of a separate project.</span>
            </label>
          ) : (
            <fieldset className="grid min-w-0 gap-2">
              <legend className="mb-3 text-sm">Save your current draft as the next version of an existing project.</legend>
              {!projects.length && !error && <p className="text-sm">No projects yet. Use Save project to create your first one.</p>}
              {projects.map(project => (
                <label key={project.project_id} className="flex cursor-pointer items-center gap-3 rounded-xl border border-[#e8dcd3] bg-white p-3 has-checked:border-[#20594d] has-checked:bg-[#e2f0eb]">
                  <input type="radio" name="project" required className="shrink-0 accent-[#20594d]" value={project.project_id}
                    checked={destination === project.project_id} onChange={() => setDestination(project.project_id)} />
                  <span className="grid min-w-0 gap-1">
                    <strong className="break-words text-sm">{project.title}</strong>
                    <span className="text-xs">v{project.revision} · {new Date(project.saved_at).toLocaleString()}</span>
                  </span>
                </label>
              ))}
            </fieldset>
          )}
          {!canSave && <p className="text-sm">Add a client message in Workspace before saving.</p>}
          {error && <p role="alert" className="text-sm text-[#982f27]">{error}</p>}
          <Button variant="primary" type="submit" disabled={busy || !canSave || (creating ? !title.trim() : !target)}>
            {creating ? "Create project" : target ? "Save as version " + (target.revision + 1) : "Save version"}
          </Button>
        </form>
      </dialog>
    </div>
  );
}
