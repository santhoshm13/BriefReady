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
        onClick={() => {
          setStatus("");
          panel.current?.showModal();
        }}
      >
        <Menu aria-hidden="true" />
      </Button>
      <dialog className="br-drawer-left" ref={panel} aria-label="Freelancer account">
        <div className="flex h-full flex-col gap-5 overflow-y-auto p-5">
          <div className="flex items-start justify-between gap-3 border-b border-[#D6CCC2] pb-4">
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-[#7F5539] bg-[#EDE0D4] text-[#7F5539]">
                <UserRound className="size-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 className="text-sm font-semibold text-[#2C221B]">
                  {user ? name : "Guest workspace"}
                </h2>
                <p className="truncate text-xs text-[#6E6158]">
                  {user ? user.email : "Saved in this browser"}
                </p>
              </div>
            </div>
            <button
              type="button"
              aria-label="Close menu"
              onClick={() => panel.current?.close()}
              className="br-focus rounded-lg p-1.5 text-[#6E6158] hover:bg-[#EDE0D4]"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>

          {user && (
            <div className="flex flex-col gap-2">
              <Pill tone="chestnut" className="self-start">
                Signed in
              </Pill>
              <details className="rounded-xl border border-[#D6CCC2] bg-[#FAF5EF] p-3 text-xs">
                <summary className="cursor-pointer font-semibold text-[#7F5539]">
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
                  <label className="flex flex-col gap-1 text-[#56483E]">
                    Display name
                    <input name="name" defaultValue={name} maxLength={60} required className="br-field" />
                  </label>
                  <label className="flex flex-col gap-1 text-[#56483E]">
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
                className="br-focus flex min-h-11 items-center gap-3 rounded-xl px-3 text-left text-sm font-medium hover:bg-[#EDE0D4]">
                <Icon className="size-4 text-[#7F5539]" aria-hidden="true" />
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
                className="br-focus mt-2 flex min-h-11 items-center gap-3 rounded-xl border border-[#9C6644]/40 px-3 py-2 text-left text-sm font-medium text-[#7F5539] hover:bg-[#E3D5CA]"
              >
                <LogOut className="size-4" aria-hidden="true" />
                <span>Sign out</span>
              </button>
            )}
          </nav>

          {status && (
            <p role="status" className="mt-auto text-xs text-[#7F5539]">
              {status}
            </p>
          )}
        </div>
      </dialog>
    </>
  );
}
