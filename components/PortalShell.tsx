"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  FileSpreadsheet,
  LogOut,
  MapPin,
  ShieldCheck,
  UserPlus,
  Users,
  UserCog,
} from "lucide-react";
import type { PortalUser } from "@/lib/types";

interface PortalShellProps {
  user: PortalUser;
  activeTab: "employees" | "users";
  activeOutletLabel?: string;
  onAddStaffClick?: () => void;
  children: React.ReactNode;
}

export function PortalShell({
  user,
  activeTab,
  activeOutletLabel,
  onAddStaffClick,
  children,
}: PortalShellProps) {
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);

  const outletBadgeText =
    activeOutletLabel ||
    (user.role === "MASTER"
      ? "All Outlets"
      : user.outlets.map((o) => o.name).join(", ") || "No Outlet");

  async function handleLogout() {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      router.push("/login");
      router.refresh();
    }
  }

  function handleAddStaff() {
    if (onAddStaffClick) {
      onAddStaffClick();
    } else {
      router.push("/?add=1");
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Sticky Top Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              href="/"
              className="flex items-center gap-2.5 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white shadow-sm">
                <FileSpreadsheet className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-base font-bold tracking-tight text-slate-900">
                  StaffPay Portal
                </p>
                <p className="hidden text-xs text-slate-500 sm:block">
                  Salary &amp; Advance Slips
                </p>
              </div>
            </Link>

            <span className="inline-flex max-w-[160px] items-center gap-1 truncate rounded-full border border-slate-200 bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700 sm:max-w-xs">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-500" />
              <span className="truncate">{outletBadgeText}</span>
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <div className="hidden items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 sm:flex">
              {user.role === "MASTER" ? (
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
              ) : null}
              <div className="text-right leading-tight">
                <p className="text-xs font-semibold text-slate-900">{user.name}</p>
                <p className="text-[11px] text-slate-500">
                  {user.role === "MASTER" ? "Master Admin" : `@${user.username}`}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 shadow-xs transition hover:bg-slate-100 active:bg-slate-200 disabled:opacity-60"
              aria-label="Sign out"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">
                {loggingOut ? "Signing out..." : "Logout"}
              </span>
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto flex max-w-7xl">
        {/* Desktop Left Sidebar */}
        <aside className="hidden md:sticky md:top-16 md:flex md:h-[calc(100vh-4rem)] md:w-64 md:shrink-0 md:flex-col md:justify-between md:border-r md:border-slate-200 md:bg-white md:p-4">
          <nav className="space-y-1.5" aria-label="Main navigation">
            <Link
              href="/"
              className={`flex min-h-12 items-center gap-3 rounded-xl px-3.5 text-sm font-semibold transition ${
                activeTab === "employees"
                  ? "bg-slate-900 text-white shadow-sm"
                  : "text-slate-700 hover:bg-slate-100"
              }`}
            >
              <Users className="h-5 w-5" />
              <span>Employees</span>
            </Link>

            <button
              type="button"
              onClick={handleAddStaff}
              className="flex min-h-12 w-full items-center gap-3 rounded-xl px-3.5 text-left text-sm font-semibold text-slate-700 transition hover:bg-slate-100 active:bg-slate-200"
            >
              <UserPlus className="h-5 w-5 text-emerald-600" />
              <span>Add Staff</span>
            </button>

            {user.role === "MASTER" ? (
              <Link
                href="/users"
                className={`flex min-h-12 items-center gap-3 rounded-xl px-3.5 text-sm font-semibold transition ${
                  activeTab === "users"
                    ? "bg-slate-900 text-white shadow-sm"
                    : "text-slate-700 hover:bg-slate-100"
                }`}
              >
                <UserCog className="h-5 w-5" />
                <span>Users &amp; Access</span>
              </Link>
            ) : null}
          </nav>

          <div className="border-t border-slate-100 pt-3">
            <p className="px-2 text-xs font-medium text-slate-500">
              Private Google Drive Storage
            </p>
            <Link
              href="/privacy"
              className="mt-1 inline-block px-2 text-xs font-semibold text-slate-600 underline-offset-2 hover:text-slate-900 hover:underline"
            >
              Privacy Policy
            </Link>
          </div>
        </aside>

        {/* Main Content */}
        <main className="min-w-0 flex-1 px-4 pt-4 pb-28 sm:px-6 md:py-6">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 px-2 pt-1.5 backdrop-blur md:hidden"
      >
        <div
          className={`mx-auto grid max-w-md gap-1.5 ${
            user.role === "MASTER" ? "grid-cols-3" : "grid-cols-2"
          }`}
        >
          <Link
            href="/"
            className={`flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl px-2 py-1.5 text-xs font-semibold transition ${
              activeTab === "employees"
                ? "bg-slate-900 text-white"
                : "text-slate-600 active:bg-slate-100"
            }`}
          >
            <Users className="h-5 w-5" />
            <span>Employees</span>
          </Link>

          <button
            type="button"
            onClick={handleAddStaff}
            className="flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl bg-emerald-50 px-2 py-1.5 text-xs font-semibold text-emerald-800 transition active:bg-emerald-100"
          >
            <UserPlus className="h-5 w-5 text-emerald-700" />
            <span>Add Staff</span>
          </button>

          {user.role === "MASTER" ? (
            <Link
              href="/users"
              className={`flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl px-2 py-1.5 text-xs font-semibold transition ${
                activeTab === "users"
                  ? "bg-slate-900 text-white"
                  : "text-slate-600 active:bg-slate-100"
              }`}
            >
              <UserCog className="h-5 w-5" />
              <span>Users</span>
            </Link>
          ) : null}
        </div>
      </nav>
    </div>
  );
}
