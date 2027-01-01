"use client";

import { useEffect, useRef, useState } from "react";
import { LoaderCircle, Mic, Paperclip, Square, X } from "lucide-react";
import { fileLimit, formats } from "@/lib/imports";
import { LIMIT } from "@/lib/workspace/review";
import { Button } from "./ui/button";

export function ImportRequest({
  disabled,
  current,
  onUse,
}: {
  disabled: boolean;
  current: string;
  onUse: (value: string, origins: string[], append: boolean) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const active = useRef<AbortController | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const [file, setFile] = useState<File>();
  const original = useRef({ text: "", locations: [] as string[] });
  const [preview, setPreview] = useState("");
  const [error, setError] = useState("");
  const [state, setState] = useState<"idle" | "asking" | "recording" | "reading" | "preview">("idle");
  const ext = file?.name.split(".").pop()?.toLowerCase() ?? "";
  const local = ["txt", "md", "docx"].includes(ext);
  const combined = current.trim() ? current + "\n" + preview : preview;
  const busy = ["asking", "recording", "reading"].includes(state);

  function stop() {
    active.current?.abort();
    active.current = null;
    const rec = recorder.current;
    recorder.current = null;
    if (rec) {
      rec.onstop = null;
      if (rec.state !== "inactive") rec.stop();
      rec.stream.getTracks().forEach((track) => track.stop());
    }
  }
  useEffect(() => stop, []);

  function select(f?: File) {
    setPreview("");
    setError("");
    setState("idle");
    setFile(undefined);
    if (!f) return;
    if (!f.size || f.size > fileLimit) return setError("Choose a nonempty file up to 4 MB.");
    if (!/\.(txt|md|docx|pdf|png|jpe?g|webp|mp3|wav|ogg|flac|m4a|webm)$/i.test(f.name)) {
      return setError("Unsupported file format.");
    }
    setFile(f);
  }

  async function record() {
    stop();
    const token = new AbortController();
    active.current = token;
    select();
    setState("asking");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (token.signal.aborted) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      token.signal.addEventListener("abort", () => stream.getTracks().forEach((t) => t.stop()), {
        once: true,
      });
      const rec = new MediaRecorder(stream);
      recorder.current = rec;
      const chunks: Blob[] = [];
      rec.ondataavailable = (e) => chunks.push(e.data);
      rec.onerror = () => {
        stop();
        setState("idle");
        setError("Recording failed. Try uploading an audio file.");
      };
      const timer = setTimeout(() => {
        if (rec.state === "recording") rec.stop();
      }, 90000);
      token.signal.addEventListener("abort", () => clearTimeout(timer), { once: true });
      rec.onstop = () => {
        clearTimeout(timer);
        stream.getTracks().forEach((t) => t.stop());
        recorder.current = null;
        const suffix = rec.mimeType.includes("mp4") ? "m4a" : rec.mimeType.includes("ogg") ? "ogg" : "webm";
        select(new File(chunks, "Voice note." + suffix, { type: rec.mimeType }));
      };
      rec.start();
      setState("recording");
    } catch {
      stop();
      setState("idle");
      setError("Microphone unavailable. Allow access on HTTPS/localhost or upload audio.");
    }
  }

  async function read() {
    if (!file) return;
    const token = new AbortController();
    active.current = token;
    const timer = setTimeout(() => token.abort(), 35000);
    setState("reading");
    setError("");
    try {
      let text: string;
      let locations: string[] = [];
      if (ext === "docx") {
        text = (await import("@/lib/workspace/document")).wordText(
          new Uint8Array(await file.arrayBuffer()),
        );
      } else if (local) {
        text = await file.text();
      } else {
        const response = await fetch("/api/transcribe", {
          method: "POST",
          headers: { "Content-Type": formats[ext] },
          body: file,
          signal: token.signal,
        });
        const result = await response.json();
        if (!response.ok) throw Error(result.error);
        text = result.text;
        locations = result.locations ?? [];
      }
      if (!text?.trim() || text.includes("\0")) throw Error("No readable text.");
      if (active.current !== token) return;
      original.current = { text: text.trim(), locations };
      setPreview(text.trim());
      setState("preview");
    } catch (e) {
      if (active.current !== token) return;
      setState("idle");
      setError(token.signal.aborted ? "Timed out." : e instanceof Error ? e.message : "Cannot read file.");
    } finally {
      clearTimeout(timer);
    }
  }

  function acceptText(text: string) {
    const origins = preview.split(/\r\n?|\n/).map((_, i) => {
      const place = preview === original.current.text ? original.current.locations[i] : "edited transcript";
      return [file?.name, place].filter(Boolean).join(" · ");
    });
    onUse(text, origins, text !== preview);
    dialog.current?.close();
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-1.5">
        <Button variant="ghost" size="xs" disabled={disabled} onClick={() => dialog.current?.showModal()}>
          <Paperclip aria-hidden="true" />
          <span>Upload file</span>
        </Button>
        <Button
          variant="ghost"
          size="xs"
          disabled={disabled}
          onClick={() => {
            dialog.current?.showModal();
            void record();
          }}
        >
          <Mic aria-hidden="true" />
          <span>Record voice</span>
        </Button>
      </div>
      <dialog
        ref={dialog}
        aria-labelledby="importTitle"
        className="w-[min(94vw,540px)]"
        onClose={() => {
          stop();
          select();
        }}
      >
        <div className="flex flex-col gap-4 p-6">
          <div className="flex items-start justify-between gap-3">
            <h2 id="importTitle" className="text-base font-semibold text-[#2C221B]">
              Import requirements
            </h2>
            <button
              type="button"
              aria-label="Close import"
              onClick={() => dialog.current?.close()}
              className="br-focus rounded-lg p-1.5 text-[#6E6158] hover:bg-[#EDE0D4]"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>
          <p className="text-xs text-[#56483E]">
            Up to 4 MB · TXT, MD, DOCX, PDF, PNG, JPG, WebP, MP3, WAV, OGG, FLAC, M4A, or WebM.
          </p>
          <input
            hidden
            type="file"
            ref={input}
            accept=".txt,.md,.docx,.pdf,.png,.jpg,.jpeg,.webp,.mp3,.wav,.ogg,.flac,.m4a,.webm"
            onChange={(e) => {
              select(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          {!busy && (
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" size="sm" onClick={() => input.current?.click()}>
                <Paperclip aria-hidden="true" />
                <span>Choose file</span>
              </Button>
              <Button variant="outline" size="sm" onClick={record}>
                <Mic aria-hidden="true" />
                <span>Record voice note</span>
              </Button>
            </div>
          )}
          {file && (
            <p className="rounded-xl border border-[#D6CCC2] bg-[#FAF5EF] px-3 py-2 text-xs text-[#2C221B]">
              {file.name} · <span className="br-mono">{Math.ceil(file.size / 1024)} KB</span>
            </p>
          )}
          <div role="status" className="text-xs text-[#7F5539]">
            {state === "asking" && "Waiting for microphone permission…"}
            {state === "recording" && (
              <Button variant="destructive" size="sm" onClick={() => recorder.current?.stop()}>
                <Square aria-hidden="true" />
                <span>Stop recording · 90s limit</span>
              </Button>
            )}
            {state === "reading" && (
              <span className="inline-flex items-center gap-2">
                <LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                {local ? "Reading file…" : "Transcribing with Gemini…"}
              </span>
            )}
          </div>
          {error && (
            <p role="alert" className="text-xs text-[#7F5539]">
              {error}
            </p>
          )}
          {file && state === "idle" && (
            <Button variant="primary" onClick={read}>
              {local ? "Read document" : "Transcribe with Gemini"}
            </Button>
          )}
          {state === "preview" && (
            <div className="flex flex-col gap-3">
              <textarea
                aria-label="Imported text preview"
                value={preview}
                onChange={(e) => setPreview(e.target.value)}
                className="br-field min-h-36 resize-y"
              />
              <p className="br-mono text-[11px] text-[#6E6158]">
                {preview.length} / {LIMIT} characters
              </p>
              <div className="flex justify-end gap-2">
                {current.trim() && (
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={!preview.trim() || combined.length > LIMIT}
                    onClick={() => acceptText(combined)}
                  >
                    Append
                  </Button>
                )}
                <Button
                  variant="primary"
                  size="sm"
                  disabled={!preview.trim() || preview.length > LIMIT}
                  onClick={() => acceptText(preview)}
                >
                  {current.trim() ? "Replace request" : "Use text"}
                </Button>
              </div>
            </div>
          )}
        </div>
      </dialog>
    </>
  );
}
