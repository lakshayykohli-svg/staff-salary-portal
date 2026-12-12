"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronRight,
  FileText,
  Loader2,
  MapPin,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { apiFetch, ApiError } from "@/lib/apiClient";
import {
  formatSlipDate,
  type EmployeeSummary,
  type OutletItem,
  type PortalUser,
} from "@/lib/types";
import { PortalShell } from "@/components/PortalShell";
import { Toast, type ToastMessage } from "@/components/Toast";
import { AddEmployeeModal } from "@/components/AddEmployeeModal";
import { EditEmployeeModal } from "@/components/EditEmployeeModal";

interface EmployeeDirectoryClientProps {
  user: PortalUser;
  outlets: OutletItem[];
  initialEmployees: EmployeeSummary[];
  openAddInitially?: boolean;
}

export function EmployeeDirectoryClient({
  user,
  outlets,
  initialEmployees,
  openAddInitially = false,
}: EmployeeDirectoryClientProps) {
  const router = useRouter();
  const isMaster = user.role === "MASTER";

  const [selectedOutletId, setSelectedOutletId] = useState<string>(
    !isMaster && outlets.length === 1 ? outlets[0].id : "ALL"
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [allEmployees, setAllEmployees] =
    useState<EmployeeSummary[]>(initialEmployees);
  const [refreshing, setRefreshing] = useState(false);
  const [addModalOpen, setAddModalOpen] = useState(openAddInitially);
  const [editingEmployee, setEditingEmployee] =
    useState<EmployeeSummary | null>(null);
  const [deletingEmployee, setDeletingEmployee] =
    useState<EmployeeSummary | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  useEffect(() => {
    setAllEmployees(initialEmployees);
  }, [initialEmployees]);

  useEffect(() => {
    const controller = new AbortController();
    apiFetch<{ employees: EmployeeSummary[] }>("/api/employees", {
      signal: controller.signal,
    })
      .then((data) => {
        setAllEmployees(data.employees);
      })
      .catch(() => {
        // Ignore silent background sync errors/aborts; initialEmployees is already rendered.
      });
    return () => controller.abort();
  }, []);

  async function handleManualRefresh() {
    if (refreshing) return;
    setRefreshing(true);
    try {
      const data = await apiFetch<{ employees: EmployeeSummary[] }>(
        "/api/employees"
      );
      setAllEmployees(data.employees);
    } finally {
      setRefreshing(false);
    }
  }

  async function handleConfirmDeleteEmployee() {
    if (!deletingEmployee || deleteBusy) return;
    const target = deletingEmployee;
    setDeleteBusy(true);
    try {
      await apiFetch<{ ok: boolean }>(`/api/employees/${target.id}`, {
        method: "DELETE",
      });
      setAllEmployees((prev) => prev.filter((e) => e.id !== target.id));
      setDeletingEmployee(null);
      setToast({
        id: Date.now(),
        type: "success",
        text: `Deleted ${target.name} #${target.empCode} and moved Drive files to trash.`,
      });
    } catch (err) {
      setToast({
        id: Date.now(),
        type: "error",
        text:
          err instanceof ApiError
            ? err.message
            : "Failed to delete staff member.",
      });
    } finally {
      setDeleteBusy(false);
    }
  }

  const filteredEmployees = useMemo(() => {
    const tokens = searchQuery
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .map((t) => t.replace(/^#+/, "").trim())
      .filter(Boolean);

    return allEmployees.filter((emp) => {
      if (selectedOutletId !== "ALL" && emp.outletId !== selectedOutletId) {
        return false;
      }
      if (tokens.length === 0) {
        return true;
      }
      const nameLower = emp.name.toLowerCase();
      const codeLower = emp.empCode.toLowerCase();
      return tokens.every(
        (token) => nameLower.includes(token) || codeLower.includes(token)
      );
    });
  }, [allEmployees, selectedOutletId, searchQuery]);

  const activeOutletName =
    selectedOutletId !== "ALL"
      ? outlets.find((o) => o.id === selectedOutletId)?.name
      : undefined;

  const showOutletTagOnCards = isMaster || outlets.length > 1;

  return (
    <PortalShell
      user={user}
      activeTab="employees"
      pageTitle="Staff Directory"
      activeOutletLabel={activeOutletName}
      onAddStaffClick={() => setAddModalOpen(true)}
    >
      <Toast toast={toast} onDismiss={() => setToast(null)} />

      <div className="mx-auto max-w-4xl space-y-4">
        {/* Title & Primary Action */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">
              Staff Salary &amp; Advance Slips
            </h1>
            <p className="text-sm text-slate-600">
              Select a staff member to upload or view slips
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleManualRefresh}
              disabled={refreshing}
              aria-label="Refresh employee list"
              className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 shadow-xs transition hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50"
            >
              <RefreshCw
                className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
              />
            </button>

            <button
              type="button"
              onClick={() => setAddModalOpen(true)}
              className="hidden min-h-11 items-center gap-2 rounded-xl bg-[#00A878] px-4 text-sm font-bold text-white shadow-sm transition hover:bg-[#00946a] active:bg-[#007f5a] sm:inline-flex"
            >
              <UserPlus className="h-4 w-4" />
              <span>+ Add Staff</span>
            </button>
          </div>
        </div>

        {/* SRDC-Styled SELECT OUTLET Section */}
        {isMaster || outlets.length > 1 ? (
          <section
            aria-label="Select outlet"
            className="rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-xs sm:p-4"
          >
            <p className="mb-2.5 text-xs font-extrabold tracking-wider text-slate-500 uppercase">
              Select Outlet
            </p>
            <div
              className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5"
              role="tablist"
              aria-label="Filter by outlet"
            >
              <button
                type="button"
                role="tab"
                aria-selected={selectedOutletId === "ALL"}
                onClick={() => setSelectedOutletId("ALL")}
                className={`min-h-12 rounded-xl px-3 text-xs font-extrabold tracking-wide uppercase transition sm:text-sm ${
                  selectedOutletId === "ALL"
                    ? "bg-[#E10600] text-white shadow-md ring-2 ring-[#E10600]/25"
                    : "border border-red-200 bg-red-50/70 text-slate-900 hover:bg-red-100"
                }`}
              >
                ALL ({allEmployees.length})
              </button>

              {outlets.map((outlet) => {
                const isSelected = selectedOutletId === outlet.id;
                return (
                  <button
                    key={outlet.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => setSelectedOutletId(outlet.id)}
                    className={`min-h-12 rounded-xl px-3 text-xs font-extrabold tracking-wide uppercase transition sm:text-sm ${
                      isSelected
                        ? "bg-[#E10600] text-white shadow-md ring-2 ring-[#E10600]/25"
                        : "border border-red-200 bg-red-50/70 text-slate-900 hover:bg-red-100"
                    }`}
                  >
                    {outlet.name}
                  </button>
                );
              })}
            </div>
          </section>
        ) : outlets[0] ? (
          <div className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-red-200 bg-white px-3.5 text-sm font-bold text-slate-800 shadow-2xs">
            <MapPin className="h-4 w-4 text-[#E10600]" />
            <span>Outlet: {outlets[0].name}</span>
          </div>
        ) : null}

        {/* Sticky Instant Search Bar */}
        <div className="sticky top-[4.125rem] z-20 -mx-4 bg-[#eef2f6]/95 px-4 py-2 backdrop-blur sm:mx-0 sm:px-0">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-4 h-5 w-5 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by Name or ID (e.g. Manoj or 08)..."
              aria-label="Search employees by name or ID"
              className="min-h-12 w-full rounded-xl border border-slate-300 bg-white pr-11 pl-11 text-base text-slate-900 shadow-xs placeholder:text-slate-400 focus:border-[#E10600] focus:ring-2 focus:ring-[#E10600]/15 focus:outline-none"
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Clear search"
                className="absolute top-1/2 right-2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            ) : null}
          </div>
        </div>

        {/* Employee Cards List */}
        {filteredEmployees.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center shadow-2xs">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50 text-[#E10600]">
              <Users className="h-6 w-6" />
            </div>
            <h2 className="text-base font-bold text-slate-900">
              {searchQuery.trim()
                ? `No staff match "${searchQuery.trim()}"`
                : "No staff added yet"}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {searchQuery.trim()
                ? "Try searching another name or employee ID, or add a new staff member."
                : "Add your first staff member to start uploading salary and advance slips."}
            </p>
            <button
              type="button"
              onClick={() => setAddModalOpen(true)}
              className="mt-4 inline-flex min-h-12 items-center gap-2 rounded-xl bg-[#00A878] px-5 text-sm font-bold text-white shadow-sm hover:bg-[#00946a]"
            >
              <UserPlus className="h-4 w-4" />
              <span>+ Add Staff</span>
            </button>
          </div>
        ) : (
          <div className="space-y-2.5">
            {filteredEmployees.map((emp) => (
              <div
                key={emp.id}
                className="group flex min-h-[78px] items-center justify-between gap-2 rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-xs transition hover:border-slate-300 hover:shadow-sm sm:p-4"
              >
                <Link
                  href={`/employees/${emp.id}`}
                  className="flex min-w-0 flex-1 items-center justify-between gap-3"
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-base font-bold text-slate-900">
                        {emp.name}
                      </span>
                      <span className="inline-flex items-center rounded-lg bg-[#0d0f12] px-2 py-0.5 text-xs font-bold tracking-wide text-white">
                        #{emp.empCode}
                      </span>
                      {showOutletTagOnCards ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2.5 py-0.5 text-xs font-bold text-[#c20500]">
                          <MapPin className="h-3 w-3" />
                          {emp.outlet.name}
                        </span>
                      ) : null}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-slate-600">
                      <span className="inline-flex items-center gap-1">
                        <FileText className="h-3.5 w-3.5 text-slate-400" />
                        {emp.totalSlips}{" "}
                        {emp.totalSlips === 1 ? "Slip" : "Slips"}
                      </span>
                      {emp.latestSlipDate ? (
                        <span>Last: {formatSlipDate(emp.latestSlipDate)}</span>
                      ) : (
                        <span className="text-slate-400">No slips yet</span>
                      )}
                      {emp.salaryCount > 0 ? (
                        <span className="rounded bg-emerald-50 px-1.5 py-0.5 font-semibold text-emerald-700">
                          {emp.salaryCount} Salary
                        </span>
                      ) : null}
                      {emp.advanceCount > 0 ? (
                        <span className="rounded bg-amber-50 px-1.5 py-0.5 font-semibold text-amber-700">
                          {emp.advanceCount} Advance
                        </span>
                      ) : null}
                    </div>
                  </div>

                  <ChevronRight className="h-5 w-5 shrink-0 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-slate-700" />
                </Link>

                {/* Master-Only Staff Edit & Delete Actions */}
                {isMaster ? (
                  <div className="flex shrink-0 items-center gap-1.5 border-l border-slate-100 pl-2">
                    <button
                      type="button"
                      onClick={() => setEditingEmployee(emp)}
                      aria-label={`Edit ${emp.name}`}
                      title="Edit staff name / ID"
                      className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeletingEmployee(emp)}
                      aria-label={`Delete ${emp.name}`}
                      title="Delete staff completely"
                      className="flex h-10 w-10 items-center justify-center rounded-xl border border-red-200 bg-red-50 text-red-600 hover:bg-red-100"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Floating Action Button on Mobile */}
      <button
        type="button"
        onClick={() => setAddModalOpen(true)}
        aria-label="Add Staff"
        className="fixed right-4 bottom-20 z-20 flex h-14 items-center gap-2 rounded-full bg-[#00A878] px-5 text-sm font-bold text-white shadow-lg transition hover:bg-[#00946a] active:scale-95 sm:hidden"
      >
        <Plus className="h-5 w-5" />
        <span>Add Staff</span>
      </button>

      <AddEmployeeModal
        open={addModalOpen}
        outlets={outlets}
        defaultOutletId={selectedOutletId}
        onClose={() => setAddModalOpen(false)}
        onCreated={(created) => {
          setAddModalOpen(false);
          setAllEmployees((prev) =>
            [...prev, created].sort(
              (a, b) =>
                a.name.localeCompare(b.name) ||
                a.empCode.localeCompare(b.empCode)
            )
          );
          router.push(`/employees/${created.id}`);
        }}
      />

      {/* Master-Only Edit Staff Modal */}
      {isMaster ? (
        <EditEmployeeModal
          open={Boolean(editingEmployee)}
          employee={
            editingEmployee
              ? {
                  id: editingEmployee.id,
                  name: editingEmployee.name,
                  empCode: editingEmployee.empCode,
                  outletName: editingEmployee.outlet.name,
                }
              : null
          }
          onClose={() => setEditingEmployee(null)}
          onUpdated={(updated) => {
            setAllEmployees((prev) =>
              prev
                .map((e) =>
                  e.id === updated.id
                    ? { ...e, name: updated.name, empCode: updated.empCode }
                    : e
                )
                .sort(
                  (a, b) =>
                    a.name.localeCompare(b.name) ||
                    a.empCode.localeCompare(b.empCode)
                )
            );
            setEditingEmployee(null);
            setToast({
              id: Date.now(),
              type: "success",
              text: `Updated staff to ${updated.name} #${updated.empCode}.`,
            });
          }}
        />
      ) : null}

      {/* Master-Only Delete Staff Confirmation */}
      {isMaster && deletingEmployee ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-staff-dir-title"
          onClick={() => {
            if (!deleteBusy) setDeletingEmployee(null);
          }}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h2
              id="delete-staff-dir-title"
              className="text-lg font-bold text-slate-900"
            >
              Delete {deletingEmployee.name} #{deletingEmployee.empCode}?
            </h2>
            <p className="mt-1.5 text-sm text-slate-600">
              This will permanently delete this staff member from{" "}
              <strong>{deletingEmployee.outlet.name}</strong> along with all{" "}
              <strong>{deletingEmployee.totalSlips}</strong> uploaded slip(s) and
              move their Google Drive folder to trash.
            </p>
            <div className="mt-5 flex gap-2.5">
              <button
                type="button"
                onClick={() => setDeletingEmployee(null)}
                disabled={deleteBusy}
                className="min-h-11 flex-1 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteEmployee}
                disabled={deleteBusy}
                className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-red-600 px-4 text-sm font-bold text-white hover:bg-red-700 disabled:opacity-60"
              >
                {deleteBusy ? (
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
