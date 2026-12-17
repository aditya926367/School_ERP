// Admin > Users: login accounts from /api/admin/users and roles from /api/admin/roles.
// Accounts are deactivated, never deleted (the backend keeps their history).

import { useCallback, useEffect, useState, type ReactNode, type FormEvent } from "react";
import { Plus, Search, Pencil, UserRound, UsersRound, UserCheck, UserX, X, Save, Mail, ShieldCheck, KeyRound } from "lucide-react";
import DotsLoader from "../../components/common/DotsLoader";
import Pagination from "../../components/common/Pagination";
import {
  getRoles,
  getUsers,
  countUsers,
  createUser,
  updateUser,
  updateUserStatus,
  updateUserRoles,
  resetUserPassword,
} from "../../../api/admin/userApi";
import type { Role, UserAccount, UserStatus } from "../../../api/admin/userApi";
import { statCardClass, statChip } from "../../components/admin/statCardStyles";
import { StatGlow } from "../../components/admin/StatGlow";

type FormState = {
  full_name: string;
  username: string;
  email: string;
  phone: string;
  role_ids: string[];
  password: string;
};

const blank: FormState = { full_name: "", username: "", email: "", phone: "", role_ids: [], password: "" };

const PAGE_SIZES = [10, 20, 50, 100];

const roleTones = [
  "bg-violet-50 text-violet-700 ring-violet-200",
  "bg-indigo-50 text-indigo-700 ring-indigo-200",
  "bg-emerald-50 text-emerald-700 ring-emerald-200",
  "bg-amber-50 text-amber-700 ring-amber-200",
  "bg-rose-50 text-rose-700 ring-rose-200",
  "bg-cyan-50 text-cyan-700 ring-cyan-200",
];

function errorText(err: unknown, fallback: string) {
  return err instanceof Error ? err.message : fallback;
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .map((s) => s[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

function formatDateTime(value: string | null) {
  if (!value) return "Never";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

export default function Users() {
  const [roles, setRoles] = useState<Role[]>([]);
  const [users, setUsers] = useState<UserAccount[]>([]);
  const [totalItems, setTotalItems] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [stats, setStats] = useState<{ total: number; active: number } | null>(null);
  const [statsKey, setStatsKey] = useState(-1);
  const [rolesLoading, setRolesLoading] = useState(true);
  const [loadedKey, setLoadedKey] = useState("");
  const [loadError, setLoadError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState<"" | UserStatus>("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState<UserAccount | null>(null);
  const [form, setForm] = useState<FormState>(blank);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [rowError, setRowError] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const [passwordFor, setPasswordFor] = useState<UserAccount | null>(null);

  const reload = useCallback(() => setReloadKey((k) => k + 1), []);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query.trim()), 300);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    let cancelled = false;
    getRoles()
      .then(data => { if (!cancelled) setRoles(data); })
      .catch(() => { if (!cancelled) setRoles([]); })
      .finally(() => { if (!cancelled) setRolesLoading(false); });
    return () => { cancelled = true; };
  }, []);

  // Loading until the answer for these exact filters arrives
  const requestKey = JSON.stringify([debouncedQuery, roleFilter, statusFilter, page, pageSize, reloadKey]);
  const loading = loadedKey !== requestKey;

  useEffect(() => {
    let cancelled = false;
    getUsers({
      search: debouncedQuery || undefined,
      role_id: roleFilter || undefined,
      status: statusFilter || undefined,
      page,
      limit: pageSize,
    })
      .then((data) => {
        if (cancelled) return;
        setUsers(data.users);
        setTotalItems(data.pagination.total);
        setTotalPages(Math.max(1, data.pagination.totalPages));
        setLoadError("");
      })
      .catch((err) => {
        if (!cancelled) setLoadError(errorText(err, "Could not load users"));
      })
      .finally(() => {
        if (!cancelled) setLoadedKey(requestKey);
      });
    return () => {
      cancelled = true;
    };
  }, [debouncedQuery, roleFilter, statusFilter, page, pageSize, reloadKey, requestKey]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([countUsers(), countUsers({ status: "active" })])
      .then(([total, active]) => {
        if (!cancelled) setStats({ total, active });
      })
      .catch(() => { if (!cancelled) setStats(null); })
      .finally(() => { if (!cancelled) setStatsKey(reloadKey); });
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const roleTone = (roleId: string) => {
    const index = roles.findIndex((r) => r.id === roleId);
    return roleTones[(index < 0 ? 0 : index) % roleTones.length];
  };

  const openCreate = () => {
    setEditing(null);
    setForm(blank);
    setError("");
    setModal(true);
  };

  const openEdit = (u: UserAccount) => {
    setEditing(u);
    setForm({
      full_name: u.full_name,
      username: u.username,
      email: u.email,
      phone: u.phone ?? "",
      role_ids: u.user_roles.map((r) => r.roles.id),
      password: "",
    });
    setError("");
    setModal(true);
  };

  const toggleRole = (id: string) =>
    setForm((f) => ({
      ...f,
      role_ids: f.role_ids.includes(id) ? f.role_ids.filter((r) => r !== id) : [...f.role_ids, id],
    }));

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (form.role_ids.length === 0) {
      setError("Select at least one role.");
      return;
    }
    if (!editing && form.password.length < 12) {
      setError("Password must contain at least 12 characters.");
      return;
    }

    const details = {
      full_name: form.full_name.trim(),
      username: form.username.trim(),
      email: form.email.trim(),
      phone: form.phone.trim() || null,
    };

    setSaving(true);
    setError("");
    try {
      if (editing) {
        await updateUser(editing.id, details);
        const before = editing.user_roles.map((r) => r.roles.id).sort().join(",");
        if ([...form.role_ids].sort().join(",") !== before) {
          await updateUserRoles(editing.id, form.role_ids);
        }
      } else {
        await createUser({ ...details, password: form.password, role_ids: form.role_ids });
        setPage(1);
      }
      setModal(false);
      reload();
    } catch (err) {
      setError(errorText(err, "Could not save the account"));
    } finally {
      setSaving(false);
    }
  };

  const toggleStatus = async (u: UserAccount) => {
    const next: UserStatus = u.status === "active" ? "inactive" : "active";
    if (next === "inactive" && !window.confirm(`Deactivate the account for ${u.full_name}? They will not be able to sign in.`)) return;
    setBusyId(u.id);
    setRowError("");
    try {
      await updateUserStatus(u.id, next);
      reload();
    } catch (err) {
      setRowError(errorText(err, "Could not change the account status"));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <main className="min-h-screen bg-slate-50 p-4 text-slate-800 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="mb-2 flex items-center gap-2 text-sm font-medium text-slate-500">
              <UsersRound size={16} /> Administration <span>/</span> User accounts
            </div>
            <h1 className="text-3xl font-bold tracking-tight bg-gradient-to-r from-indigo-700 via-violet-600 to-fuchsia-600 bg-clip-text text-transparent">Users Management</h1>
            <p className="mt-1 text-slate-500">Create accounts, update user details, and assign roles to each person.</p>
          </div>
          <button
            onClick={openCreate}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 shadow-md shadow-indigo-500/20 px-4 py-3 text-sm font-semibold text-white shadow-sm transition "
          >
            <Plus size={18} /> Add user
          </button>
        </header>

        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Stat label="Total accounts" loading={statsKey !== reloadKey} value={stats?.total} note="All registered accounts" icon={<UsersRound size={20} />} tone="indigo" />
          <Stat
            label="Active users"
            loading={statsKey !== reloadKey}
            value={stats?.active}
            note={stats ? `${stats.total ? Math.round((stats.active / stats.total) * 100) : 0}% of accounts` : "Enabled accounts"}
            icon={<UserCheck size={20} />}
            tone="emerald"
          />
          <Stat label="Inactive users" loading={statsKey !== reloadKey} value={stats ? stats.total - stats.active : undefined} note="Accounts currently disabled" icon={<UserX size={20} />} tone="amber" />
          <Stat label="Role types" loading={rolesLoading} value={roles.length} note="Roles defined for this school" icon={<ShieldCheck size={20} />} tone="violet" />
        </section>

        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-col gap-3 border-b border-slate-100 p-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-3">
              <div>
                <h2 className="font-semibold text-slate-900">Account directory</h2>
                <p className="mt-1 text-sm text-slate-500">Manage people and their account status.</p>
              </div>
              {loading && users.length > 0 && <DotsLoader size="sm" label="Updating users" />}
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <label className="relative block">
                <Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search name, username, email..."
                  className="w-full rounded-xl border border-slate-200 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 sm:w-64"
                />
              </label>
              <select
                value={roleFilter}
                onChange={(e) => {
                  setRoleFilter(e.target.value);
                  setPage(1);
                }}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-indigo-400"
              >
                <option value="">All roles</option>
                {roles.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.role_name}
                  </option>
                ))}
              </select>
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value as "" | UserStatus);
                  setPage(1);
                }}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-indigo-400"
              >
                <option value="">All statuses</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
          </div>

          {(loadError || rowError) && (
            <p role="alert" className="m-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
              {loadError ? `Could not load users: ${loadError}` : rowError}
            </p>
          )}

          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-4 font-semibold">User</th>
                  <th className="px-5 py-4 font-semibold">Username</th>
                  <th className="px-5 py-4 font-semibold">Roles</th>
                  <th className="px-5 py-4 font-semibold">Last sign-in</th>
                  <th className="px-5 py-4 font-semibold">Status</th>
                  <th className="px-5 py-4 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading && users.length === 0 && (
                  <tr><td colSpan={6}><DotsLoader block label="Loading users" /></td></tr>
                )}
                {users.map((u) => {
                  const active = u.status === "active";
                  return (
                    <tr key={u.id} className="transition hover:bg-slate-50/80">
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 font-bold text-indigo-700">
                            {initials(u.full_name)}
                          </div>
                          <div>
                            <p className="font-semibold text-slate-800">{u.full_name}</p>
                            <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
                              <Mail size={12} />
                              {u.email}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4 font-mono text-xs text-slate-600">{u.username}</td>
                      <td className="px-5 py-4">
                        <div className="flex flex-wrap gap-1">
                          {u.user_roles.length === 0 && <span className="text-xs text-slate-400">No role</span>}
                          {u.user_roles.map((r) => (
                            <span
                              key={r.roles.id}
                              className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${roleTone(r.roles.id)}`}
                            >
                              {r.roles.role_name}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="px-5 py-4 text-xs text-slate-500">{formatDateTime(u.last_login_at)}</td>
                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${
                            active ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${active ? "bg-emerald-500" : "bg-slate-400"}`} />
                          {u.status}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex justify-end gap-1">
                          <button
                            title="Edit user"
                            onClick={() => openEdit(u)}
                            className="rounded-lg p-2 text-slate-500 hover:bg-indigo-50 hover:text-indigo-700"
                          >
                            <Pencil size={16} />
                          </button>
                          <button
                            title="Reset password"
                            onClick={() => setPasswordFor(u)}
                            className="rounded-lg p-2 text-slate-500 hover:bg-indigo-50 hover:text-indigo-700"
                          >
                            <KeyRound size={16} />
                          </button>
                          <button
                            title={active ? "Deactivate account" : "Activate account"}
                            disabled={busyId === u.id}
                            onClick={() => toggleStatus(u)}
                            className="rounded-lg p-2 text-slate-500 hover:bg-amber-50 hover:text-amber-700 disabled:opacity-50"
                          >
                            {busyId === u.id ? <DotsLoader size="sm" /> : active ? <UserX size={16} /> : <UserCheck size={16} />}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {!loading && !loadError && users.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-5 py-14 text-center">
                      <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                        <UserRound size={22} />
                      </div>
                      <p className="font-semibold text-slate-700">No users found</p>
                      <p className="mt-1 text-sm text-slate-500">Try changing the search or filters.</p>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <Pagination
            currentPage={Math.min(page, totalPages)}
            totalPages={totalPages}
            totalItems={totalItems}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setPage(1);
            }}
            pageSizes={PAGE_SIZES}
            itemLabel="accounts"
          />
        </section>
      </div>

      {modal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setModal(false);
          }}
        >
          <form onSubmit={save} className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-100 p-5">
              <div>
                <h2 className="text-xl font-bold text-slate-900">{editing ? "Edit user account" : "Create user account"}</h2>
                <p className="mt-1 text-sm text-slate-500">Account details and assigned roles.</p>
              </div>
              <button type="button" onClick={() => setModal(false)} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100">
                <X size={18} />
              </button>
            </div>
            <div className="grid gap-4 p-5 sm:grid-cols-2">
              <Field label="Full name *">
                <input
                  autoFocus
                  required
                  maxLength={180}
                  value={form.full_name}
                  onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                  className={inputClass}
                  placeholder="Enter full name"
                />
              </Field>
              <Field label="Username *">
                <input
                  required
                  minLength={3}
                  maxLength={100}
                  pattern="[a-zA-Z0-9._\-]+"
                  title="Letters, numbers, dot, underscore or hyphen"
                  value={form.username}
                  onChange={(e) => setForm({ ...form, username: e.target.value })}
                  className={inputClass}
                  placeholder="e.g. priya.sharma"
                />
              </Field>
              <Field label="Email address *">
                <input
                  required
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className={inputClass}
                  placeholder="name@school.edu"
                />
              </Field>
              <Field label="Phone">
                <input
                  type="tel"
                  maxLength={30}
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className={inputClass}
                  placeholder="Optional"
                />
              </Field>
              {!editing && (
                <Field label="Password * (min 12 characters)" wide>
                  <input
                    required
                    type="password"
                    minLength={12}
                    autoComplete="new-password"
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    className={inputClass}
                  />
                </Field>
              )}
              <div className="sm:col-span-2">
                <span className="mb-1.5 block text-sm font-medium text-slate-700">Roles *</span>
                <div className="flex flex-wrap gap-2">
                  {rolesLoading ? <DotsLoader size="sm" label="Loading roles" /> : roles.length === 0 && <span className="text-sm text-slate-500">No roles found.</span>}
                  {roles.map((r) => {
                    const on = form.role_ids.includes(r.id);
                    return (
                      <button
                        type="button"
                        key={r.id}
                        onClick={() => toggleRole(r.id)}
                        className={`rounded-full px-3 py-1.5 text-xs font-semibold ring-1 ring-inset transition ${
                          on ? "bg-gradient-to-r from-indigo-600 to-violet-600 shadow-md shadow-indigo-500/20 text-white ring-indigo-600" : "bg-white text-slate-600 ring-slate-200 hover:bg-slate-50"
                        }`}
                      >
                        {r.role_name}
                      </button>
                    );
                  })}
                </div>
              </div>
              {error && <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700 sm:col-span-2">{error}</p>}
            </div>
            <div className="flex justify-end gap-2 border-t border-slate-100 bg-slate-50 p-4">
              <button
                type="button"
                onClick={() => setModal(false)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 shadow-md shadow-indigo-500/20 px-4 py-2.5 text-sm font-semibold text-white hover:from-indigo-700 hover:to-violet-700 hover:shadow-lg hover:shadow-indigo-500/30 disabled:opacity-60"
              >
                <Save size={16} />
                {saving ? <DotsLoader size="sm" tone="inherit" label="Saving" /> : editing ? "Save changes" : "Create account"}
              </button>
            </div>
          </form>
        </div>
      )}

      {passwordFor && <ResetPasswordDialog user={passwordFor} onClose={() => setPasswordFor(null)} />}
    </main>
  );
}

function ResetPasswordDialog({ user, onClose }: { user: UserAccount; onClose: () => void }) {
  const [password, setPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      await resetUserPassword(user.id, password);
      setDone(true);
    } catch (err) {
      setError(errorText(err, "Could not reset the password"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4">
      <form onSubmit={submit} className="w-full max-w-md rounded-2xl bg-white shadow-2xl">
        <div className="flex items-start justify-between border-b border-slate-100 p-5">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Reset password</h2>
            <p className="mt-1 text-sm text-slate-500">
              {user.full_name} ({user.username})
            </p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100">
            <X size={18} />
          </button>
        </div>
        <div className="space-y-3 p-5">
          {done ? (
            <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">Password changed. Share it with the user securely.</p>
          ) : (
            <Field label="New password (min 12 characters)">
              <input
                autoFocus
                required
                type="password"
                minLength={12}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={inputClass}
              />
            </Field>
          )}
          {error && <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
        </div>
        <div className="flex justify-end gap-2 border-t border-slate-100 bg-slate-50 p-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            {done ? "Close" : "Cancel"}
          </button>
          {!done && (
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 shadow-md shadow-indigo-500/20 px-4 py-2.5 text-sm font-semibold text-white hover:from-indigo-700 hover:to-violet-700 hover:shadow-lg hover:shadow-indigo-500/30 disabled:opacity-60"
            >
              {saving ? <DotsLoader size="sm" tone="inherit" label="Saving" /> : "Reset password"}
            </button>
          )}
        </div>
      </form>
    </div>
  );
}

function Field({ label, children, wide = false }: { label: string; children: ReactNode; wide?: boolean }) {
  return (
    <label className={`block text-sm font-medium text-slate-700 ${wide ? "sm:col-span-2" : ""}`}>
      <span className="mb-1.5 block">{label}</span>
      {children}
    </label>
  );
}

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100";

function Stat({ label, value, loading, note, icon, tone }: { label: string; value?: number; loading: boolean; note: string; icon: ReactNode; tone: string }) {
  const tones: Record<string, string> = {
    indigo: "bg-indigo-50 text-indigo-700",
    emerald: "bg-emerald-50 text-emerald-700",
    amber: "bg-amber-50 text-amber-700",
    violet: "bg-violet-50 text-violet-700",
  };
  return (
    <div className={statCardClass}>
      <StatGlow tone={tones[tone]} />
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-slate-500">{label}</span>
        <span className={`${statChip(tones[tone])} h-10 w-10`}>{icon}</span>
      </div>
      <div className="mt-4 text-2xl font-bold tracking-tight text-slate-900">{loading ? <DotsLoader size="sm" /> : value ?? "—"}</div>
      <p className="mt-1 text-xs text-slate-500">{note}</p>
    </div>
  );
}
