"use client";

import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import imageCompression from "browser-image-compression";
import {
  AlertCircle,
  Calendar,
  Camera,
  CheckCircle2,
  FileText,
  Loader2,
  Upload,
  X,
} from "lucide-react";
import { apiFetch, ApiError } from "@/lib/apiClient";
import {
  formatFileSize,
  getTodayLocalDateInput,
  type SlipItem,
  type SlipTypeValue,
} from "@/lib/types";

interface UploadSlipModalProps {
  open: boolean;
  initialType: SlipTypeValue;
  employeeId: string;
  employeeName: string;
  empCode: string;
  onClose: () => void;
  onUploaded: (slip: SlipItem) => void;
}

const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;
const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "application/pdf",
]);

export function UploadSlipModal({
  open,
  initialType,
  employeeId,
  employeeName,
  empCode,
  onClose,
  onUploaded,
}: UploadSlipModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const [slipType, setSlipType] = useState<SlipTypeValue>(initialType);
  const [slipDate, setSlipDate] = useState<string>(getTodayLocalDateInput);
  const [note, setNote] = useState("");
  const [preparedFile, setPreparedFile] = useState<File | null>(null);
  const [originalSize, setOriginalSize] = useState<number | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [compressing, setCompressing] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setSlipType(initialType);
    setSlipDate(getTodayLocalDateInput());
    setNote("");
    setPreparedFile(null);
    setOriginalSize(null);
    setPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    setCompressing(false);
    setUploading(false);
    setError("");
  }, [open, initialType]);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !uploading && !compressing) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, uploading, compressing, onClose]);

  if (!open) return null;

  async function processSelectedFile(rawFile: File) {
    setError("");
    const normalizedType =
      rawFile.type.toLowerCase() === "image/jpg"
        ? "image/jpeg"
        : rawFile.type.toLowerCase();

    const isImage = normalizedType.startsWith("image/");
    const isPdf = normalizedType === "application/pdf";

    if (!isImage && !isPdf) {
      setError("Unsupported file type. Please choose an image or PDF.");
      return;
    }

    if (isPdf) {
      if (rawFile.size > MAX_UPLOAD_BYTES) {
        setError("PDF exceeds the 4MB upload limit. Please choose a smaller PDF.");
        return;
      }
      setPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return null;
      });
      setOriginalSize(rawFile.size);
      setPreparedFile(rawFile);
      return;
    }

    // Compress image quickly in browser (max 1280px, <= 250KB JPEG) for fast mobile uploads.
    setCompressing(true);
    try {
      const targetMime =
        normalizedType === "image/webp" ? "image/webp" : "image/jpeg";
      const compressedBlob = await imageCompression(rawFile, {
        maxSizeMB: 0.25,
        maxWidthOrHeight: 1280,
        initialQuality: 0.8,
        useWebWorker: true,
        fileType: targetMime,
      });

      const finalMime = ALLOWED_TYPES.has(compressedBlob.type)
        ? compressedBlob.type
        : targetMime;
      const baseName = rawFile.name.replace(/\.[^.]+$/, "") || "slip";
      const ext = finalMime === "image/webp" ? "webp" : "jpg";
      const safeFile = new File([compressedBlob], `${baseName}.${ext}`, {
        type: finalMime,
      });

      if (safeFile.size > MAX_UPLOAD_BYTES) {
        setError("Compressed image still exceeds 4MB. Please try another photo.");
        return;
      }

      const nextPreviewUrl = URL.createObjectURL(safeFile);
      setPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return nextPreviewUrl;
      });
      setOriginalSize(rawFile.size);
      setPreparedFile(safeFile);
    } catch {
      setError("Could not process image. Please try another photo or PDF.");
    } finally {
      setCompressing(false);
    }
  }

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    void processSelectedFile(file);
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (uploading || compressing) return;

    setError("");
    if (!slipDate) {
      setError("Please select the slip date.");
      return;
    }
    if (!preparedFile) {
      setError("Please select or capture a slip image or PDF.");
      return;
    }

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("employeeId", employeeId);
      formData.append("type", slipType);
      formData.append("slipDate", slipDate);
      if (note.trim()) {
        formData.append("note", note.trim());
      }
      formData.append("file", preparedFile);

      const data = await apiFetch<{ slip: SlipItem }>("/api/slips", {
        method: "POST",
        body: formData,
      });

      onUploaded(data.slip);
    } catch (err) {
      // Preserve selected date, note, and prepared file on failure so user can retry immediately.
      setError(
        err instanceof ApiError
          ? err.message
          : "Upload failed. Your selected date and file are preserved—please retry."
      );
      setUploading(false);
    }
  }

  const isSalary = slipType === "SALARY";

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/55 p-0 backdrop-blur-[1px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="upload-slip-title"
      onClick={() => {
        if (!uploading && !compressing) onClose();
      }}
    >
      <div
        className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-white p-5 shadow-2xl sm:rounded-2xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h2 id="upload-slip-title" className="text-lg font-bold text-slate-900">
              Upload Slip &bull; {employeeName} #{empCode}
            </h2>
            <p className="text-xs text-slate-500">
              Saved privately in Google Drive &amp; linked immediately
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={uploading || compressing}
            aria-label="Close modal"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Type Switcher */}
        <div className="mb-4 grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setSlipType("SALARY")}
            className={`min-h-11 rounded-lg text-sm font-bold transition ${
              isSalary
                ? "bg-emerald-600 text-white shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Salary Slip
          </button>
          <button
            type="button"
            onClick={() => setSlipType("ADVANCE")}
            className={`min-h-11 rounded-lg text-sm font-bold transition ${
              !isSalary
                ? "bg-amber-600 text-white shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Advance Slip
          </button>
        </div>

        {error ? (
          <div
            role="alert"
            className="mb-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm font-medium text-red-800"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
            <span>{error}</span>
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Date Picker */}
          <div>
            <label
              htmlFor="slip-date"
              className="mb-1.5 block text-sm font-semibold text-slate-800"
            >
              Slip Date
            </label>
            <div className="relative">
              <Calendar className="pointer-events-none absolute top-1/2 left-3.5 h-5 w-5 -translate-y-1/2 text-slate-400" />
              <input
                id="slip-date"
                type="date"
                value={slipDate}
                onChange={(e) => setSlipDate(e.target.value)}
                className="min-h-12 w-full rounded-xl border border-slate-300 bg-white pr-4 pl-11 text-base font-medium text-slate-900 focus:border-slate-900 focus:ring-2 focus:ring-slate-900/15 focus:outline-none"
                required
              />
            </div>
          </div>

          {/* File Upload Area */}
          <div>
            <span className="mb-1.5 block text-sm font-semibold text-slate-800">
              Slip File (Photo, Image, or PDF)
            </span>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,application/pdf"
              onChange={handleFileChange}
              className="hidden"
            />
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleFileChange}
              className="hidden"
            />

            {!preparedFile && !compressing ? (
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex min-h-28 w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 px-4 py-5 text-center transition hover:border-slate-400 hover:bg-slate-100 active:bg-slate-200"
                >
                  <Upload className="h-7 w-7 text-slate-600" />
                  <div>
                    <p className="text-sm font-bold text-slate-900">
                      Tap to Choose Image or PDF
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Photos auto-compressed for fast upload &bull; Max 4MB
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50 active:bg-slate-100 sm:hidden"
                >
                  <Camera className="h-4 w-4 text-slate-600" />
                  <span>Take Photo with Camera</span>
                </button>
              </div>
            ) : compressing ? (
              <div className="flex min-h-28 flex-col items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-5 text-center">
                <Loader2 className="h-6 w-6 animate-spin text-slate-700" />
                <p className="text-sm font-semibold text-slate-800">
                  Compressing image for fast upload...
                </p>
              </div>
            ) : preparedFile ? (
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
                {previewUrl ? (
                  <div className="mb-3 overflow-hidden rounded-xl border border-slate-200 bg-white">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={previewUrl}
                      alt="Selected slip preview"
                      className="mx-auto max-h-52 w-full object-contain"
                    />
                  </div>
                ) : (
                  <div className="mb-3 flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-600">
                      <FileText className="h-6 w-6" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-slate-900">
                        {preparedFile.name}
                      </p>
                      <p className="text-xs text-slate-500">
                        PDF Document &bull; {formatFileSize(preparedFile.size)}
                      </p>
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span>
                      Ready ({formatFileSize(preparedFile.size)}
                      {originalSize && originalSize > preparedFile.size
                        ? ` from ${formatFileSize(originalSize)}`
                        : ""}
                      )
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploading}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    Change File
                  </button>
                </div>
              </div>
            ) : null}
          </div>

          {/* Optional Note / Amount */}
          <div>
            <label
              htmlFor="slip-note"
              className="mb-1.5 block text-sm font-semibold text-slate-800"
            >
              Note / Amount <span className="font-normal text-slate-400">(Optional)</span>
            </label>
            <input
              id="slip-note"
              type="text"
              maxLength={200}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={
                isSalary
                  ? "e.g. Dec Salary ₹18,500"
                  : "e.g. Advance ₹3,000 cash"
              }
              className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:ring-2 focus:ring-slate-900/15 focus:outline-none"
            />
          </div>

          {/* Submit */}
          <div className="flex gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={uploading || compressing}
              className="min-h-12 flex-1 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={uploading || compressing || !preparedFile}
              className={`flex min-h-12 flex-[1.5] items-center justify-center gap-2 rounded-xl px-4 text-sm font-bold text-white shadow-sm transition disabled:cursor-not-allowed disabled:opacity-60 ${
                isSalary
                  ? "bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800"
                  : "bg-amber-600 hover:bg-amber-700 active:bg-amber-800"
              }`}
            >
              {uploading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Uploading to Drive...</span>
                </>
              ) : (
                <>
                  <Upload className="h-4 w-4" />
                  <span>
                    Upload {isSalary ? "Salary" : "Advance"} Slip
                  </span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
