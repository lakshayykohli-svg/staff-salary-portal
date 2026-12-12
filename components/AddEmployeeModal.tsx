"use client";

import { useEffect, useState, type FormEvent } from "react";
import { AlertCircle, Loader2, MapPin, UserPlus, X } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/apiClient";
import type { EmployeeSummary, OutletItem } from "@/lib/types";

interface AddEmployeeModalProps {
  open: boolean;
  outlets: OutletItem[];
  defaultOutletId?: string;
  onClose: () => void;
  onCreated: (employee: EmployeeSummary) => void;
}

export function AddEmployeeModal({
  open,
  outlets,
  defaultOutletId,
  onClose,
  onCreated,
}: AddEmployeeModalProps) {
  const [outletId, setOutletId] = useState("");
  const [name, setName] = useState("");
  const [empCode, setEmpCode] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError("");
    setName("");
    setEmpCode("");
    const preferred =
      defaultOutletId && defaultOutletId !== "ALL"
        ? defaultOutletId
        : outlets[0]?.id ?? "";
    setOutletId(preferred);
  }, [open, defaultOutletId, outlets]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !submitting) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, submitting, onClose]);

  if (!open) return null;

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submitting) return;

    setError("");
    const trimmedName = name.trim();
    const trimmedCode = empCode.trim();

    if (!outletId) {
      setError("Please select an outlet.");
      return;
    }
    if (!trimmedName || !trimmedCode) {
      setError("Please enter both Employee Name and Employee ID.");
      return;
    }

    setSubmitting(true);
    try {
      const data = await apiFetch<{ employee: EmployeeSummary }>("/api/employees", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          outletId,
          name: trimmedName,
          empCode: trimmedCode,
        }),
      });
      onCreated(data.employee);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Failed to add employee. Please try again."
      );
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 backdrop-blur-[1px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-employee-title"
      onClick={() => {
        if (!submitting) onClose();
      }}
    >
      <div
        className="w-full max-w-md rounded-t-2xl bg-white p-5 shadow-xl sm:rounded-2xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
              <UserPlus className="h-5 w-5" />
            </span>
            <div>
              <h2
                id="add-employee-title"
                className="text-lg font-bold text-slate-900"
              >
                Add New Employee
              </h2>
              <p className="text-xs text-slate-500">
                Opens profile immediately to upload slips
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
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
              htmlFor="employee-outlet"
              className="mb-1.5 block text-sm font-semibold text-slate-800"
            >
              Outlet
            </label>
            {outlets.length === 1 ? (
              <div className="flex min-h-12 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-semibold text-slate-800">
                <MapPin className="h-4 w-4 text-slate-500" />
                <span>{outlets[0].name}</span>
              </div>
            ) : (
              <select
                id="employee-outlet"
                value={outletId}
                onChange={(e) => setOutletId(e.target.value)}
                className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-base font-medium text-slate-900 focus:border-slate-900 focus:ring-2 focus:ring-slate-900/15 focus:outline-none"
                required
              >
                <option value="" disabled>
                  Select outlet...
                </option>
                {outlets.map((outlet) => (
                  <option key={outlet.id} value={outlet.id}>
                    {outlet.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div>
            <label
              htmlFor="employee-name"
              className="mb-1.5 block text-sm font-semibold text-slate-800"
            >
              Employee Name
            </label>
            <input
              id="employee-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Manoj"
              className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:ring-2 focus:ring-slate-900/15 focus:outline-none"
              autoFocus
              required
            />
          </div>

          <div>
            <label
              htmlFor="employee-code"
              className="mb-1.5 block text-sm font-semibold text-slate-800"
            >
              Employee ID
            </label>
            <input
              id="employee-code"
              type="text"
              value={empCode}
              onChange={(e) => setEmpCode(e.target.value)}
              placeholder="e.g. 08 or EMP-12"
              className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:ring-2 focus:ring-slate-900/15 focus:outline-none"
              required
            />
          </div>

          <div className="flex gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="min-h-12 flex-1 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 active:bg-slate-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white shadow-sm hover:bg-slate-800 active:bg-slate-950 disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Creating...</span>
                </>
              ) : (
                <span>Create &amp; Open</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
