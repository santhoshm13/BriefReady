"use client";

import { useCallback, useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { cloud } from "@/lib/workspace/projects";
import type { Invitation } from "@/lib/workspace/sharing";
import { Button } from "./ui/button";
import { Badge } from "./ui/badge";

export function Invitations() {
  const [now, setNow] = useState(() => Date.now());
  const [rows, setRows] = useState<Invitation[]>([]);
  const [status, setStatus] = useState("Loading client review links…");

  const refresh = useCallback(async () => {
    if (!cloud) return;
    const { data, error } = await cloud
      .from("briefready_reviews")
      .select("id,brief,answered_at,expires_at,revoked,response")
      .order("created_at", { ascending: false });
    if (error) {
      setStatus("Unable to retrieve client reviews. Check connectivity or Supabase configuration.");
      return;
    }
    setNow(Date.now());
    setRows(data);
    setStatus(data.length ? "" : "No review links generated yet. Use Share on any saved project.");
  }, []);

  useEffect(() => {
    void Promise.resolve().then(refresh);
    const handle = setInterval(refresh, 30000);
    return () => clearInterval(handle);
  }, [refresh]);

  return (
    <div className="flex flex-col gap-3 text-xs">
      <div className="flex items-center justify-between gap-2">
        <strong className="text-sm text-[#F5F7FA]">Client Review Links</strong>
        <Button variant="ghost" size="xs" onClick={refresh}>
          <RefreshCw aria-hidden="true" />
          <span>Refresh</span>
        </Button>
      </div>
      {status && (
        <p role="status" className="text-[#A8B3C5]">
          {status}
        </p>
      )}
      {rows.map((r) => {
        const closed = r.revoked || Date.parse(r.expires_at) <= now;
        const url = location.origin + "/confirm#" + r.id;
        return (
          <section
            key={r.id}
            className="flex flex-col gap-2 rounded-xl border border-white/[0.08] bg-[#11151E] p-3.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <strong className="text-[#F5F7FA]">
                {r.brief.title} · v{r.brief.revision}
              </strong>
              <Badge
                tone={
                  r.response
                    ? r.response.decision === "approve"
                      ? "confirmed"
                      : "unclear"
                    : closed
                      ? "missing"
                      : "sapphire"
                }
              >
                {r.response
                  ? r.response.decision === "approve"
                    ? "Approved"
                    : "Changes Requested"
                  : r.revoked
                    ? "Revoked"
                    : closed
                      ? "Expired"
                      : "Active"}
              </Badge>
            </div>
            {r.response ? (
              <div className="flex flex-col gap-1 text-[#CBD5E1]">
                <p className="text-[11px] text-[#748096]">
                  Responded {new Date(r.answered_at!).toLocaleString()}
                </p>
                {r.brief.tasks.map((task, i) => (
                  <p key={i}>
                    {r.response?.tasks[i] ? "Approved" : "Needs review"} · {task}
                  </p>
                ))}
                {r.brief.questions.map((q, i) => (
                  <p key={i}>
                    {q} · {r.response?.answers[i] || "No response provided"}
                  </p>
                ))}
                {r.response.note && <p className="text-[#E2E8F0]">{r.response.note}</p>}
                <p className="text-[11px] text-[#748096]">
                  Review client responses prior to updating the saved baseline.
                </p>
              </div>
            ) : closed ? null : (
              <div className="flex flex-col gap-2">
                <p className="text-[11px] text-[#A8B3C5]">
                  Valid until {new Date(r.expires_at).toLocaleString()}. Single-use confirmation link.
                </p>
                <input
                  aria-label="Client link"
                  value={url}
                  readOnly
                  onFocus={(e) => e.target.select()}
                  className="br-field-input br-mono text-[11px]"
                />
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="secondary"
                    size="xs"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(url);
                        setStatus("Review link copied to clipboard.");
                      } catch {
                        setStatus("Clipboard unavailable — select and copy manually.");
                      }
                    }}
                  >
                    Copy Link
                  </Button>
                  <Button
                    variant="destructive"
                    size="xs"
                    onClick={async () => {
                      if (!cloud || !confirm("Revoke this review link permanently?")) return;
                      const { error } = await cloud
                        .from("briefready_reviews")
                        .update({ revoked: true })
                        .eq("id", r.id);
                      if (error) setStatus("Unable to revoke link.");
                      else await refresh();
                    }}
                  >
                    Revoke Link
                  </Button>
                </div>
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
