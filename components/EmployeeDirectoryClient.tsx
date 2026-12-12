"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronRight,
  FileText,
  MapPin,
  Plus,
  Search,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { apiFetch } from "@/lib/apiClient";
import {
  formatSlipDate,
  type EmployeeSummary,
  type OutletItem,
  type PortalUser,
} from "@/lib/types";
import { PortalShell } from "@/components/PortalShell";
import { AddEmployeeModal } from "@/components/AddEmployeeModal";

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
  const [selectedOutletId, setSelectedOutletId] = useState<string>(
    user.role !== "MASTER" && outlets.length === 1 ? outlets[0].id : "ALL"
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [employees, setEmployees] = useState<EmployeeSummary[]>(initialEmployees);
  const [loading, setLoading] = useState(false);
  const [fetchError, setFetchError] = useState("");
  const [addModalOpen, setAddModalOpen] = useState(openAddInitially);
  const isFirstRender = useRef(true);

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      setFetchError("");
      try {
        const params = new URLSearchParams();
        if (searchQuery.trim()) {
          params.set("search", searchQuery.trim());
        }
        if (selectedOutletId && selectedOutletId !== "ALL") {
          params.set("outletId", selectedOutletId);
        }
        const qs = params.toString();
        const data = await apiFetch<{ employees: EmployeeSummary[] }>(
          `/api/employees${qs ? `?${qs}` : ""}`,
          { signal: controller.signal }
        );
        setEmployees(data.employees);
      } catch (err) {
        if ((err as { name?: string })?.name === "AbortError") {
          return;
        }
        setFetchError("Could not load employees. Pull to refresh or retry.");
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }, 150);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [searchQuery, selectedOutletId]);

  const activeOutletName =
    selectedOutletId !== "ALL"
      ? outlets.find((o) => o.id === selectedOutletId)?.name
      : undefined;

  const showOutletTagOnCards = user.role === "MASTER" || outlets.length > 1;

  return (
    <PortalShell
      user={user}
      activeTab="employees"
      activeOutletLabel={activeOutletName}
      onAddStaffClick={() => setAddModalOpen(true)}
    >
      <div className="mx-auto max-w-4xl space-y-4">
        {/* Title & Primary Action */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
              Employees
            </h1>
            <p className="text-sm text-slate-600">
              Tap an employee to upload or view Salary &amp; Advance slips
            </p>
          </div>

          <button
            type="button"
            onClick={() => setAddModalOpen(true)}
            className="hidden min-h-12 items-center gap-2 rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800 active:bg-slate-950 sm:inline-flex"
          >
            <UserPlus className="h-4 w-4" />
            <span>+ Add Employee</span>
          </button>
        </div>

        {/* Outlet Filter Pills or Outlet Badge */}
        {user.role === "MASTER" || outlets.length > 1 ? (
          <div
            className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1"
            role="tablist"
            aria-label="Filter by outlet"
          >
            <button
              type="button"
              role="tab"
              aria-selected={selectedOutletId === "ALL"}
              onClick={() => setSelectedOutletId("ALL")}
              className={`min-h-11 shrink-0 rounded-full px-4 text-sm font-semibold transition ${
                selectedOutletId === "ALL"
                  ? "bg-slate-900 text-white shadow-xs"
                  : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
              }`}
            >
              All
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
                  className={`min-h-11 shrink-0 rounded-full px-4 text-sm font-semibold transition ${
                    isSelected
                      ? "bg-slate-900 text-white shadow-xs"
                      : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  {outlet.name}
                </button>
              );
            })}
          </div>
        ) : outlets[0] ? (
          <div className="inline-flex min-h-10 items-center gap-2 rounded-full border border-slate-200 bg-white px-3.5 text-sm font-semibold text-slate-700 shadow-2xs">
            <MapPin className="h-4 w-4 text-emerald-600" />
            <span>Outlet: {outlets[0].name}</span>
          </div>
        ) : null}

        {/* Sticky Instant Search Bar */}
        <div className="sticky top-16 z-20 -mx-4 bg-slate-50/95 px-4 py-2 backdrop-blur sm:mx-0 sm:px-0">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-4 h-5 w-5 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by Name or ID (e.g. Manoj or 08)..."
              aria-label="Search employees by name or ID"
              className="min-h-12 w-full rounded-xl border border-slate-300 bg-white pr-11 pl-11 text-base text-slate-900 shadow-xs placeholder:text-slate-400 focus:border-slate-900 focus:ring-2 focus:ring-slate-900/15 focus:outline-none"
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

        {fetchError ? (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800">
            {fetchError}
          </div>
        ) : null}

        {/* Employee Cards List */}
        {loading ? (
          <div className="space-y-2.5" aria-busy="true" aria-label="Loading employees">
            {[1, 2, 3, 4].map((idx) => (
              <div
                key={idx}
                className="flex animate-pulse items-center justify-between rounded-2xl border border-slate-200 bg-white p-4"
              >
                <div className="space-y-2">
                  <div className="h-5 w-44 rounded bg-slate-200" />
                  <div className="h-4 w-56 rounded bg-slate-100" />
                </div>
                <div className="h-6 w-6 rounded bg-slate-100" />
              </div>
            ))}
          </div>
        ) : employees.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
              <Users className="h-6 w-6" />
            </div>
            <h2 className="text-base font-bold text-slate-900">
              {searchQuery.trim()
                ? `No employees match "${searchQuery.trim()}"`
                : "No employees added yet"}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {searchQuery.trim()
                ? "Try searching another name or employee ID, or add a new staff member."
                : "Add your first staff member to start uploading salary and advance slips."}
            </p>
            <button
              type="button"
              onClick={() => setAddModalOpen(true)}
              className="mt-4 inline-flex min-h-12 items-center gap-2 rounded-xl bg-slate-900 px-5 text-sm font-semibold text-white shadow-sm hover:bg-slate-800"
            >
              <UserPlus className="h-4 w-4" />
              <span>+ Add Employee</span>
            </button>
          </div>
        ) : (
          <div className="space-y-2.5">
            {employees.map((emp) => (
              <Link
                key={emp.id}
                href={`/employees/${emp.id}`}
                className="group flex min-h-[78px] items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs transition hover:border-slate-300 hover:shadow-sm active:bg-slate-50"
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="truncate text-base font-bold text-slate-900">
                      {emp.name}
                    </span>
                    <span className="inline-flex items-center rounded-lg bg-slate-900 px-2 py-0.5 text-xs font-bold tracking-wide text-white">
                      #{emp.empCode}
                    </span>
                    {showOutletTagOnCards ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                        <MapPin className="h-3 w-3 text-slate-500" />
                        {emp.outlet.name}
                      </span>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-slate-600">
                    <span className="inline-flex items-center gap-1">
                      <FileText className="h-3.5 w-3.5 text-slate-400" />
                      {emp.totalSlips} {emp.totalSlips === 1 ? "Slip" : "Slips"}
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
            ))}
          </div>
        )}
      </div>

      {/* Floating Action Button on Mobile */}
      <button
        type="button"
        onClick={() => setAddModalOpen(true)}
        aria-label="Add Employee"
        className="fixed right-4 bottom-20 z-20 flex h-14 items-center gap-2 rounded-full bg-slate-900 px-5 text-sm font-bold text-white shadow-lg transition hover:bg-slate-800 active:scale-95 sm:hidden"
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
          router.push(`/employees/${created.id}`);
        }}
      />
    </PortalShell>
  );
}
