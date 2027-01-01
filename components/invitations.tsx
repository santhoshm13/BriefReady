"use client";

import { useCallback, useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { cloud } from "@/lib/workspace/projects";
import type { Invitation } from "@/lib/workspace/sharing";
import { Button } from "./ui/button";
import { Pill } from "./ui/badge";

export function Invitations() {
  const [now, setNow] = useState(() => Date.now());
  const [rows, setRows] = useState<Invitation[]>([]);
  const [status, setStatus] = useState("Loading client reviews…");

  const refresh = useCallback(async () => {
    if (!cloud) return;
    const { data, error } = await cloud
      .from("briefready_reviews")
      .select("id,brief,answered_at,expires_at,revoked,response")
      .order("created_at", { ascending: false });
    if (error) {
      setStatus("Cannot load client reviews. Check your connection or Supabase setup.");
      return;
    }
    setNow(Date.now());
    setRows(data);
    setStatus(data.length ? "" : "No client reviews yet. Use Share on a saved project.");
  }, []);

  useEffect(() => {
    void Promise.resolve().then(refresh);
    const handle = setInterval(refresh, 30000);
    return () => clearInterval(handle);
  }, [refresh]);

  return (
    <div className="flex flex-col gap-3 text-xs">
      <div className="flex items-center justify-between gap-2">
        <strong className="text-sm text-[#2C221B]">Client reviews</strong>
        <Button variant="ghost" size="xs" onClick={refresh}>
          <RefreshCw aria-hidden="true" />
          <span>Refresh</span>
        </Button>
      </div>
      {status && (
        <p role="status" className="text-[#56483E]">
          {status}
        </p>
      )}
      {rows.map((r) => {
        const closed = r.revoked || Date.parse(r.expires_at) <= now;
        const url = location.origin + "/confirm#" + r.id;
        return (
          <section
            key={r.id}
            className="flex flex-col gap-2 rounded-xl border border-[#D6CCC2] bg-[#F5EBE0] p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <strong className="text-sm text-[#2C221B]">
                {r.brief.title} · v{r.brief.revision}
              </strong>
              <Pill tone={r.response ? "chestnut" : closed ? "neutral" : "sandal"}>
                {r.response
                  ? r.response.decision === "approve"
                    ? "Scope approved"
                    : "Changes requested"
                  : r.revoked
                    ? "Revoked"
                    : closed
                      ? "Expired"
                      : "Active"}
              </Pill>
            </div>
            {r.response ? (
              <div className="flex flex-col gap-1 text-[#56483E]">
                <p className="br-mono text-[11px]">{new Date(r.answered_at!).toLocaleString()}</p>
                {r.brief.tasks.map((task, i) => (
                  <p key={i}>
                    {r.response?.tasks[i] ? "Approved" : "Review"} · {task}
                  </p>
                ))}
                {r.brief.questions.map((q, i) => (
                  <p key={i}>
                    {q} · {r.response?.answers[i] || "No answer"}
                  </p>
                ))}
                {r.response.note && <p className="text-[#2C221B]">{r.response.note}</p>}
              </div>
            ) : !closed ? (
              <div className="flex flex-col gap-2">
                <p className="text-[11px] text-[#56483E]">
                  Valid until {new Date(r.expires_at).toLocaleString()}. Single-use link.
                </p>
                <input
                  aria-label="Client link"
                  value={url}
                  readOnly
                  onFocus={(e) => e.target.select()}
                  className="br-field br-mono text-[11px]"
                />
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="secondary"
                    size="xs"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(url);
                        setStatus("Link copied.");
                      } catch {
                        setStatus("Select and copy the link manually.");
                      }
                    }}
                  >
                    Copy link
                  </Button>
                  <Button
                    variant="destructive"
                    size="xs"
                    onClick={async () => {
                      if (!cloud) return;
                      const { error } = await cloud
                        .from("briefready_reviews")
                        .update({ revoked: true })
                        .eq("id", r.id);
                      if (error) setStatus("Could not revoke link.");
                      else await refresh();
                    }}
                  >
                    Revoke link
                  </Button>
                </div>
              </div>
            ) : null}
          </section>
        );
      })}
    </div>
  );
}
