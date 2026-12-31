"use client";

import { useEffect, useState } from "react";
import { cloud } from "@/lib/workspace/projects";
import type { ClientBrief, ClientResponse } from "@/lib/workspace/sharing";
import { BrandMark } from "@/components/ui/brand-mark";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function ClientConfirmation() {
  const [brief, setBrief] = useState<ClientBrief>();
  const [status, setStatus] = useState("Opening review link…");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    const link = location.hash.slice(1);
    async function read() {
      if (!cloud || !/^[a-f0-9-]{36}$/i.test(link)) throw Error();
      const { data, error } = await cloud.rpc("briefready_link", { link });
      if (!data || error || !Array.isArray(data.tasks) || !Array.isArray(data.questions)) {
        throw Error();
      }
      setBrief(data);
      setStatus("");
    }
    read().catch(() =>
      setStatus(
        "This confirmation link is unavailable, expired, or has already been answered. Request a new link from the project owner.",
      ),
    );
  }, []);

  return (
    <main className="mx-auto flex min-h-dvh max-w-3xl flex-col gap-5 px-4 py-10">
      <div className="flex items-center gap-3">
        <BrandMark className="size-9" />
        <div>
          <p className="text-sm font-semibold text-[#F5F7FA]" translate="no">
            BriefReady
          </p>
          <p className="text-xs text-[#A8B3C5]">Client Scope Confirmation</p>
        </div>
      </div>

      <Card surface="obsidian">
        {brief ? (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!cloud || sending) return;
              const fields = new FormData(e.currentTarget);
              const answer: ClientResponse = {
                tasks: brief.tasks.map((_, i) => fields.has("task-" + i)),
                answers: brief.questions.map((_, i) => String(fields.get("answer-" + i) || "").trim()),
                note: String(fields.get("note") || "").trim(),
                decision: fields.get("decision") === "approve" ? "approve" : "changes",
              };
              if (answer.decision === "approve" && answer.tasks.includes(false)) {
                return setStatus(
                  "Confirm all listed deliverables to approve the scope, or select Request Changes.",
                );
              }
              if (answer.decision === "changes" && !answer.note) {
                return setStatus("Describe the requested revisions prior to submission.");
              }
              if (!confirm("Submit your response? This link accepts a single response only.")) return;
              setSending(true);
              try {
                const { data, error } = await cloud.rpc("briefready_link", {
                  link: location.hash.slice(1),
                  answer,
                });
                if (error || data !== true) throw Error();
                setBrief(undefined);
                setStatus("Response recorded. The project owner may now review your confirmation.");
              } catch {
                setStatus("Unable to record response. Check connectivity or request a new link.");
              } finally {
                setSending(false);
              }
            }}
          >
            <CardHeader className="border-b border-white/[0.08] pb-4">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="indigo">Revision {brief.revision}</Badge>
                <Badge tone="sapphire">Single-Use Confirmation</Badge>
              </div>
              <CardTitle className="mt-2 text-xl text-white">{brief.title}</CardTitle>
              <CardDescription className="mt-2 whitespace-pre-wrap text-xs leading-relaxed text-[#CBD5E1]">
                {brief.scope}
              </CardDescription>
            </CardHeader>

            <CardContent className="flex flex-col gap-5 pt-5">
              <fieldset className="flex flex-col gap-2">
                <legend className="mb-1 text-sm font-semibold text-[#F5F7FA]">
                  Confirm Agreed Deliverables
                </legend>
                {brief.tasks.map((task, i) => (
                  <label
                    key={i}
                    className="flex items-start gap-3 rounded-xl border border-white/[0.08] bg-[#11151E] px-3.5 py-3 text-sm text-[#E2E8F0]"
                  >
                    <input
                      type="checkbox"
                      name={"task-" + i}
                      className="mt-1 size-4 accent-blue-500"
                    />
                    <span>{task}</span>
                  </label>
                ))}
              </fieldset>

              {brief.questions.length > 0 && (
                <div className="flex flex-col gap-3">
                  <h2 className="text-sm font-semibold text-[#F5F7FA]">Open Clarifications</h2>
                  {brief.questions.map((q, i) => (
                    <label key={i} className="flex flex-col gap-1.5 text-xs font-medium text-[#CBD5E1]">
                      <span>{q}</span>
                      <textarea
                        maxLength={500}
                        name={"answer-" + i}
                        className="br-field-input min-h-20 resize-y"
                      />
                    </label>
                  ))}
                </div>
              )}

              <label className="flex flex-col gap-1.5 text-xs font-medium text-[#CBD5E1]">
                <span>Additional Comments or Revision Requests</span>
                <textarea name="note" maxLength={1500} className="br-field-input min-h-24 resize-y" />
              </label>

              <fieldset className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <legend className="mb-1 text-xs font-semibold text-[#A8B3C5]">Disposition</legend>
                <label className="flex items-center gap-2.5 rounded-xl border border-sky-400/30 bg-sky-500/[0.10] px-3.5 py-3 text-sm text-[#E2E8F0]">
                  <input type="radio" name="decision" required value="approve" className="accent-sky-400" />
                  <span>Approve listed scope</span>
                </label>
                <label className="flex items-center gap-2.5 rounded-xl border border-amber-400/30 bg-amber-500/[0.10] px-3.5 py-3 text-sm text-[#E2E8F0]">
                  <input type="radio" name="decision" required value="changes" className="accent-amber-400" />
                  <span>Request changes</span>
                </label>
              </fieldset>

              <Button variant="primary" size="lg" type="submit" disabled={sending}>
                {sending ? "Submitting Response…" : "Submit Confirmation"}
              </Button>
            </CardContent>
          </form>
        ) : (
          <CardContent className="py-10 text-center text-sm text-[#CBD5E1]">
            <p role="status">{status}</p>
          </CardContent>
        )}
        {brief && status && (
          <p role="status" className="px-6 pb-5 text-xs text-[#FCD34D]">
            {status}
          </p>
        )}
      </Card>
    </main>
  );
}
