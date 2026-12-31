"use client";

import { useEffect, useRef, useState } from "react";
import { LoaderCircle, Mic, Paperclip, Square, X } from "lucide-react";
import { fileLimit, formats } from "@/lib/imports";
import { LIMIT } from "@/lib/workspace/review";
import { Button } from "./ui/button";
import { Badge } from "./ui/badge";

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
    if (!f.size || f.size > fileLimit) return setError("Select a non-empty file up to 4 MB.");
    if (!/\.(txt|md|docx|pdf|png|jpe?g|webp|mp3|wav|ogg|flac|m4a|webm)$/i.test(f.name)) {
      return setError("Unsupported file format. Select one of the listed extensions.");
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
        setError("Audio capture failed. Upload a supported audio file instead.");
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
      setError("Microphone access unavailable. Grant permission on HTTPS/localhost or upload an audio file.");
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
      if (!text?.trim() || text.includes("\0")) {
        throw Error("No readable text detected. Try an alternate format.");
      }
      if (active.current !== token) return;
      original.current = { text: text.trim(), locations };
      setPreview(text.trim());
      setState("preview");
    } catch (e) {
      if (active.current !== token) return;
      setState("idle");
      setError(
        token.signal.aborted
          ? "Transcription timed out. Submit a shorter file."
          : e instanceof Error
            ? e.message
            : "Unable to read this file. Retry shortly.",
      );
    } finally {
      clearTimeout(timer);
    }
  }

  function acceptText(text: string) {
    const origins = preview.split(/\r\n?|\n/).map((_, i) => {
      const place =
        preview === original.current.text ? original.current.locations[i] : "edited transcript";
      return [file?.name, place].filter(Boolean).join(" · ");
    });
    onUse(text, origins, text !== preview);
    dialog.current?.close();
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="secondary"
          size="xs"
          disabled={disabled}
          onClick={() => dialog.current?.showModal()}
        >
          <Paperclip aria-hidden="true" />
          <span>Upload file</span>
        </Button>
        <Button
          variant="secondary"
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
        className="w-[min(94vw,560px)]"
        onClose={() => {
          stop();
          select();
        }}
      >
        <div className="flex flex-col gap-4 p-6">
          <div className="flex items-start justify-between gap-3">
            <div className="flex flex-col gap-1">
              <Badge tone="sapphire" className="self-start">
                Max 4 MB
              </Badge>
              <h2 id="importTitle" className="text-base font-semibold text-[#faf9f5]">
                Import a request
              </h2>
            </div>
            <button
              type="button"
              aria-label="Close import"
              onClick={() => dialog.current?.close()}
              className="br-focus rounded-lg p-1.5 text-[#98968e] hover:bg-white/[0.06] hover:text-white"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>

          <p className="text-xs leading-relaxed text-[#bbb9b1]">
            Supported formats: TXT, MD, DOCX, PDF, PNG, JPG, WebP, MP3, WAV, OGG, FLAC, M4A, or WebM.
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
            </div>
          )}

          {file && (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-white/[0.10] bg-[#121212] px-3.5 py-2.5 text-xs text-[#eae7e0]">
              <span className="truncate font-medium">{file.name}</span>
              <span className="br-mono shrink-0 text-[#bbb9b1]">
                {Math.ceil(file.size / 1024)} KB
              </span>
            </div>
          )}

          <p className="rounded-xl border border-accent/20 bg-accent/[0.08] px-3 py-2 text-[11px] leading-relaxed text-[#d9d7cf]">
            Text and DOCX files are read on this device. Gemini transcribes PDFs, images and audio. Remove sensitive details first.
          </p>

          <div role="status" className="text-xs text-accent">
            {state === "asking" && "Awaiting microphone permission…"}
            {state === "recording" && (
              <Button variant="destructiveSolid" size="sm" onClick={() => recorder.current?.stop()}>
                <Square aria-hidden="true" />
                <span>Stop Recording · 90s Limit</span>
              </Button>
            )}
            {state === "reading" && (
              <span className="inline-flex items-center gap-2">
                <LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                {local ? "Parsing document locally…" : "Transcribing via Gemini API…"}
              </span>
            )}
          </div>

          {error && (
            <p role="alert" className="rounded-xl border border-rose-400/35 bg-rose-500/12 px-3 py-2 text-xs text-[#fda4af]">
              {error}
            </p>
          )}

          {file && state === "idle" && (
            <div className="flex justify-end">
              <Button variant="primary" onClick={read}>
                {local ? "Read Document" : "Transcribe with Gemini"}
              </Button>
            </div>
          )}

          {state === "preview" && (
            <div className="flex flex-col gap-3">
              <label htmlFor="transcript" className="text-xs font-semibold text-[#eae7e0]">
                Check the text, dates and amounts before importing
              </label>
              <textarea
                id="transcript"
                value={preview}
                onChange={(e) => setPreview(e.target.value)}
                className="br-field-input min-h-40 resize-y"
              />
              <p className={preview.length > LIMIT ? "text-xs text-[#fda4af]" : "text-[11px] text-[#98968e]"}>
                <span className="br-mono">
                  {preview.length} / {LIMIT}
                </span>{" "}
                characters · Your review will use this text.
              </p>
              <div className="flex flex-wrap justify-end gap-2 border-t border-white/[0.08] pt-3">
                {current.trim() && (
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={!preview.trim() || combined.length > LIMIT}
                    onClick={() => acceptText(combined)}
                  >
                    Append to Source
                  </Button>
                )}
                <Button
                  variant="primary"
                  size="sm"
                  disabled={!preview.trim() || preview.length > LIMIT}
                  onClick={() => acceptText(preview)}
                >
                  {current.trim() ? "Replace Source Text" : "Use Imported Text"}
                </Button>
              </div>
            </div>
          )}
        </div>
      </dialog>
    </>
  );
}
