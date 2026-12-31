"use client";

import * as React from "react";
import { ShieldAlert, X } from "lucide-react";
import { Button } from "./button";

export interface ConfirmRequest {
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: "primary" | "destructive";
  onConfirm: () => void;
}

export function ConfirmDialog({
  request,
  onClose,
}: {
  request: ConfirmRequest | null;
  onClose: () => void;
}) {
  const ref = React.useRef<HTMLDialogElement>(null);

  React.useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (request) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [request]);

  return (
    <dialog
      ref={ref}
      role="alertdialog"
      aria-labelledby="br-confirm-title"
      aria-describedby="br-confirm-desc"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClose={onClose}
      className="w-[min(92vw,440px)]"
    >
      {request && (
        <div className="flex flex-col gap-5 p-6">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div
                className={
                  request.tone === "destructive"
                    ? "flex size-10 shrink-0 items-center justify-center rounded-xl border border-rose-400/35 bg-rose-500/16 text-rose-300"
                    : "flex size-10 shrink-0 items-center justify-center rounded-xl border border-amber-400/35 bg-amber-500/16 text-amber-300"
                }
              >
                <ShieldAlert className="size-5" aria-hidden="true" />
              </div>
              <div className="flex flex-col gap-1">
                <h2 id="br-confirm-title" className="text-base font-semibold text-[#F5F7FA]">
                  {request.title}
                </h2>
                <p id="br-confirm-desc" className="text-sm leading-relaxed text-[#A8B3C5]">
                  {request.description}
                </p>
              </div>
            </div>
            <button
              type="button"
              aria-label="Close confirmation dialog"
              onClick={onClose}
              className="br-focus rounded-lg p-1.5 text-[#748096] transition-colors hover:bg-white/[0.06] hover:text-[#F5F7FA]"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-white/[0.08] pt-4">
            <Button variant="secondary" size="md" onClick={onClose}>
              {request.cancelLabel ?? "Cancel"}
            </Button>
            <Button
              variant={request.tone === "destructive" ? "destructiveSolid" : "primary"}
              size="md"
              onClick={() => {
                const action = request.onConfirm;
                onClose();
                action();
              }}
            >
              {request.confirmLabel}
            </Button>
          </div>
        </div>
      )}
    </dialog>
  );
}
