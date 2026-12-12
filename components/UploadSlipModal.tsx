"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import {
  AlertCircle,
  Calendar,
  CalendarCheck,
  Camera,
  CheckCircle2,
  FileText,
  Loader2,
  Lock,
  RefreshCw,
  Upload,
  X,
} from "lucide-react";
import { apiFetch, ApiError } from "@/lib/apiClient";
import {
  formatFileSize,
  formatSlipDate,
  getLiveIstDateString,
  type SlipItem,
  type SlipTypeValue,
} from "@/lib/types";

interface UploadSlipModalProps {
  open: boolean;
  isMaster: boolean;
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
  isMaster,
  initialType,
  employeeId,
  employeeName,
  empCode,
  onClose,
  onUploaded,
}: UploadSlipModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const wasOpenRef = useRef(false);

  const [slipType, setSlipType] = useState<SlipTypeValue>(initialType);
  const [slipDate, setSlipDate] = useState<string>(getLiveIstDateString);
  const [note, setNote] = useState("");
  const [preparedFile, setPreparedFile] = useState<File | null>(null);
  const [originalSize, setOriginalSize] = useState<number | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [compressing, setCompressing] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraStarting, setCameraStarting] = useState(false);
  const [cameraFacing, setCameraFacing] = useState<"environment" | "user">(
    "environment"
  );
  const [error, setError] = useState("");

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraOpen(false);
    setCameraStarting(false);
  }, []);

  useEffect(() => {
    if (!open) {
      wasOpenRef.current = false;
      stopCamera();
      return;
    }
    if (!wasOpenRef.current) {
      wasOpenRef.current = true;
      setSlipType(initialType);
      setSlipDate(getLiveIstDateString());
      setNote("");
      setPreparedFile(null);
      setOriginalSize(null);
      setPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return null;
      });
      setCompressing(false);
      setUploading(false);
      setCameraFacing("environment");
      setError("");
    }
  }, [open, initialType, stopCamera]);

  useEffect(() => {
    return () => {
      stopCamera();
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl, stopCamera]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !uploading && !compressing) {
        if (cameraOpen) {
          stopCamera();
        } else {
          onClose();
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, uploading, compressing, cameraOpen, onClose, stopCamera]);

  // Attach MediaStream once the <video> element mounts inside cameraOpen view.
  useEffect(() => {
    if (cameraOpen && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      void videoRef.current.play().catch(() => {});
    }
  }, [cameraOpen]);

  if (!open) return null;

  async function compressViaCanvasFallback(rawFile: File): Promise<File> {
    const imgUrl = URL.createObjectURL(rawFile);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new window.Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error("Image decode failed"));
        el.src = imgUrl;
      });
      const maxDim = 1280;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas context unavailable");
      ctx.drawImage(img, 0, 0, w, h);

      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error("Canvas encode failed"))),
          "image/jpeg",
          0.78
        );
      });
      const baseName = rawFile.name.replace(/\.[^.]+$/, "") || "slip";
      return new File([blob], `${baseName}.jpg`, { type: "image/jpeg" });
    } finally {
      URL.revokeObjectURL(imgUrl);
    }
  }

  async function processSelectedFile(rawFile: File) {
    setError("");
    const extLower = rawFile.name.split(".").pop()?.toLowerCase() || "";
    let normalizedType =
      rawFile.type.toLowerCase() === "image/jpg"
        ? "image/jpeg"
        : rawFile.type.toLowerCase().trim();

    if (!normalizedType || normalizedType === "application/octet-stream") {
      if (extLower === "pdf") normalizedType = "application/pdf";
      else if (extLower === "png") normalizedType = "image/png";
      else if (extLower === "webp") normalizedType = "image/webp";
      else if (
        extLower === "jpg" ||
        extLower === "jpeg" ||
        extLower === "heic" ||
        extLower === "heif"
      ) {
        normalizedType = "image/jpeg";
      }
    }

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
      setPreparedFile(new File([rawFile], rawFile.name || "slip.pdf", { type: "application/pdf" }));
      return;
    }

    setCompressing(true);
    try {
      const targetMime =
        normalizedType === "image/webp" ? "image/webp" : "image/jpeg";
      let safeFile: File;
      try {
        const { default: imageCompression } = await import(
          "browser-image-compression"
        );
        // Disable web worker to prevent Samsung Internet / Android WebView worker errors or page reloads.
        const compressedBlob = await imageCompression(rawFile, {
          maxSizeMB: 0.25,
          maxWidthOrHeight: 1280,
          initialQuality: 0.8,
          useWebWorker: false,
          fileType: targetMime,
        });
        const finalMime = ALLOWED_TYPES.has(compressedBlob.type)
          ? compressedBlob.type
          : targetMime;
        const baseName = rawFile.name.replace(/\.[^.]+$/, "") || "slip";
        const ext = finalMime === "image/webp" ? "webp" : "jpg";
        safeFile = new File([compressedBlob], `${baseName}.${ext}`, {
          type: finalMime,
        });
      } catch {
        safeFile = await compressViaCanvasFallback(rawFile);
      }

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

  async function openRearCamera(preferredFacing: "environment" | "user" = "environment") {
    setError("");
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia
    ) {
      // Fallback for non-HTTPS local IP or browsers without getUserMedia
      cameraInputRef.current?.click();
      return;
    }

    stopCamera();
    setCameraStarting(true);

    try {
      let stream: MediaStream;
      try {
        // Force exact rear ('environment') camera first so Samsung/Android browsers don't open front camera.
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            facingMode: { exact: preferredFacing },
            width: { ideal: 1920 },
            height: { ideal: 1080 },
          },
        });
      } catch {
        // Fallback if device only has one camera or rejects 'exact'
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            facingMode: { ideal: preferredFacing },
            width: { ideal: 1920 },
            height: { ideal: 1080 },
          },
        });
      }

      streamRef.current = stream;
      setCameraFacing(preferredFacing);
      setCameraOpen(true);
    } catch (err) {
      const errName = (err as { name?: string })?.name;
      if (errName === "NotAllowedError" || errName === "PermissionDeniedError") {
        setError(
          "Camera permission was blocked. Please allow camera access or use 'Choose Image or PDF'."
        );
      } else {
        cameraInputRef.current?.click();
      }
    } finally {
      setCameraStarting(false);
    }
  }

  function handleCaptureFrame() {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) {
      setError("Camera is still initializing—please wait a moment.");
      return;
    }

    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      setError("Could not capture camera image.");
      return;
    }
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    canvas.toBlob(
      (blob) => {
        stopCamera();
        if (!blob) {
          setError("Could not capture camera image.");
          return;
        }
        const photoFile = new File([blob], `slip_${Date.now()}.jpg`, {
          type: "image/jpeg",
        });
        void processSelectedFile(photoFile);
      },
      "image/jpeg",
      0.9
    );
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (uploading || compressing) return;

    setError("");
    if (isMaster && !slipDate) {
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
      if (isMaster) {
        formData.append("slipDate", slipDate);
      }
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
      setError(
        err instanceof ApiError
          ? err.message
          : "Upload failed. Your file is preserved—please retry."
      );
      setUploading(false);
    }
  }

  const isSalary = slipType === "SALARY";

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-[1px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="upload-slip-title"
      onClick={() => {
        if (!uploading && !compressing) {
          stopCamera();
          onClose();
        }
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
            onClick={() => {
              stopCamera();
              onClose();
            }}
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

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {/* Date: Editable for Master Admin, locked to live date for regular outlet users */}
          {isMaster ? (
            <div>
              <label
                htmlFor="slip-date"
                className="mb-1.5 block text-sm font-semibold text-slate-800"
              >
                Slip Date <span className="text-xs font-normal text-slate-500">(Master Admin can backdate)</span>
              </label>
              <div className="relative">
                <Calendar className="pointer-events-none absolute top-1/2 left-3.5 h-5 w-5 -translate-y-1/2 text-[#E10600]" />
                <input
                  id="slip-date"
                  type="date"
                  value={slipDate}
                  onChange={(e) => setSlipDate(e.target.value)}
                  className="min-h-12 w-full rounded-xl border border-slate-300 bg-white pr-4 pl-11 text-base font-medium text-slate-900 focus:border-[#E10600] focus:ring-2 focus:ring-[#E10600]/15 focus:outline-none"
                  required
                />
              </div>
            </div>
          ) : (
            <div className="flex min-h-12 items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
              <div className="flex items-center gap-2.5">
                <CalendarCheck className="h-5 w-5 text-[#E10600]" />
                <div>
                  <p className="text-[11px] font-bold tracking-wide text-slate-500 uppercase">
                    Live Date (Auto-Stamped)
                  </p>
                  <p className="text-sm font-bold text-slate-900">
                    {formatSlipDate(slipDate)}
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 ring-1 ring-slate-200">
                <Lock className="h-3 w-3 text-slate-500" />
                Today Only
              </span>
            </div>
          )}

          {/* File Upload & Live Rear Camera Area */}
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

            {cameraOpen ? (
              <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-950 p-2.5 text-white">
                <div className="relative overflow-hidden rounded-xl bg-black">
                  <video
                    ref={videoRef}
                    playsInline
                    muted
                    autoPlay
                    className="max-h-72 w-full object-contain"
                  />
                  <span className="absolute top-2 left-2 rounded-full bg-black/70 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                    {cameraFacing === "environment" ? "Back Camera" : "Front Camera"}
                  </span>
                </div>

                <div className="mt-2.5 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={stopCamera}
                    className="min-h-11 rounded-xl border border-slate-700 bg-slate-800 px-3.5 text-xs font-semibold text-slate-200 hover:bg-slate-700"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void openRearCamera(
                        cameraFacing === "environment" ? "user" : "environment"
                      )
                    }
                    aria-label="Switch camera"
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700"
                  >
                    <RefreshCw className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={handleCaptureFrame}
                    className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-[#E10600] px-4 text-sm font-bold text-white shadow-sm hover:bg-[#c20500]"
                  >
                    <Camera className="h-4 w-4" />
                    <span>Capture Photo</span>
                  </button>
                </div>
              </div>
            ) : !preparedFile && !compressing ? (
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
                  onClick={() => void openRearCamera("environment")}
                  disabled={cameraStarting}
                  className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50 active:bg-slate-100 disabled:opacity-60"
                >
                  {cameraStarting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin text-[#E10600]" />
                      <span>Opening Back Camera...</span>
                    </>
                  ) : (
                    <>
                      <Camera className="h-4 w-4 text-[#E10600]" />
                      <span>Click Photo (Back Camera)</span>
                    </>
                  )}
                </button>
              </div>
            ) : compressing ? (
              <div className="flex min-h-28 flex-col items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-5 text-center">
                <Loader2 className="h-6 w-6 animate-spin text-slate-700" />
                <p className="text-sm font-semibold text-slate-800">
                  Optimizing image for fast upload...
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
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => void openRearCamera("environment")}
                      disabled={uploading}
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      Retake
                    </button>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={uploading}
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      Change File
                    </button>
                  </div>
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
                  ? "e.g. Salary ₹18,500"
                  : "e.g. Advance ₹3,000 cash"
              }
              className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-[#E10600] focus:ring-2 focus:ring-[#E10600]/15 focus:outline-none"
            />
          </div>

          {/* Submit */}
          <div className="flex gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => {
                stopCamera();
                onClose();
              }}
              disabled={uploading || compressing}
              className="min-h-12 flex-1 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={uploading || compressing || !preparedFile || cameraOpen}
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
