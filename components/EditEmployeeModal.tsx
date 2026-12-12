"use client";

import { useEffect, useState, type FormEvent } from "react";
import { AlertCircle, Loader2, Pencil, X } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/apiClient";
import type { OutletItem } from "@/lib/types";

interface EditEmployeeModalProps {
  open: boolean;
  outlets: OutletItem[];
  employee: {
    id: string;
    name: string;
    empCode: string;
    outletId: string;
    outletName: string;
  } | null;
  onClose: () => void;
  onUpdated: (updated: {
    id: string;
    name: string;
    empCode: string;
    outletId: string;
    outlet: OutletItem;
  }) => void;
}

export function EditEmployeeModal({
  open,
  outlets,
  employee,
  onClose,
  onUpdated,
}: EditEmployeeModalProps) {
  const [outletId, setOutletId] = useState("");
  const [name, setName] = useState("");
  const [empCode, setEmpCode] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open || !employee) return;
    setOutletId(employee.outletId);
    setName(employee.name);
    setEmpCode(employee.empCode);
    setError("");
    setSaving(false);
  }, [open, employee]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !saving) onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, saving, onClose]);

  if (!open || !employee) return null;

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (saving || !employee) return;

    setError("");
    const trimmedName = name.trim();
    const trimmedCode = empCode.trim();

    if (!outletId) {
      setError("Please select an outlet.");
      return;
    }

    if (!trimmedName || !trimmedCode) {
      setError("Staff name and Employee ID are required.");
      return;
    }

    setSaving(true);
    try {
      const data = await apiFetch<{
        employee: {
          id: string;
          name: string;
          empCode: string;
          outletId: string;
          outlet: OutletItem;
        };
      }>(`/api/employees/${employee.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          outletId,
          name: trimmedName,
          empCode: trimmedCode,
        }),
      });
      onUpdated(data.employee);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Failed to update staff details."
      );
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-[1px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-staff-title"
      onClick={() => {
        if (!saving) onClose();
      }}
    >
      <div
        className="w-full max-w-md rounded-t-2xl bg-white p-5 shadow-2xl sm:rounded-2xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E10600]/10 text-[#E10600]">
              <Pencil className="h-5 w-5" />
            </span>
            <div>
              <h2
                id="edit-staff-title"
                className="text-lg font-bold text-slate-900"
              >
                Edit Staff Details
              </h2>
              <p className="text-xs text-slate-500">
                Update name, ID, or transfer outlet
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Close modal"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {error ? (
          <div
            role="alert"
            className="mb-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-800"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
            <span>{error}</span>
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="edit-staff-outlet"
              className="mb-1.5 block text-sm font-semibold text-slate-800"
            >
              Outlet
            </label>
            <select
              id="edit-staff-outlet"
              value={outletId}
              onChange={(e) => setOutletId(e.target.value)}
              className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-base font-medium text-slate-900 focus:border-[#E10600] focus:ring-2 focus:ring-[#E10600]/15 focus:outline-none"
              required
            >
              {outlets.map((outlet) => (
                <option key={outlet.id} value={outlet.id}>
                  {outlet.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="edit-staff-name"
              className="mb-1.5 block text-sm font-semibold text-slate-800"
            >
              Staff Name
            </label>
            <input
              id="edit-staff-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 focus:border-[#E10600] focus:ring-2 focus:ring-[#E10600]/15 focus:outline-none"
              autoFocus
              required
            />
          </div>

          <div>
            <label
              htmlFor="edit-staff-code"
              className="mb-1.5 block text-sm font-semibold text-slate-800"
            >
              Employee ID
            </label>
            <input
              id="edit-staff-code"
              type="text"
              value={empCode}
              onChange={(e) => setEmpCode(e.target.value)}
              className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 focus:border-[#E10600] focus:ring-2 focus:ring-[#E10600]/15 focus:outline-none"
              required
            />
          </div>

          <div className="flex gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="min-h-12 flex-1 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-[#E10600] px-4 text-sm font-bold text-white shadow-sm hover:bg-[#C20500] disabled:opacity-60"
            >
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <span>Save Changes</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
