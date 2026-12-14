"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  Download,
  ExternalLink,
  Loader2,
  RotateCcw,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { formatSlipDate, type SlipItem } from "@/lib/types";

interface SlipViewerModalProps {
  slip: SlipItem | null;
  employeeName: string;
  empCode: string;
  onClose: () => void;
}

export function SlipViewerModal({
  slip,
  employeeName,
  empCode,
  onClose,
}: SlipViewerModalProps) {
  const [zoom, setZoom] = useState(1);
  const [loadingMedia, setLoadingMedia] = useState(true);
  const [mediaError, setMediaError] = useState(false);

  useEffect(() => {
    if (!slip) return;
    setZoom(1);
    setLoadingMedia(true);
    setMediaError(false);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [slip, onClose]);

  if (!slip) return null;

  const isPdf = slip.mimeType === "application/pdf";
  const fileUrl = `/api/slips/${slip.id}/file`;
  const downloadUrl = `/api/slips/${slip.id}/file?download=1`;
  const badgeLabel =
    slip.type === "SALARY"
      ? "Salary"
      : slip.type === "ADVANCE"
        ? "Advance"
        : "Slip";
  const badgeClasses =
    slip.type === "ADVANCE"
      ? "bg-amber-500/20 text-amber-300 ring-1 ring-amber-500/40"
      : "bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/40";

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-slate-950/95 text-white"
      role="dialog"
      aria-modal="true"
      aria-label={`Viewing ${slip.fileName}`}
    >
      {/* Top Viewer Bar */}
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-900/95 px-3 py-2.5 sm:px-5">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="truncate text-sm font-bold text-white sm:text-base">
              {employeeName} #{empCode}
            </span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${badgeClasses}`}
            >
              {badgeLabel}
            </span>
            <span className="text-xs font-medium text-slate-300 sm:text-sm">
              {formatSlipDate(slip.slipDate)}
            </span>
          </div>
          {slip.note ? (
            <p className="mt-0.5 truncate text-xs text-slate-400">{slip.note}</p>
          ) : null}
        </div>

        <div className="flex items-center gap-2">
          {isPdf ? (
            <a
              href={fileUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 text-xs font-semibold text-white hover:bg-slate-700 sm:text-sm"
            >
              <ExternalLink className="h-4 w-4" />
              <span className="hidden sm:inline">Open in New Tab</span>
            </a>
          ) : null}

          <a
            href={downloadUrl}
            download={slip.fileName}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-white px-3 text-xs font-bold text-slate-900 hover:bg-slate-100 sm:text-sm"
          >
            <Download className="h-4 w-4" />
            <span>Download</span>
          </a>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close viewer"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </header>

      {/* Content Area */}
      <div className="relative flex-1 overflow-auto p-3 sm:p-6">
        {loadingMedia && !mediaError ? (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2">
            <Loader2 className="h-8 w-8 animate-spin text-slate-300" />
            <p className="text-sm font-medium text-slate-300">
              Loading slip from Google Drive...
            </p>
          </div>
        ) : null}

        {mediaError ? (
          <div className="mx-auto flex h-full max-w-md flex-col items-center justify-center gap-3 text-center">
            <AlertCircle className="h-10 w-10 text-red-400" />
            <p className="text-base font-semibold text-white">
              Unable to render preview
            </p>
            <p className="text-sm text-slate-300">
              Try downloading the file or opening it in a new tab.
            </p>
            <div className="flex gap-2">
              <a
                href={fileUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-slate-800 px-4 text-sm font-semibold text-white hover:bg-slate-700"
              >
                <ExternalLink className="h-4 w-4" />
                <span>Open in New Tab</span>
              </a>
              <a
                href={downloadUrl}
                download={slip.fileName}
                className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-white px-4 text-sm font-bold text-slate-900"
              >
                <Download className="h-4 w-4" />
                <span>Download</span>
              </a>
            </div>
          </div>
        ) : isPdf ? (
          <div className="mx-auto flex h-full max-w-5xl flex-col gap-3">
            <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900 px-3.5 py-2 text-xs text-slate-300 sm:hidden">
              <span>PDF viewer on mobile?</span>
              <a
                href={fileUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-bold text-white underline"
              >
                Open in New Tab <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
            <iframe
              src={fileUrl}
              title={slip.fileName}
              onLoad={() => setLoadingMedia(false)}
              className="h-full min-h-[70vh] w-full flex-1 rounded-xl border border-slate-800 bg-white"
            />
          </div>
        ) : (
          <div className="flex min-h-full items-center justify-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={fileUrl}
              alt={`${employeeName} ${slip.type} slip`}
              onLoad={() => setLoadingMedia(false)}
              onError={() => {
                setLoadingMedia(false);
                setMediaError(true);
              }}
              style={{
                transform: `scale(${zoom})`,
                transformOrigin: "center center",
              }}
              className="max-h-[78vh] max-w-full rounded-lg object-contain shadow-2xl transition-transform duration-150"
            />
          </div>
        )}
      </div>

      {/* Bottom Zoom Controls for Images */}
      {!isPdf && !mediaError ? (
        <div className="pb-safe flex shrink-0 items-center justify-center gap-2 border-t border-slate-800 bg-slate-900/95 px-4 py-2.5">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))))}
            disabled={zoom <= 0.5}
            aria-label="Zoom out"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-700 bg-slate-800 text-white hover:bg-slate-700 disabled:opacity-40"
          >
            <ZoomOut className="h-4 w-4" />
          </button>

          <span className="min-w-16 text-center text-sm font-bold text-slate-200">
            {Math.round(zoom * 100)}%
          </span>

          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(3, Number((z + 0.25).toFixed(2))))}
            disabled={zoom >= 3}
            aria-label="Zoom in"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-700 bg-slate-800 text-white hover:bg-slate-700 disabled:opacity-40"
          >
            <ZoomIn className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => setZoom(1)}
            disabled={zoom === 1}
            className="ml-1 inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 text-xs font-semibold text-slate-200 hover:bg-slate-700 disabled:opacity-40"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset</span>
          </button>
        </div>
      ) : null}
    </div>
  );
}
