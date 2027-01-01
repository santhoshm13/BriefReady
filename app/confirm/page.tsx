"use client";

import { useEffect, useState } from "react";
import { cloud } from "@/lib/workspace/projects";
import type { ClientBrief, ClientResponse } from "@/lib/workspace/sharing";
import { BrandMark } from "@/components/ui/brand-mark";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { Pill } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export default function ClientConfirmation() {
  const [brief, setBrief] = useState<ClientBrief>();
  const [status, setStatus] = useState("Opening review…");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    const link = location.hash.slice(1);
    async function read() {
      if (!cloud || !/^[a-f0-9-]{36}$/i.test(link)) throw Error();
      const { data, error } = await cloud.rpc("briefready_link", { link });
      if (!data || error || !Array.isArray(data.tasks) || !Array.isArray(data.questions)) throw Error();
      setBrief(data);
      setStatus("");
    }
    read().catch(() =>
      setStatus(
        "This link is unavailable, expired, or already answered. Ask the freelancer for a new link.",
      ),
    );
  }, []);

  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col gap-5 px-4 py-10">
      <div className="flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5">
          <BrandMark className="size-8" />
          <span className="text-sm font-semibold text-[#291913]">BriefReady · Client review</span>
        </div>
        <ThemeToggle />
      </div>
      <div className="br-paper rounded-2xl p-6">
        {brief ? (
          <form
            className="flex flex-col gap-5"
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
                return setStatus("Check all deliverables to approve the scope or request changes.");
              }
              if (answer.decision === "changes" && !answer.note) {
                return setStatus("Describe the changes you need.");
              }
              if (!confirm("Send your response? This link accepts one reply.")) return;
              setSending(true);
              try {
                const { data, error } = await cloud.rpc("briefready_link", {
                  link: location.hash.slice(1),
                  answer,
                });
                if (error || data !== true) throw Error();
                setBrief(undefined);
                setStatus("Reply recorded. The freelancer can now review it.");
              } catch {
                setStatus("Unable to record your reply. Check your connection or ask for a new link.");
              } finally {
                setSending(false);
              }
            }}
          >
            <div>
              <Pill tone="chestnut">Version {brief.revision}</Pill>
              <h1 className="mt-2 text-xl font-semibold text-[#291913]">{brief.title}</h1>
              <p className="mt-2 whitespace-pre-wrap text-xs leading-relaxed text-[#503e36]">
                {brief.scope}
              </p>
            </div>
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-1 text-sm font-semibold text-[#291913]">
                Check the work you agree to
              </legend>
              {brief.tasks.map((task, i) => (
                <label
                  key={i}
                  className="flex items-start gap-2.5 rounded-xl border border-[#e4d8d0] bg-[#fcfaf8] px-3 py-2.5 text-sm text-[#291913]"
                >
                  <input type="checkbox" name={"task-" + i} className="mt-1 size-4 accent-[#63371f]" />
                  <span>{task}</span>
                </label>
              ))}
            </fieldset>
            {brief.questions.map((q, i) => (
              <label key={i} className="flex flex-col gap-1 text-xs font-medium text-[#291913]">
                <span>{q}</span>
                <textarea maxLength={500} name={"answer-" + i} className="br-field min-h-20" />
              </label>
            ))}
            <label className="flex flex-col gap-1 text-xs font-medium text-[#291913]">
              Corrections or comments
              <textarea name="note" maxLength={1500} className="br-field min-h-24" />
            </label>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <label className="flex items-center gap-2 rounded-xl border border-[#63371f] bg-[#f8efe7] px-3 py-2.5 text-sm text-[#291913]">
                <input type="radio" name="decision" required value="approve" className="accent-[#63371f]" />
                <span>Approve the listed work</span>
              </label>
              <label className="flex items-center gap-2 rounded-xl border border-dotted border-[#8d4a24] bg-[#ffefd3] px-3 py-2.5 text-sm text-[#291913]">
                <input type="radio" name="decision" required value="changes" className="accent-[#8d4a24]" />
                <span>Request changes</span>
              </label>
            </div>
            <Button variant="primary" size="lg" type="submit" disabled={sending}>
              Send response
            </Button>
          </form>
        ) : (
          <p role="status" className="py-8 text-center text-sm text-[#503e36]">
            {status}
          </p>
        )}
        {brief && status && (
          <p role="status" className="mt-4 text-xs text-[#63371f]">
            {status}
          </p>
        )}
      </div>
    </main>
  );
}
