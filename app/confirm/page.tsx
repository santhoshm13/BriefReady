"use client";

import { useEffect, useState } from "react";
import { cloud } from "@/lib/workspace/projects";
import type { ClientBrief, ClientResponse } from "@/lib/workspace/sharing";
import { BrandMark } from "@/components/ui/brand-mark";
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
      <div className="flex items-center gap-2.5">
        <BrandMark className="size-8" />
        <span className="text-sm font-semibold text-[#2C221B]">BriefReady · Client review</span>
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
              <h1 className="mt-2 text-xl font-semibold text-[#2C221B]">{brief.title}</h1>
              <p className="mt-2 whitespace-pre-wrap text-xs leading-relaxed text-[#56483E]">
                {brief.scope}
              </p>
            </div>
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-1 text-sm font-semibold text-[#2C221B]">
                Check the work you agree to
              </legend>
              {brief.tasks.map((task, i) => (
                <label
                  key={i}
                  className="flex items-start gap-2.5 rounded-xl border border-[#D6CCC2] bg-[#F5EBE0] px-3 py-2.5 text-sm text-[#2C221B]"
                >
                  <input type="checkbox" name={"task-" + i} className="mt-1 size-4 accent-[#7F5539]" />
                  <span>{task}</span>
                </label>
              ))}
            </fieldset>
            {brief.questions.map((q, i) => (
              <label key={i} className="flex flex-col gap-1 text-xs font-medium text-[#2C221B]">
                <span>{q}</span>
                <textarea maxLength={500} name={"answer-" + i} className="br-field min-h-20" />
              </label>
            ))}
            <label className="flex flex-col gap-1 text-xs font-medium text-[#2C221B]">
              Corrections or comments
              <textarea name="note" maxLength={1500} className="br-field min-h-24" />
            </label>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <label className="flex items-center gap-2 rounded-xl border border-[#7F5539] bg-[#EDE0D4] px-3 py-2.5 text-sm text-[#2C221B]">
                <input type="radio" name="decision" required value="approve" className="accent-[#7F5539]" />
                <span>Approve the listed work</span>
              </label>
              <label className="flex items-center gap-2 rounded-xl border border-dotted border-[#9C6644] bg-[#E6CCB2] px-3 py-2.5 text-sm text-[#2C221B]">
                <input type="radio" name="decision" required value="changes" className="accent-[#9C6644]" />
                <span>Request changes</span>
              </label>
            </div>
            <Button variant="primary" size="lg" type="submit" disabled={sending}>
              Send response
            </Button>
          </form>
        ) : (
          <p role="status" className="py-8 text-center text-sm text-[#56483E]">
            {status}
          </p>
        )}
        {brief && status && (
          <p role="status" className="mt-4 text-xs text-[#7F5539]">
            {status}
          </p>
        )}
      </div>
    </main>
  );
}
