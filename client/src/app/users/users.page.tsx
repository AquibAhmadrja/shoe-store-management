"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { apiClient } from "@/lib/apiClient";
import { Nav } from "@/components/Nav";
import { KeyRound, UserX, UserCheck } from "lucide-react";
import { PasswordInput } from "@/components/PasswordInput";

interface UserRow {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role: "OWNER" | "MANAGER" | "CASHIER";
  isActive: boolean;
  createdAt: string;
}

const emptyForm = {
  name: "",
  email: "",
  phone: "",
  password: "",
  role: "CASHIER" as "MANAGER" | "CASHIER",
};

function generatePassword(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
  let out = "";
  for (let i = 0; i < 10; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

export default function EmployeesPage() {
  const router = useRouter();
  const [users, setUsers] = useState<UserRow[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [resetTarget, setResetTarget] = useState<UserRow | null>(null);
  const [newPassword, setNewPassword] = useState("");

  useEffect(() => {
    const stored = localStorage.getItem("user");
    if (!stored) {
      router.push("/login");
      return;
    }
    const currentUser = JSON.parse(stored);
    if (currentUser.role !== "OWNER") {
      router.push("/pos");
      return;
    }
    loadUsers();
  }, [router]);

  async function loadUsers() {
    try {
      const { data } = await apiClient.get<UserRow[]>("/users");
      setUsers(data);
    } catch (err: any) {
      setError(err?.response?.data?.error || "Failed to load employees");
    }
  }

  function useGeneratedPassword() {
    setForm((f) => ({ ...f, password: generatePassword() }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setSubmitting(true);
    try {
      await apiClient.post("/users", form);
      setSuccess(
        `Created ${form.role === "MANAGER" ? "Manager" : "Cashier"} account for ${form.name}. ` +
          `Share these credentials with them securely: ${form.email} / ${form.password}`
      );
      setForm(emptyForm);
      loadUsers();
    } catch (err: any) {
      setError(err?.response?.data?.error || "Failed to create account");
    } finally {
      setSubmitting(false);
    }
  }

  async function toggleActive(u: UserRow) {
    try {
      await apiClient.patch(`/users/${u.id}/active`, { isActive: !u.isActive });
      loadUsers();
    } catch (err: any) {
      setError(err?.response?.data?.error || "Failed to update account");
    }
  }

  async function submitReset() {
    if (!resetTarget || newPassword.length < 6) return;
    try {
      await apiClient.post(`/users/${resetTarget.id}/reset-password`, { newPassword });
      setSuccess(`Password reset for ${resetTarget.name}. New password: ${newPassword}`);
      setResetTarget(null);
      setNewPassword("");
    } catch (err: any) {
      setError(err?.response?.data?.error || "Failed to reset password");
    }
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <Nav />
      <div className="max-w-4xl mx-auto p-6 space-y-6">
        <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <h2 className="text-base font-semibold text-slate-800">Add Manager or Cashier</h2>

          {error && <div className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-md p-2">{error}</div>}
          {success && (
            <div className="text-sm text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-md p-2 break-words">
              {success}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-slate-600 block mb-1">Full Name *</label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                className="w-full border border-slate-300 rounded-md px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-600 block mb-1">Email (their login) *</label>
              <input
                required
                type="email"
                value={form.email}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                className="w-full border border-slate-300 rounded-md px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-600 block mb-1">Phone</label>
              <input
                value={form.phone}
                onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                className="w-full border border-slate-300 rounded-md px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-600 block mb-1">Role *</label>
              <select
                value={form.role}
                onChange={(e) => setForm((f) => ({ ...f, role: e.target.value as "MANAGER" | "CASHIER" }))}
                className="w-full border border-slate-300 rounded-md px-3 py-2 text-sm"
              >
                <option value="CASHIER">Cashier</option>
                <option value="MANAGER">Manager</option>
              </select>
            </div>
            <div className="col-span-2">
              <label className="text-xs font-medium text-slate-600 block mb-1">Temporary Password *</label>
              <div className="flex gap-2">
                <div className="flex-1">
                  <PasswordInput
                    required
                    minLength={6}
                    value={form.password}
                    onChange={(v) => setForm((f) => ({ ...f, password: v }))}
                    placeholder="At least 6 characters"
                  />
                </div>
                <button type="button" onClick={useGeneratedPassword} className="text-xs border border-slate-300 rounded-md px-3">
                  Generate
                </button>
              </div>
              <p className="text-xs text-slate-400 mt-1">
                Share this with the employee yourself — there's no email delivery set up yet.
              </p>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="bg-slate-900 text-white text-sm font-medium px-5 py-2.5 rounded-md disabled:opacity-50"
          >
            {submitting ? "Creating..." : "Create Account"}
          </button>
        </form>

        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-slate-100 text-slate-600">
              <tr>
                <th className="text-left px-3 py-2">Name</th>
                <th className="text-left px-3 py-2">Email</th>
                <th className="text-left px-3 py-2">Role</th>
                <th className="text-left px-3 py-2">Status</th>
                <th className="px-3 py-2"></th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} className="border-t border-slate-100">
                  <td className="px-3 py-2 font-medium text-slate-800">{u.name}</td>
                  <td className="px-3 py-2 text-slate-600">{u.email}</td>
                  <td className="px-3 py-2">
                    <span className="text-xs uppercase text-slate-500">{u.role}</span>
                  </td>
                  <td className="px-3 py-2">
                    {u.isActive ? (
                      <span className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full px-2 py-0.5">
                        Active
                      </span>
                    ) : (
                      <span className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-full px-2 py-0.5">
                        Deactivated
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2">
                    <div className="flex gap-2 justify-end">
                      <button
                        onClick={() => setResetTarget(u)}
                        className="flex items-center gap-1 text-xs border border-slate-300 rounded-md px-2 py-1"
                        title="Reset password"
                      >
                        <KeyRound size={12} /> Reset
                      </button>
                      <button
                        onClick={() => toggleActive(u)}
                        className="flex items-center gap-1 text-xs border border-slate-300 rounded-md px-2 py-1"
                        title={u.isActive ? "Deactivate" : "Reactivate"}
                      >
                        {u.isActive ? <UserX size={12} /> : <UserCheck size={12} />}
                        {u.isActive ? "Deactivate" : "Reactivate"}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {resetTarget && (
        <div
          className="fixed inset-0 bg-black/40 flex items-center justify-center z-50"
          onClick={() => setResetTarget(null)}
        >
          <div className="bg-white rounded-xl p-6 max-w-sm w-full" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-semibold text-slate-800 mb-3">Reset password for {resetTarget.name}</h3>
            <div className="mb-3">
              <PasswordInput
                value={newPassword}
                onChange={setNewPassword}
                placeholder="New password (min 6 chars)"
              />
            </div>
            <div className="flex gap-2">
              <button
                onClick={submitReset}
                disabled={newPassword.length < 6}
                className="flex-1 bg-slate-900 text-white text-sm py-2 rounded-md disabled:opacity-50"
              >
                Reset Password
              </button>
              <button
                onClick={() => setResetTarget(null)}
                className="flex-1 border border-slate-300 text-sm py-2 rounded-md"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}