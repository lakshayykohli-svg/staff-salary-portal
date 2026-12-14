"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  LogOut,
  MapPin,
  ShieldCheck,
  UserPlus,
  Users,
  UserCog,
} from "lucide-react";
import type { PortalUser } from "@/lib/types";
import { LiveClock } from "@/components/LiveClock";

interface PortalShellProps {
  user: PortalUser;
  activeTab: "employees" | "users";
  activeOutletLabel?: string;
  pageTitle?: string;
  onAddStaffClick?: () => void;
  children: React.ReactNode;
}

export function PortalShell({
  user,
  activeTab,
  activeOutletLabel,
  pageTitle,
  onAddStaffClick,
  children,
}: PortalShellProps) {
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);

  const displayName = user.name?.trim() || user.username;
  const firstWord = displayName.split(/\s+/)[0] || user.username;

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
    <div className="min-h-screen bg-[#eef2f6] text-slate-900">
      {/* Obsidian Top Bar (SRDC Brand Header) */}
      <header className="sticky top-0 z-30 border-b-2 border-[#E10600] bg-[#0d0f12] text-white shadow-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2.5 px-3.5 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <Link
              href="/"
              className="flex shrink-0 items-center gap-2.5 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/srdc-logo.png"
                alt="SRDC Logo"
                className="h-10 w-auto rounded-lg bg-white/5 object-contain shadow-xs"
              />
              <div className="hidden min-w-0 sm:block">
                <p className="truncate text-sm font-extrabold tracking-wide text-white">
                  SRDC STAFF PORTAL
                </p>
                <p className="text-[11px] font-medium text-slate-400">
                  Sita Ram Diwan Chand &bull; Since 1955
                </p>
              </div>
            </Link>

            <LiveClock />

            <span className="hidden max-w-[160px] items-center gap-1 truncate rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-xs font-semibold text-slate-200 md:inline-flex">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
              <span className="truncate">{outletBadgeText}</span>
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <div className="hidden items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 sm:flex">
              {user.role === "MASTER" ? (
                <ShieldCheck className="h-4 w-4 text-emerald-400" />
              ) : null}
              <div className="text-right leading-tight">
                <p className="text-xs font-bold text-white">
                  Hi, {firstWord}
                </p>
                <p className="text-[11px] text-slate-300">
                  ID: {user.username}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg bg-[#E10600] px-3 text-xs font-extrabold tracking-wide text-white uppercase shadow-sm transition hover:bg-[#c20500] active:bg-[#a60400] disabled:opacity-60 sm:px-3.5"
              aria-label="Sign out"
            >
              <LogOut className="h-4 w-4" />
              <span>{loggingOut ? "..." : "Logout"}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Clean White Panel Subheader with Personalized Greeting + Active User ID */}
      <div className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2.5 sm:px-6">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-600 sm:text-sm">
            <span className="inline-block h-2 w-2 rounded-full bg-[#E10600]" />
            <span className="font-extrabold text-slate-900">
              Hi, {displayName}
            </span>
            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-700 ring-1 ring-slate-200">
              ID: {user.username}
            </span>
            {pageTitle ? (
              <>
                <span className="hidden text-slate-300 sm:inline">&bull;</span>
                <span className="hidden font-semibold text-slate-600 sm:inline">
                  {pageTitle}
                </span>
              </>
            ) : null}
          </div>

          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700 md:hidden">
            <MapPin className="h-3 w-3 text-[#E10600]" />
            {outletBadgeText}
          </span>
        </div>
      </div>

      <div className="mx-auto flex max-w-7xl">
        {/* Desktop Left Sidebar */}
        <aside className="hidden md:sticky md:top-[4.125rem] md:flex md:h-[calc(100vh-4.125rem)] md:w-64 md:shrink-0 md:flex-col md:justify-between md:border-r md:border-slate-200 md:bg-white md:p-4">
          <nav className="space-y-1.5" aria-label="Main navigation">
            <Link
              href="/"
              className={`flex min-h-12 items-center gap-3 rounded-xl px-3.5 text-sm font-bold transition ${
                activeTab === "employees"
                  ? "bg-[#E10600] text-white shadow-sm"
                  : "text-slate-700 hover:bg-slate-100"
              }`}
            >
              <Users className="h-5 w-5" />
              <span>Employees</span>
            </Link>

            <button
              type="button"
              onClick={handleAddStaff}
              className="flex min-h-12 w-full items-center gap-3 rounded-xl px-3.5 text-left text-sm font-bold text-slate-700 transition hover:bg-slate-100 active:bg-slate-200"
            >
              <UserPlus className="h-5 w-5 text-emerald-600" />
              <span>Add Staff</span>
            </button>

            {user.role === "MASTER" ? (
              <Link
                href="/users"
                className={`flex min-h-12 items-center gap-3 rounded-xl px-3.5 text-sm font-bold transition ${
                  activeTab === "users"
                    ? "bg-[#E10600] text-white shadow-sm"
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
            className={`flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl px-2 py-1.5 text-xs font-bold transition ${
              activeTab === "employees"
                ? "bg-[#E10600] text-white shadow-xs"
                : "text-slate-600 active:bg-slate-100"
            }`}
          >
            <Users className="h-5 w-5" />
            <span>Employees</span>
          </Link>

          <button
            type="button"
            onClick={handleAddStaff}
            className="flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl bg-emerald-50 px-2 py-1.5 text-xs font-bold text-emerald-800 transition active:bg-emerald-100"
          >
            <UserPlus className="h-5 w-5 text-emerald-700" />
            <span>Add Staff</span>
          </button>

          {user.role === "MASTER" ? (
            <Link
              href="/users"
              className={`flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl px-2 py-1.5 text-xs font-bold transition ${
                activeTab === "users"
                  ? "bg-[#E10600] text-white shadow-xs"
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
