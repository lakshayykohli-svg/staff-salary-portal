"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  AlertCircle,
  Check,
  Eye,
  EyeOff,
  Loader2,
  UserCog,
  UserPlus,
  X,
} from "lucide-react";
import { apiFetch, ApiError } from "@/lib/apiClient";
import type { ManagedUserItem, OutletItem } from "@/lib/types";

interface UserFormModalProps {
  open: boolean;
  editingUser: ManagedUserItem | null;
  outlets: OutletItem[];
  onClose: () => void;
  onSaved: (saved: ManagedUserItem, isNew: boolean) => void;
}

export function UserFormModal({
  open,
  editingUser,
  outlets,
  onClose,
  onSaved,
}: UserFormModalProps) {
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [selectedOutletIds, setSelectedOutletIds] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const isEditing = Boolean(editingUser);
  const isMasterTarget = editingUser?.role === "MASTER";

  useEffect(() => {
    if (!open) return;
    setError("");
    setShowPassword(false);
    setPassword("");
    if (editingUser) {
      setName(editingUser.name);
      setUsername(editingUser.username);
      setSelectedOutletIds(editingUser.outlets.map((o) => o.id));
    } else {
      setName("");
      setUsername("");
      setSelectedOutletIds([]);
    }
  }, [open, editingUser]);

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

  function toggleOutlet(outletId: string) {
    setSelectedOutletIds((prev) =>
      prev.includes(outletId)
        ? prev.filter((id) => id !== outletId)
        : [...prev, outletId]
    );
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submitting) return;

    setError("");
    const trimmedName = name.trim();
    const trimmedUsername = username.trim().toLowerCase();

    if (!trimmedName) {
      setError("Full name is required.");
      return;
    }

    if (!isEditing && !trimmedUsername) {
      setError("Username is required.");
      return;
    }

    if (!isEditing && password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    if (isEditing && password && password.length < 6) {
      setError("New password must be at least 6 characters.");
      return;
    }

    if (!isMasterTarget && selectedOutletIds.length === 0) {
      setError("Select at least one outlet for this user.");
      return;
    }

    setSubmitting(true);
    try {
      if (isEditing && editingUser) {
        const data = await apiFetch<{ user: ManagedUserItem }>(
          `/api/users/${editingUser.id}`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              name: trimmedName,
              ...(isMasterTarget ? {} : { outletIds: selectedOutletIds }),
              ...(password ? { password } : {}),
            }),
          }
        );
        onSaved(data.user, false);
      } else {
        const data = await apiFetch<{ user: ManagedUserItem }>("/api/users", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: trimmedName,
            username: trimmedUsername,
            password,
            outletIds: selectedOutletIds,
          }),
        });
        onSaved(data.user, true);
      }
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Failed to save user. Please try again."
      );
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/55 p-0 backdrop-blur-[1px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="user-form-title"
      onClick={() => {
        if (!submitting) onClose();
      }}
    >
      <div
        className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-2xl bg-white p-5 shadow-2xl sm:rounded-2xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-white">
              {isEditing ? (
                <UserCog className="h-5 w-5" />
              ) : (
                <UserPlus className="h-5 w-5" />
              )}
            </span>
            <div>
              <h2 id="user-form-title" className="text-lg font-bold text-slate-900">
                {isEditing ? "Edit User & Permissions" : "Create New User"}
              </h2>
              <p className="text-xs text-slate-500">
                {isEditing
                  ? `@${editingUser?.username}`
                  : "Assign outlet-isolated access"}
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
              htmlFor="user-fullname"
              className="mb-1.5 block text-sm font-semibold text-slate-800"
            >
              Full Name
            </label>
            <input
              id="user-fullname"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Pitampura Manager"
              className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:ring-2 focus:ring-slate-900/15 focus:outline-none"
              required
            />
          </div>

          {!isEditing ? (
            <div>
              <label
                htmlFor="user-username"
                className="mb-1.5 block text-sm font-semibold text-slate-800"
              >
                Username
              </label>
              <input
                id="user-username"
                type="text"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                value={username}
                onChange={(e) => setUsername(e.target.value.toLowerCase())}
                placeholder="e.g. pitampura_mgr"
                className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:ring-2 focus:ring-slate-900/15 focus:outline-none"
                required
              />
            </div>
          ) : null}

          <div>
            <label
              htmlFor="user-password"
              className="mb-1.5 block text-sm font-semibold text-slate-800"
            >
              {isEditing ? "Reset Password (Optional)" : "Password"}
            </label>
            <div className="relative">
              <input
                id="user-password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={
                  isEditing
                    ? "Leave blank to keep current password"
                    : "Minimum 6 characters"
                }
                className="min-h-12 w-full rounded-xl border border-slate-300 bg-white pr-12 pl-3.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:ring-2 focus:ring-slate-900/15 focus:outline-none"
                required={!isEditing}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute top-1/2 right-1.5 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800"
              >
                {showPassword ? (
                  <EyeOff className="h-5 w-5" />
                ) : (
                  <Eye className="h-5 w-5" />
                )}
              </button>
            </div>
          </div>

          {!isMasterTarget ? (
            <div>
              <span className="mb-2 block text-sm font-semibold text-slate-800">
                Outlet Access
              </span>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {outlets.map((outlet) => {
                  const checked = selectedOutletIds.includes(outlet.id);
                  return (
                    <button
                      key={outlet.id}
                      type="button"
                      role="checkbox"
                      aria-checked={checked}
                      onClick={() => toggleOutlet(outlet.id)}
                      className={`flex min-h-12 items-center justify-between rounded-xl border px-3.5 text-left text-sm font-semibold transition ${
                        checked
                          ? "border-slate-900 bg-slate-900 text-white"
                          : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      <span>{outlet.name}</span>
                      <span
                        className={`flex h-5 w-5 items-center justify-center rounded-md border ${
                          checked
                            ? "border-white bg-white text-slate-900"
                            : "border-slate-300 bg-white"
                        }`}
                      >
                        {checked ? <Check className="h-3.5 w-3.5 stroke-[3]" /> : null}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-800">
              Master Admin automatically has access to all 4 outlets.
            </div>
          )}

          <div className="flex gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="min-h-12 flex-1 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white shadow-sm hover:bg-slate-800 disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <span>{isEditing ? "Save Changes" : "Create User"}</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
