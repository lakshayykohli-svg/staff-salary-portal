"use client";

import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Calendar,
  Eye,
  FileImage,
  FileText,
  Loader2,
  MapPin,
  Pencil,
  Trash2,
  Upload,
  User as UserIcon,
} from "lucide-react";
import { apiFetch, ApiError } from "@/lib/apiClient";
import {
  formatFileSize,
  formatMonthLabel,
  formatSlipDate,
  type OutletItem,
  type PortalUser,
  type SlipItem,
} from "@/lib/types";
import { PortalShell } from "@/components/PortalShell";
import { Toast, type ToastMessage } from "@/components/Toast";

const UploadSlipModal = dynamic(
  () => import("@/components/UploadSlipModal").then((m) => m.UploadSlipModal),
  { ssr: false }
);

const SlipViewerModal = dynamic(
  () => import("@/components/SlipViewerModal").then((m) => m.SlipViewerModal),
  { ssr: false }
);

const EditEmployeeModal = dynamic(
  () =>
    import("@/components/EditEmployeeModal").then((m) => m.EditEmployeeModal),
  { ssr: false }
);

interface EmployeeProfile {
  id: string;
  empCode: string;
  name: string;
  outletId: string;
  outlet: OutletItem;
}

interface EmployeeDetailClientProps {
  user: PortalUser;
  employee: EmployeeProfile;
  initialSlips: SlipItem[];
}

export function EmployeeDetailClient({
  user,
  employee: initialEmployee,
  initialSlips,
}: EmployeeDetailClientProps) {
  const router = useRouter();
  const isMaster = user.role === "MASTER";

  const [employee, setEmployee] = useState<EmployeeProfile>(initialEmployee);
  const [allSlips, setAllSlips] = useState<SlipItem[]>(initialSlips);
  const [monthFilter, setMonthFilter] = useState<string>("");

  const [uploadOpen, setUploadOpen] = useState(false);
  const [viewingSlip, setViewingSlip] = useState<SlipItem | null>(null);
  const [confirmDeleteSlip, setConfirmDeleteSlip] = useState<SlipItem | null>(
    null
  );
  const [deletingSlipId, setDeletingSlipId] = useState<string | null>(null);

  const [editStaffOpen, setEditStaffOpen] = useState(false);
  const [confirmDeleteStaff, setConfirmDeleteStaff] = useState(false);
  const [deletingStaff, setDeletingStaff] = useState(false);

  const [toast, setToast] = useState<ToastMessage | null>(null);

  useEffect(() => {
    setEmployee(initialEmployee);
  }, [initialEmployee]);

  useEffect(() => {
    setAllSlips(initialSlips);
  }, [initialSlips]);

  const { availableMonths, filteredSlips } = useMemo(() => {
    const months = new Set<string>();
    for (const slip of allSlips) {
      months.add(slip.slipDate.slice(0, 7));
    }

    const visible = monthFilter
      ? allSlips.filter((slip) => slip.slipDate.slice(0, 7) === monthFilter)
      : allSlips;

    return {
      availableMonths: Array.from(months).sort((a, b) => b.localeCompare(a)),
      filteredSlips: visible,
    };
  }, [allSlips, monthFilter]);

  function preloadImageSlip(slip: SlipItem) {
    if (!slip.mimeType.startsWith("image/") || typeof window === "undefined") {
      return;
    }
    const img = new window.Image();
    img.src = `/api/slips/${slip.id}/file`;
  }

  async function handleConfirmDeleteSlip() {
    if (!confirmDeleteSlip || deletingSlipId) return;
    const target = confirmDeleteSlip;
    setDeletingSlipId(target.id);
    try {
      await apiFetch<{ ok: boolean }>(`/api/slips/${target.id}`, {
        method: "DELETE",
      });
      setAllSlips((prev) => prev.filter((s) => s.id !== target.id));
      setConfirmDeleteSlip(null);
      setToast({
        id: Date.now(),
        type: "success",
        text: "Slip deleted and moved to Google Drive trash.",
      });
    } catch (err) {
      setToast({
        id: Date.now(),
        type: "error",
        text: err instanceof ApiError ? err.message : "Failed to delete slip.",
      });
    } finally {
      setDeletingSlipId(null);
    }
  }

  async function handleConfirmDeleteStaff() {
    if (deletingStaff) return;
    setDeletingStaff(true);
    try {
      await apiFetch<{ ok: boolean }>(`/api/employees/${employee.id}`, {
        method: "DELETE",
      });
      router.push("/");
      router.refresh();
    } catch (err) {
      setToast({
        id: Date.now(),
        type: "error",
        text:
          err instanceof ApiError
            ? err.message
            : "Failed to delete staff member.",
      });
      setDeletingStaff(false);
    }
  }

  function getSlipBadge(type: SlipItem["type"]) {
    if (type === "SALARY") {
      return {
        label: "Salary",
        classes: "bg-emerald-100 text-emerald-800",
      };
    }
    if (type === "ADVANCE") {
      return {
        label: "Advance",
        classes: "bg-amber-100 text-amber-800",
      };
    }
    return {
      label: "Slip",
      classes: "bg-emerald-100 text-emerald-800",
    };
  }

  return (
    <PortalShell
      user={user}
      activeTab="employees"
      pageTitle={`${employee.name} #${employee.empCode}`}
      activeOutletLabel={employee.outlet.name}
    >
      <Toast toast={toast} onDismiss={() => setToast(null)} />

      <div className="mx-auto max-w-4xl space-y-5">
        {/* Header Card */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <Link
                href="/"
                aria-label="Back to employees"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 active:bg-slate-200"
              >
                <ArrowLeft className="h-5 w-5" />
              </Link>

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="truncate text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">
                    {employee.name}
                  </h1>
                  <span className="rounded-lg bg-[#0d0f12] px-2.5 py-0.5 text-sm font-bold text-white">
                    #{employee.empCode}
                  </span>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-600">
                  <span className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2.5 py-0.5 font-bold text-[#c20500]">
                    <MapPin className="h-3.5 w-3.5" />
                    {employee.outlet.name}
                  </span>
                  <span>
                    {allSlips.length}{" "}
                    {allSlips.length === 1 ? "Slip" : "Slips"} Uploaded
                  </span>
                </div>
              </div>
            </div>

            {/* Master-Only Edit & Delete Staff Buttons (strictly hidden for normal staff users) */}
            {isMaster ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditStaffOpen(true)}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-slate-800 hover:bg-slate-50 active:bg-slate-100"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  <span>Edit Staff</span>
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDeleteStaff(true)}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 text-xs font-bold text-red-700 hover:bg-red-100"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Delete Staff</span>
                </button>
              </div>
            ) : null}
          </div>

          {/* Single Unified Upload Slip Button */}
          <div className="mt-4">
            <button
              type="button"
              onClick={() => setUploadOpen(true)}
              className="flex min-h-14 w-full items-center justify-center gap-2 rounded-xl bg-[#00A878] px-4 text-base font-bold text-white shadow-sm transition hover:bg-[#00946a] active:bg-[#007f5a]"
            >
              <Upload className="h-5 w-5" />
              <span>Upload Slip</span>
            </button>
          </div>
        </div>

        {/* History Header & Month Filter */}
        <section aria-label="Slip history" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <h2 className="text-base font-bold text-slate-900">
              Slip History ({allSlips.length})
            </h2>

            <div className="flex items-center gap-2">
              <select
                aria-label="Filter by month"
                value={monthFilter}
                onChange={(e) => setMonthFilter(e.target.value)}
                className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-800 focus:border-[#E10600] focus:outline-none"
              >
                <option value="">All Months</option>
                {availableMonths.map((ym) => (
                  <option key={ym} value={ym}>
                    {formatMonthLabel(ym)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* History List */}
          {filteredSlips.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center shadow-2xs">
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
                <Calendar className="h-6 w-6" />
              </div>
              <h3 className="text-base font-bold text-slate-900">
                {allSlips.length === 0
                  ? `No slips uploaded yet for ${employee.name} #${employee.empCode}`
                  : "No slips match this month"}
              </h3>
              <p className="mt-1 text-sm text-slate-500">
                {allSlips.length === 0
                  ? "Tap Upload Slip above to add the first slip."
                  : "Try selecting All Months to view all uploaded slips."}
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredSlips.map((slip) => {
                const badge = getSlipBadge(slip.type);
                const isPdf = slip.mimeType === "application/pdf";

                return (
                  <div
                    key={slip.id}
                    role="button"
                    tabIndex={0}
                    onMouseEnter={() => preloadImageSlip(slip)}
                    onTouchStart={() => preloadImageSlip(slip)}
                    onClick={() => setViewingSlip(slip)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setViewingSlip(slip);
                      }
                    }}
                    className="group flex cursor-pointer flex-col gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs transition [content-visibility:auto] [contain-intrinsic-size:88px] hover:border-slate-300 hover:shadow-sm active:bg-slate-50 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-base font-bold text-slate-900">
                          {formatSlipDate(slip.slipDate)}
                        </span>
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold ${badge.classes}`}
                        >
                          {badge.label}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                          {isPdf ? (
                            <FileText className="h-3.5 w-3.5 text-red-500" />
                          ) : (
                            <FileImage className="h-3.5 w-3.5 text-slate-500" />
                          )}
                          {isPdf ? "PDF" : "Photo"} &bull;{" "}
                          {formatFileSize(slip.fileSize)}
                        </span>
                      </div>

                      {slip.note ? (
                        <p className="text-sm font-medium text-slate-800">
                          {slip.note}
                        </p>
                      ) : null}

                      <p className="flex items-center gap-1.5 text-xs text-slate-500">
                        <UserIcon className="h-3.5 w-3.5" />
                        <span>Uploaded by {slip.uploadedBy.name}</span>
                      </p>
                    </div>

                    <div className="flex items-center justify-end gap-2">
                      <span className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-[#0d0f12] px-4 text-sm font-semibold text-white transition group-hover:bg-slate-800">
                        <Eye className="h-4 w-4" />
                        <span>View Slip</span>
                      </span>

                      {isMaster && slip.canDelete ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setConfirmDeleteSlip(slip);
                          }}
                          aria-label={`Delete slip from ${formatSlipDate(slip.slipDate)}`}
                          className="flex h-11 w-11 items-center justify-center rounded-xl border border-red-200 bg-red-50 text-red-600 hover:bg-red-100"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {uploadOpen ? (
        <UploadSlipModal
          open={uploadOpen}
          isMaster={isMaster}
          employeeId={employee.id}
          employeeName={employee.name}
          empCode={employee.empCode}
          onClose={() => setUploadOpen(false)}
          onUploaded={(newSlip) => {
            setUploadOpen(false);
            setAllSlips((prev) =>
              [newSlip, ...prev].sort(
                (a, b) =>
                  b.slipDate.localeCompare(a.slipDate) ||
                  b.createdAt.localeCompare(a.createdAt)
              )
            );
            setToast({
              id: Date.now(),
              type: "success",
              text: "Slip uploaded to Google Drive.",
            });
          }}
        />
      ) : null}

      {viewingSlip ? (
        <SlipViewerModal
          slip={viewingSlip}
          employeeName={employee.name}
          empCode={employee.empCode}
          onClose={() => setViewingSlip(null)}
        />
      ) : null}

      {isMaster && editStaffOpen ? (
        <EditEmployeeModal
          open={editStaffOpen}
          outlets={user.outlets}
          employee={{
            id: employee.id,
            name: employee.name,
            empCode: employee.empCode,
            outletId: employee.outletId,
            outletName: employee.outlet.name,
          }}
          onClose={() => setEditStaffOpen(false)}
          onUpdated={(updated) => {
            setEmployee((prev) => ({
              ...prev,
              name: updated.name,
              empCode: updated.empCode,
              outletId: updated.outletId,
              outlet: updated.outlet,
            }));
            setEditStaffOpen(false);
            setToast({
              id: Date.now(),
              type: "success",
              text: `Updated staff to ${updated.name} #${updated.empCode} (${updated.outlet.name}).`,
            });
          }}
        />
      ) : null}

      {/* Master-Only Delete Slip Confirmation */}
      {isMaster && confirmDeleteSlip ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-slip-title"
          onClick={() => {
            if (!deletingSlipId) setConfirmDeleteSlip(null);
          }}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="delete-slip-title" className="text-lg font-bold text-slate-900">
              Delete this slip?
            </h2>
            <p className="mt-1.5 text-sm text-slate-600">
              This will permanently remove the slip from{" "}
              <strong>{formatSlipDate(confirmDeleteSlip.slipDate)}</strong> and
              move the file to Google Drive trash.
            </p>
            <div className="mt-5 flex gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmDeleteSlip(null)}
                disabled={Boolean(deletingSlipId)}
                className="min-h-11 flex-1 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteSlip}
                disabled={Boolean(deletingSlipId)}
                className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-red-600 px-4 text-sm font-bold text-white hover:bg-red-700 disabled:opacity-60"
              >
                {deletingSlipId ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Deleting...</span>
                  </>
                ) : (
                  <span>Delete Slip</span>
                )}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Master-Only Delete Staff Confirmation */}
      {isMaster && confirmDeleteStaff ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-staff-title"
          onClick={() => {
            if (!deletingStaff) setConfirmDeleteStaff(false);
          }}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="delete-staff-title" className="text-lg font-bold text-slate-900">
              Delete {employee.name} #{employee.empCode}?
            </h2>
            <p className="mt-1.5 text-sm text-slate-600">
              This will permanently delete this staff member from{" "}
              <strong>{employee.outlet.name}</strong> along with all{" "}
              <strong>{allSlips.length}</strong> uploaded slip(s) and move their
              Google Drive folder to trash.
            </p>
            <div className="mt-5 flex gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmDeleteStaff(false)}
                disabled={deletingStaff}
                className="min-h-11 flex-1 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteStaff}
                disabled={deletingStaff}
                className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-red-600 px-4 text-sm font-bold text-white hover:bg-red-700 disabled:opacity-60"
              >
                {deletingStaff ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Deleting...</span>
                  </>
                ) : (
                  <span>Delete Staff</span>
                )}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </PortalShell>
  );
}
