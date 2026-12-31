"use client";

import { useEffect, useRef, useState } from "react";
import {
  FilePlus,
  HelpCircle,
  LogOut,
  Menu,
  UserRound,
  X,
} from "lucide-react";
import { cloud } from "@/lib/workspace/projects";
import type { User } from "@supabase/supabase-js";
import { Button } from "./ui/button";

export function Account({
  busy,
  onReset,
  onGuide,
  onExit,
}: {
  busy: boolean;
  onReset: () => void;
  onGuide: () => void;
  onExit: () => void;
}) {
  const panel = useRef<HTMLDialogElement>(null);
  const [user, setUser] = useState<User | null>(null);
  const [status, setStatus] = useState("");
  const [waiting, setWaiting] = useState(false);

  useEffect(() => {
    const sub = cloud?.auth.onAuthStateChange((_, session) => setUser(session?.user ?? null));
    return () => sub?.data.subscription.unsubscribe();
  }, []);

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
      <dialog className="br-drawer" ref={panel} aria-label="Freelancer account">
        <div className="flex h-full flex-col gap-5 p-6">
          <div className="flex items-start justify-between gap-3 border-b border-white/[0.08] pb-4">
            <div className="flex items-center gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-accent/30 bg-accent/18 text-accent">
                <UserRound className="size-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 className="text-sm font-semibold text-[#faf9f5]">
                  {user ? "My account" : "Guest"}
                </h2>
                <p className="truncate text-xs text-[#bbb9b1]">{user ? user.email : "Local storage only"}</p>
              </div>
            </div>
            <button
              type="button"
              aria-label="Close menu"
              onClick={() => panel.current?.close()}
              className="br-focus rounded-lg p-1.5 text-[#98968e] hover:bg-white/[0.06] hover:text-white"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>

          {user ? (
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-white">{name}</span>
              </div>
              <details className="rounded-xl border border-white/[0.08] bg-[#121212] p-3 text-xs">
                <summary className="cursor-pointer font-semibold text-accent">
                  Edit profile
                </summary>
                <form
                  key={user.id}
                  className="mt-3 flex flex-col gap-3"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!cloud) return;
                    const fields = new FormData(e.currentTarget);
                    const display_name = String(fields.get("name")).trim();
                    if (!display_name) return setStatus("Enter a valid display name.");
                    setWaiting(true);
                    try {
                      const { error } = await cloud.auth.updateUser({
                        data: { display_name, specialty: String(fields.get("specialty")).trim() },
                      });
                      setStatus(error?.message || "Profile updated.");
                    } catch {
                      setStatus("Profile update failed. Retry shortly.");
                    } finally {
                      setWaiting(false);
                    }
                  }}
                >
                  <label className="flex flex-col gap-1 text-[#d9d7cf]">
                    Display name
                    <input
                      name="name"
                      defaultValue={name}
                      maxLength={60}
                      required
                      className="br-field-input"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-[#d9d7cf]">
                    Specialty
                    <input
                      name="specialty"
                      defaultValue={String(user.user_metadata?.specialty || "")}
                      maxLength={90}
                      className="br-field-input"
                    />
                  </label>
                  <Button variant="primary" size="sm" type="submit" disabled={waiting}>
                    Save profile
                  </Button>
                </form>
              </details>
            </div>
          ) : null}

          <nav aria-label="Workspace actions" className="flex flex-col gap-1">
            {[
              { label: "Clear draft", icon: FilePlus, action: onReset },
              { label: "How to use BriefReady", icon: HelpCircle, action: onGuide },
            ].map(({ label, icon: Icon, action }) => (
              <button
                key={label}
                type="button"
                onClick={() => go(action)}
                className="br-focus flex min-h-11 items-center gap-3 rounded-xl px-3 py-2 text-left text-sm font-medium text-[#eae7e0] transition-colors hover:bg-white/[0.06] hover:text-white"
              >
                <Icon className="size-4 text-accent" aria-hidden="true" />
                <span>{label}</span>
              </button>
            ))}
            {user && (
              <button
                type="button"
                disabled={waiting}
                onClick={async () => {
                  if (
                    !cloud ||
                    !confirm(
                      "Sign out and clear this browser’s local working draft? Ensure desired changes are saved to Projects first.",
                    )
                  ) {
                    return;
                  }
                  setWaiting(true);
                  try {
                    const { error } = await cloud.auth.signOut({ scope: "local" });
                    if (error) setStatus(error.message);
                    else go(onExit);
                  } catch {
                    setStatus("Sign-out failed. Retry shortly.");
                  } finally {
                    setWaiting(false);
                  }
                }}
                className="br-focus mt-2 flex min-h-11 items-center gap-3 rounded-xl border border-rose-400/20 px-3 py-2 text-left text-sm font-medium text-[#fda4af] transition-colors hover:bg-rose-500/15"
              >
                <LogOut className="size-4" aria-hidden="true" />
                <span>Sign out</span>
              </button>
            )}
          </nav>

          {status && (
            <p role="status" className="mt-auto text-xs text-accent">
              {status}
            </p>
          )}
        </div>
      </dialog>
    </>
  );
}
