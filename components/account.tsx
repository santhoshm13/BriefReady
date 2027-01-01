"use client";

import { useRef, useState } from "react";
import {
  FilePlus, FolderOpen, History, ClipboardCheck, CircleHelp, House, LogIn,
  LogOut,
  Menu,
  UserRound,
  X,
} from "lucide-react";
import { cloud } from "@/lib/workspace/projects";
import type { User } from "@supabase/supabase-js";
import { Button } from "./ui/button";
import { Pill } from "./ui/badge";

export function AccountSidebar({
  busy,
  user,
  hasSession = false,
  activePage,
  onHome,
  onNew,
  onProjects,
  onHistory,
  onReviews,
  onGuide,
  onSignIn,
  onExit,
}: {
  busy: boolean;
  user: User | null;
  hasSession?: boolean;
  activePage?: "projects" | "history" | "reviews" | "workspace";
  onHome: () => void;
  onNew: () => void;
  onProjects: () => void;
  onHistory: () => void;
  onReviews: () => void;
  onGuide: () => void;
  onSignIn: () => void;
  onExit: () => void;
}) {
  const [status, setStatus] = useState("");
  const [waiting, setWaiting] = useState(false);
  const name = user
    ? String(user.user_metadata?.display_name || user.email?.split("@")[0] || "Account")
    : "Guest workspace";
  const links: Array<{
    key: "home" | "new" | "projects" | "history" | "reviews" | "guide";
    label: string;
    icon: typeof House;
    action: () => void;
  }> = [
    { key: "home", label: "Home", icon: House, action: onHome },
    { key: "new", label: "New brief", icon: FilePlus, action: onNew },
    ...(user
      ? [
          { key: "projects" as const, label: "My projects", icon: FolderOpen, action: onProjects },
          { key: "history" as const, label: "Version history", icon: History, action: onHistory },
          { key: "reviews" as const, label: "Client reviews", icon: ClipboardCheck, action: onReviews },
        ]
      : []),
    { key: "guide", label: "How it works", icon: CircleHelp, action: onGuide },
  ];

  return (
    <aside
      aria-label="Account navigation"
      data-slot="account-sidebar"
      className="sticky top-16 hidden h-[calc(100dvh-4rem)] w-[232px] shrink-0 flex-col gap-4 overflow-y-auto border-r border-[#e4d8d0] bg-[#ffffff] p-4 lg:flex"
    >
      <div className="flex min-w-0 items-center gap-2.5 border-b border-[#e4d8d0] pb-3.5">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-[#63371f] bg-[#f8efe7] text-[#63371f]">
          <UserRound className="size-4" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-[#291913]">{name}</p>
          {user && <p className="truncate text-[11px] text-[#695951]">{user.email}</p>}
        </div>
      </div>

      <nav aria-label={user ? "Signed-in links" : "Workspace links"} className="flex flex-col gap-1">
        {links.map(({ key, label, icon: Icon, action }) => {
          const isCurrent =
            (key === "projects" && activePage === "projects") ||
            (key === "history" && activePage === "history") ||
            (key === "reviews" && activePage === "reviews");
          return (
            <button
              key={key}
              type="button"
              disabled={busy || waiting}
              onClick={action}
              className={`br-focus flex min-h-10 items-center gap-2.5 rounded-xl px-3 text-left text-sm font-medium transition-colors disabled:opacity-50 ${
                isCurrent
                  ? "bg-[#f8efe7] text-[#291913]"
                  : "text-[#503e36] hover:bg-[#f8efe7] hover:text-[#291913]"
              }`}
            >
              <Icon className="size-4 shrink-0 text-[#63371f]" aria-hidden="true" />
              <span className="truncate">{label}</span>
            </button>
          );
        })}
      </nav>

      <div className="mt-auto flex flex-col gap-2 border-t border-[#e4d8d0] pt-3">
        {user ? (
          <button
            type="button"
            disabled={busy || waiting}
            onClick={async () => {
              if (!cloud) return;
              setWaiting(true);
              try {
                const { error } = await cloud.auth.signOut({ scope: "local" });
                if (error) setStatus(error.message);
                else onExit();
              } catch {
                setStatus("Sign out failed. Retry.");
              } finally {
                setWaiting(false);
              }
            }}
            className="br-focus flex min-h-10 items-center gap-2.5 rounded-xl border border-[#8d4a24]/40 px-3 text-left text-sm font-medium text-[#63371f] transition-colors hover:bg-[#f3e9e2] disabled:opacity-50"
          >
            <LogOut className="size-4 shrink-0" aria-hidden="true" />
            <span>Sign out</span>
          </button>
        ) : (
          <Button
            variant="primary"
            size="sm"
            disabled={busy}
            onClick={onSignIn}
            className="w-full"
          >
            <LogIn className="size-4 shrink-0" aria-hidden="true" />
            <span>{hasSession ? "Return to account" : "Sign in"}</span>
          </Button>
        )}
        {status && (
          <p role="status" className="text-xs text-[#63371f]">
            {status}
          </p>
        )}
      </div>
    </aside>
  );
}

export function Account({
  busy,
  user, onHome, onNew, onProjects, onHistory, onReviews, onGuide, onSignIn, hasSession,
  onExit,
}: {
  busy: boolean;
  user: User | null;
  hasSession: boolean;
  onHome: () => void;
  onNew: () => void;
  onProjects: () => void;
  onHistory: () => void;
  onReviews: () => void;
  onGuide: () => void;
  onSignIn: () => void;
  onExit: () => void;
}) {
  const panel = useRef<HTMLDialogElement>(null);
  const [status, setStatus] = useState("");
  const [waiting, setWaiting] = useState(false);

  const links = [
    { label: "Home", icon: House, action: onHome },
    { label: "New brief", icon: FilePlus, action: onNew },
    ...(user ? [
      { label: "My projects", icon: FolderOpen, action: onProjects },
      { label: "Version history", icon: History, action: onHistory },
      { label: "Client reviews", icon: ClipboardCheck, action: onReviews },
    ] : [{ label: hasSession ? "Return to account" : "Sign in", icon: LogIn, action: onSignIn }]),
    { label: "How it works", icon: CircleHelp, action: onGuide },
  ];

  function go(action: () => void) {
    panel.current?.close();
    action();
  }

  const name = String(user?.user_metadata?.display_name || user?.email?.split("@")[0] || "Guest");

  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        aria-label="Freelancer menu"
        disabled={busy}
        className="lg:hidden"
        onClick={() => {
          setStatus("");
          panel.current?.showModal();
        }}
      >
        <Menu aria-hidden="true" />
      </Button>
      <dialog className="br-drawer-left" ref={panel} aria-label="Freelancer account">
        <div className="flex h-full flex-col gap-5 overflow-y-auto p-5">
          <div className="flex items-start justify-between gap-3 border-b border-[#e4d8d0] pb-4">
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-[#63371f] bg-[#f8efe7] text-[#63371f]">
                <UserRound className="size-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 className="text-sm font-semibold text-[#291913]">
                  {user ? name : "Guest workspace"}
                </h2>
                {user && (
                  <p className="truncate text-xs text-[#695951]">
                    {user.email}
                  </p>
                )}
              </div>
            </div>
            <button
              type="button"
              aria-label="Close menu"
              onClick={() => panel.current?.close()}
              className="br-focus rounded-lg p-1.5 text-[#695951] hover:bg-[#f8efe7]"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>

          {user && (
            <div className="flex flex-col gap-2">
              <Pill tone="chestnut" className="self-start">
                Signed in
              </Pill>
              <details className="rounded-xl border border-[#e4d8d0] bg-[#ffffff] p-3 text-xs">
                <summary className="cursor-pointer font-semibold text-[#63371f]">
                  Edit profile
                </summary>
                <form
                  key={user.id}
                  className="mt-3 flex flex-col gap-2.5"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!cloud) return;
                    const fields = new FormData(e.currentTarget);
                    const display_name = String(fields.get("name")).trim();
                    if (!display_name) return setStatus("Enter your name.");
                    setWaiting(true);
                    try {
                      const { error } = await cloud.auth.updateUser({
                        data: { display_name, specialty: String(fields.get("specialty")).trim() },
                      });
                      setStatus(error?.message || "Profile updated.");
                    } catch {
                      setStatus("Profile update failed. Retry.");
                    } finally {
                      setWaiting(false);
                    }
                  }}
                >
                  <label className="flex flex-col gap-1 text-[#503e36]">
                    Display name
                    <input name="name" defaultValue={name} maxLength={60} required className="br-field" />
                  </label>
                  <label className="flex flex-col gap-1 text-[#503e36]">
                    Freelance specialty
                    <input
                      name="specialty"
                      defaultValue={String(user.user_metadata?.specialty || "")}
                      maxLength={90}
                      className="br-field"
                    />
                  </label>
                  <Button variant="primary" size="sm" type="submit" disabled={waiting}>
                    Save profile
                  </Button>
                </form>
              </details>
            </div>
          )}

          <nav aria-label="Account links" className="flex flex-col gap-1">
            {links.map(({ label, icon: Icon, action }) => (
              <button key={label} type="button" onClick={() => go(action)} disabled={waiting}
                className="br-focus flex min-h-11 items-center gap-3 rounded-xl px-3 text-left text-sm font-medium hover:bg-[#f8efe7]">
                <Icon className="size-4 text-[#63371f]" aria-hidden="true" />
                {label}
              </button>
            ))}
            {user && (
              <button
                type="button"
                disabled={waiting}
                onClick={async () => {
                  if (!cloud) return;
                  setWaiting(true);
                  try {
                    const { error } = await cloud.auth.signOut({ scope: "local" });
                    if (error) setStatus(error.message);
                    else go(onExit);
                  } catch {
                    setStatus("Sign out failed. Retry.");
                  } finally {
                    setWaiting(false);
                  }
                }}
                className="br-focus mt-2 flex min-h-11 items-center gap-3 rounded-xl border border-[#8d4a24]/40 px-3 py-2 text-left text-sm font-medium text-[#63371f] hover:bg-[#f3e9e2]"
              >
                <LogOut className="size-4" aria-hidden="true" />
                <span>Sign out</span>
              </button>
            )}
          </nav>

          {status && (
            <p role="status" className="mt-auto text-xs text-[#63371f]">
              {status}
            </p>
          )}
        </div>
      </dialog>
    </>
  );
}
