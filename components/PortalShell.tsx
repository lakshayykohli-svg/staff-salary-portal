"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Clock,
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
  pageTitle?: string;
  onAddStaffClick?: () => void;
  children: React.ReactNode;
}

function formatIstClock(date: Date): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(date);

  const map = new Map(parts.map((p) => [p.type, p.value]));
  return `${map.get("day")}-${map.get("month")}-${map.get("year")} ${map.get("hour")}:${map.get("minute")}:${map.get("second")}`;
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
  const [clockText, setClockText] = useState<string>("");

  useEffect(() => {
    setClockText(formatIstClock(new Date()));
    const timer = setInterval(() => {
      setClockText(formatIstClock(new Date()));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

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

            {/* Live IST Date & Time Pill */}
            <div
              suppressHydrationWarning
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/10 px-2.5 py-1 text-xs font-semibold tabular-nums text-slate-100"
            >
              <Clock className="h-3.5 w-3.5 text-[#ff4d47]" />
              <span>{clockText || "--"}</span>
            </div>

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
                <p className="text-xs font-semibold text-white">{user.name}</p>
                <p className="text-[11px] text-slate-400">
                  {user.role === "MASTER" ? "Master Admin" : `@${user.username}`}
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

      {/* Clean White Panel Subheader */}
      <div className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-600 sm:text-sm">
            <span className="inline-block h-2 w-2 rounded-full bg-[#E10600]" />
            <span className="font-bold text-slate-900">
              {pageTitle || (activeTab === "users" ? "Users & Access" : "Staff Slips")}
            </span>
            <span className="text-slate-400">/</span>
            <span className="italic text-slate-500">
              {user.role === "MASTER" ? "Master Panel" : "Outlet User Panel"}
            </span>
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
