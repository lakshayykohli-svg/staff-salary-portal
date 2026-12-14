"use client";

import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import {
  Copy,
  Edit3,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  MapPin,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  UserX,
  X,
} from "lucide-react";
import { apiFetch, ApiError } from "@/lib/apiClient";
import type { ManagedUserItem, OutletItem, PortalUser } from "@/lib/types";
import { PortalShell } from "@/components/PortalShell";
import { Toast, type ToastMessage } from "@/components/Toast";

const UserFormModal = dynamic(
  () => import("@/components/UserFormModal").then((m) => m.UserFormModal),
  { ssr: false }
);

interface UsersClientProps {
  currentUser: PortalUser;
  outlets: OutletItem[];
  initialUsers: ManagedUserItem[];
}

export function UsersClient({
  currentUser,
  outlets,
  initialUsers,
}: UsersClientProps) {
  const [users, setUsers] = useState<ManagedUserItem[]>(initialUsers);
  const [searchQuery, setSearchQuery] = useState("");
  const [visiblePasswordIds, setVisiblePasswordIds] = useState<
    Record<string, boolean>
  >({});
  const [formOpen, setFormOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<ManagedUserItem | null>(null);
  const [confirmToggleUser, setConfirmToggleUser] =
    useState<ManagedUserItem | null>(null);
  const [confirmDeleteUser, setConfirmDeleteUser] =
    useState<ManagedUserItem | null>(null);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const filteredUsers = useMemo(() => {
    const tokens = searchQuery
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);

    if (tokens.length === 0) return users;

    return users.filter((u) => {
      const searchable = [
        u.username,
        u.name,
        u.role === "MASTER" ? "master admin all outlets" : "outlet user",
        ...u.outlets.map((o) => o.name),
      ]
        .join(" ")
        .toLowerCase();

      return tokens.every((token) => searchable.includes(token));
    });
  }, [users, searchQuery]);

  function openCreateModal() {
    setEditingUser(null);
    setFormOpen(true);
  }

  function openEditModal(target: ManagedUserItem) {
    setEditingUser(target);
    setFormOpen(true);
  }

  function togglePasswordVisibility(userId: string) {
    setVisiblePasswordIds((prev) => ({
      ...prev,
      [userId]: !prev[userId],
    }));
  }

  async function copyText(label: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setToast({
        id: Date.now(),
        type: "success",
        text: `Copied ${label}.`,
      });
    } catch {
      // Ignore clipboard failures on restricted contexts
    }
  }

  async function handleConfirmToggleAccess() {
    if (!confirmToggleUser || actionLoadingId) return;
    const target = confirmToggleUser;
    const nextActive = !target.isActive;
    setActionLoadingId(target.id);
    try {
      const data = await apiFetch<{ user: ManagedUserItem }>(
        `/api/users/${target.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ isActive: nextActive }),
        }
      );
      setUsers((prev) =>
        prev.map((u) => (u.id === data.user.id ? data.user : u))
      );
      setConfirmToggleUser(null);
      setToast({
        id: Date.now(),
        type: "success",
        text: nextActive
          ? `Restored access for ${target.username}.`
          : `Revoked access for ${target.username}. Active session terminated.`,
      });
    } catch (err) {
      setToast({
        id: Date.now(),
        type: "error",
        text:
          err instanceof ApiError
            ? err.message
            : "Failed to update user status.",
      });
    } finally {
      setActionLoadingId(null);
    }
  }

  async function handleConfirmDeleteUser() {
    if (!confirmDeleteUser || actionLoadingId) return;
    const target = confirmDeleteUser;
    setActionLoadingId(target.id);
    try {
      await apiFetch<{ ok: boolean }>(`/api/users/${target.id}`, {
        method: "DELETE",
      });
      setUsers((prev) => prev.filter((u) => u.id !== target.id));
      setConfirmDeleteUser(null);
      setToast({
        id: Date.now(),
        type: "success",
        text: `Deleted user ${target.username}.`,
      });
    } catch (err) {
      setToast({
        id: Date.now(),
        type: "error",
        text:
          err instanceof ApiError ? err.message : "Failed to delete user.",
      });
    } finally {
      setActionLoadingId(null);
    }
  }

  return (
    <PortalShell
      user={currentUser}
      activeTab="users"
      pageTitle="Users & Credentials"
    >
      <Toast toast={toast} onDismiss={() => setToast(null)} />

      <div className="mx-auto max-w-4xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
              Users &amp; Access Control
            </h1>
            <p className="text-sm text-slate-600">
              View or edit usernames, passwords, outlets, and revoke access
            </p>
          </div>

          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-[#E10600] px-4 text-sm font-bold text-white shadow-sm hover:bg-[#c20500] active:bg-[#a60400]"
          >
            <UserPlus className="h-4 w-4" />
            <span>+ Create New User</span>
          </button>
        </div>

        {/* Sticky Search Bar for Users */}
        <div className="sticky top-[4.125rem] z-20 -mx-4 bg-[#eef2f6]/95 px-4 py-2 backdrop-blur sm:mx-0 sm:px-0">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-4 h-5 w-5 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search users by username or outlet (e.g. manoj or Pitampura)..."
              aria-label="Search users by username or outlet"
              className="min-h-12 w-full rounded-xl border border-slate-300 bg-white pr-11 pl-11 text-base text-slate-900 shadow-xs placeholder:text-slate-400 focus:border-[#E10600] focus:ring-2 focus:ring-[#E10600]/15 focus:outline-none"
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Clear user search"
                className="absolute top-1/2 right-2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            ) : null}
          </div>
        </div>

        {filteredUsers.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center shadow-2xs">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50 text-[#E10600]">
              <Users className="h-6 w-6" />
            </div>
            <h2 className="text-base font-bold text-slate-900">
              No users match &ldquo;{searchQuery.trim()}&rdquo;
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Try searching a different username or outlet name.
            </p>
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Clear Search
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredUsers.map((u) => {
              const isMaster = u.role === "MASTER";
              const isSelf = u.id === currentUser.id;
              const showPwd = Boolean(visiblePasswordIds[u.id]);

              return (
                <div
                  key={u.id}
                  className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-5"
                >
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 flex-1 space-y-2.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-base font-extrabold text-slate-900">
                          {u.username}
                        </h2>

                        {isMaster ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#0d0f12] px-2.5 py-0.5 text-xs font-bold text-white">
                            <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                            Master Admin
                          </span>
                        ) : null}

                        {u.isActive ? (
                          <span className="inline-flex items-center rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
                            Active
                          </span>
                        ) : (
                          <span className="inline-flex items-center rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-bold text-red-800">
                            Access Revoked
                          </span>
                        )}
                      </div>

                      {/* Username & Viewable Password Row */}
                      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
                        <span className="font-semibold text-slate-500">
                          Username:
                        </span>
                        <code className="font-bold text-slate-900">
                          {u.username}
                        </code>
                        <button
                          type="button"
                          onClick={() => void copyText("username", u.username)}
                          aria-label={`Copy username ${u.username}`}
                          className="rounded p-1 text-slate-500 hover:bg-slate-200 hover:text-slate-900"
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </button>

                        <span className="mx-1 text-slate-300">|</span>

                        <KeyRound className="h-3.5 w-3.5 text-slate-500" />
                        <span className="font-semibold text-slate-500">
                          Password:
                        </span>
                        {u.viewablePassword ? (
                          <>
                            <code className="font-bold text-slate-900">
                              {showPwd ? u.viewablePassword : "••••••••"}
                            </code>
                            <button
                              type="button"
                              onClick={() => togglePasswordVisibility(u.id)}
                              aria-label={
                                showPwd ? "Hide password" : "Show password"
                              }
                              className="rounded p-1 text-slate-600 hover:bg-slate-200 hover:text-slate-900"
                            >
                              {showPwd ? (
                                <EyeOff className="h-3.5 w-3.5" />
                              ) : (
                                <Eye className="h-3.5 w-3.5" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                void copyText("password", u.viewablePassword!)
                              }
                              aria-label="Copy password"
                              className="rounded p-1 text-slate-500 hover:bg-slate-200 hover:text-slate-900"
                            >
                              <Copy className="h-3.5 w-3.5" />
                            </button>
                          </>
                        ) : (
                          <span className="italic text-slate-500">
                            Click Edit to set &amp; save
                          </span>
                        )}
                      </div>

                      {/* Assigned Outlets */}
                      <div className="flex flex-wrap items-center gap-1.5">
                        {isMaster ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                            <MapPin className="h-3 w-3 text-slate-500" />
                            All 4 Outlets
                          </span>
                        ) : u.outlets.length > 0 ? (
                          u.outlets.map((outlet) => (
                            <span
                              key={outlet.id}
                              className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2.5 py-0.5 text-xs font-bold text-[#c20500]"
                            >
                              <MapPin className="h-3 w-3" />
                              {outlet.name}
                            </span>
                          ))
                        ) : (
                          <span className="text-xs font-medium text-amber-700">
                            No outlets assigned
                          </span>
                        )}

                        <span className="ml-1 text-xs text-slate-500">
                          &bull; {u.uploadedSlipsCount} slips uploaded
                        </span>
                      </div>
                    </div>

                    {/* Quick Actions */}
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openEditModal(u)}
                        className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 active:bg-slate-100 sm:text-sm"
                      >
                        <Edit3 className="h-4 w-4" />
                        <span>{isMaster ? "Edit Login" : "Edit User"}</span>
                      </button>

                      {!isMaster && !isSelf ? (
                        <>
                          <button
                            type="button"
                            onClick={() => setConfirmToggleUser(u)}
                            className={`inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold text-white shadow-2xs sm:text-sm ${
                              u.isActive
                                ? "bg-red-600 hover:bg-red-700 active:bg-red-800"
                                : "bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800"
                            }`}
                          >
                            {u.isActive ? (
                              <>
                                <UserX className="h-4 w-4" />
                                <span>Revoke Access</span>
                              </>
                            ) : (
                              <>
                                <UserCheck className="h-4 w-4" />
                                <span>Restore Access</span>
                              </>
                            )}
                          </button>

                          {u.uploadedSlipsCount === 0 ? (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteUser(u)}
                              aria-label={`Delete user ${u.username}`}
                              className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          ) : null}
                        </>
                      ) : null}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {formOpen ? (
        <UserFormModal
          open={formOpen}
          editingUser={editingUser}
          outlets={outlets}
          onClose={() => setFormOpen(false)}
          onSaved={(saved, isNew) => {
            setFormOpen(false);
            setUsers((prev) =>
              isNew
                ? [saved, ...prev]
                : prev.map((u) => (u.id === saved.id ? saved : u))
            );
            setToast({
              id: Date.now(),
              type: "success",
              text: isNew
                ? `Created user '${saved.username}'.`
                : `Updated user '${saved.username}'.`,
            });
          }}
        />
      ) : null}

      {/* Revoke / Restore Confirmation Dialog */}
      {confirmToggleUser ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="toggle-access-title"
          onClick={() => {
            if (!actionLoadingId) setConfirmToggleUser(null);
          }}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center gap-2.5">
              <span
                className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                  confirmToggleUser.isActive
                    ? "bg-red-100 text-red-600"
                    : "bg-emerald-100 text-emerald-600"
                }`}
              >
                <ShieldAlert className="h-5 w-5" />
              </span>
              <h2 id="toggle-access-title" className="text-lg font-bold text-slate-900">
                {confirmToggleUser.isActive
                  ? "Revoke User Access?"
                  : "Restore User Access?"}
              </h2>
            </div>

            <p className="text-sm text-slate-600">
              {confirmToggleUser.isActive ? (
                <>
                  <strong>{confirmToggleUser.username}</strong> will be locked
                  out immediately on their very next request and signed out of
                  the portal.
                </>
              ) : (
                <>
                  <strong>{confirmToggleUser.username}</strong> will be able to
                  sign in and access their assigned outlets again.
                </>
              )}
            </p>

            <div className="mt-5 flex gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmToggleUser(null)}
                disabled={Boolean(actionLoadingId)}
                className="min-h-11 flex-1 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmToggleAccess}
                disabled={Boolean(actionLoadingId)}
                className={`flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl px-4 text-sm font-bold text-white disabled:opacity-60 ${
                  confirmToggleUser.isActive
                    ? "bg-red-600 hover:bg-red-700"
                    : "bg-emerald-600 hover:bg-emerald-700"
                }`}
              >
                {actionLoadingId ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Updating...</span>
                  </>
                ) : confirmToggleUser.isActive ? (
                  <span>Revoke Access</span>
                ) : (
                  <span>Restore Access</span>
                )}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Delete Confirmation Dialog */}
      {confirmDeleteUser ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-user-title"
          onClick={() => {
            if (!actionLoadingId) setConfirmDeleteUser(null);
          }}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="delete-user-title" className="text-lg font-bold text-slate-900">
              Delete User Permanently?
            </h2>
            <p className="mt-1.5 text-sm text-slate-600">
              <strong>{confirmDeleteUser.username}</strong> has not uploaded any
              slips and will be permanently removed.
            </p>
            <div className="mt-5 flex gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmDeleteUser(null)}
                disabled={Boolean(actionLoadingId)}
                className="min-h-11 flex-1 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteUser}
                disabled={Boolean(actionLoadingId)}
                className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-red-600 px-4 text-sm font-bold text-white hover:bg-red-700 disabled:opacity-60"
              >
                {actionLoadingId ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Deleting...</span>
                  </>
                ) : (
                  <span>Delete User</span>
                )}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </PortalShell>
  );
}
