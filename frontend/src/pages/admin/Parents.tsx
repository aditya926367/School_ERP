// Admin > Parents: parent records, their children and their parent-dashboard logins.
// Father / mother saved with a student's admission appear here without a login;
// "Create login" gives them one. "Add Parent" adds a new parent for chosen children.
// Username = P001, P002 ...; the generated password is shown ONCE (stored encrypted).
import { useEffect, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Copy,
  KeyRound,
  Link2,
  Plus,
  Power,
  Search,
  UserPlus,
  Users,
  X,
} from "lucide-react";

import DotsLoader from "../../components/common/DotsLoader";
import Pagination from "../../components/common/Pagination";
import { getLastSchoolCode } from "../../utils/schoolAuth";
import {
  childLabel,
  createParentAccount,
  createParentLogin,
  getParents,
  linkParentChildren,
  parentName,
  RELATIONSHIPS,
  resetParentPassword,
  searchStudents,
  setParentLoginStatus,
  unlinkParentChild,
} from "../../../api/admin/parentAccountApi";
import type {
  Pagination as PageInfo,
  Parent,
  ParentCredentials,
  Relationship,
  StudentOption,
} from "../../../api/admin/parentAccountApi";

type LoginFilter = "" | "with" | "without";

const errorText = (error: unknown, fallback: string) => (error instanceof Error && error.message ? error.message : fallback);

const input = "h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm outline-none focus:border-indigo-500";
const primaryBtn =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 shadow-md shadow-indigo-500/20 px-4 py-2.5 text-sm font-semibold text-white hover:from-indigo-700 hover:to-violet-700 hover:shadow-lg hover:shadow-indigo-500/30 disabled:cursor-not-allowed disabled:opacity-50";
const smallBtn =
  "inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50";

export default function Parents() {
  const [query, setQuery] = useSearchParams();
  const [search, setSearch] = useState("");
  const [searchText, setSearchText] = useState("");
  const [login, setLogin] = useState<LoginFilter>("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [reloadKey, setReloadKey] = useState(0);

  const [data, setData] = useState<{ key: string; parents: Parent[]; pagination: PageInfo }>();
  const [loadError, setLoadError] = useState("");
  const [busyId, setBusyId] = useState("");
  const [notice, setNotice] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const [credentials, setCredentials] = useState<{ name: string; credentials: ParentCredentials } | null>(null);

  const [adding, setAdding] = useState(query.get("add") === "1");
  const [loginFor, setLoginFor] = useState<Parent | null>(null);
  const [linkFor, setLinkFor] = useState<Parent | null>(null);

  const key = `${search}|${login}|${page}|${limit}|${reloadKey}`;
  const loading = data?.key !== key;
  const reload = () => setReloadKey((k) => k + 1);

  // Search waits until typing stops
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchText);
      setPage(1);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [searchText]);

  useEffect(() => {
    let active = true;
    getParents({ search, login: login || undefined, page, limit }).then(
      (result) => {
        if (!active) return;
        setData({ key, ...result });
        setLoadError("");
      },
      (error) => {
        if (active) setLoadError(errorText(error, "Could not load parents."));
      },
    );
    return () => {
      active = false;
    };
    // key covers every input of the request
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  function closeAdd() {
    setAdding(false);
    if (query.get("add")) {
      const next = new URLSearchParams(query);
      next.delete("add");
      setQuery(next, { replace: true });
    }
  }

  async function run(parent: Parent, action: () => Promise<void>) {
    setBusyId(parent.id);
    setNotice(null);
    try {
      await action();
      reload();
    } catch (error) {
      setNotice({ kind: "error", text: errorText(error, "Something went wrong.") });
    } finally {
      setBusyId("");
    }
  }

  function resetPassword(parent: Parent) {
    if (!window.confirm(`Create a new password for ${parentName(parent)}? The old password stops working and they are signed out.`)) return;
    void run(parent, async () => {
      const result = await resetParentPassword(parent.id);
      setCredentials({ name: parentName(parent), credentials: result });
    });
  }

  function toggleLogin(parent: Parent) {
    const enable = parent.users?.status !== "active";
    if (!enable && !window.confirm(`Disable the login of ${parentName(parent)}? They will be signed out and cannot log in until enabled again.`)) return;
    void run(parent, async () => {
      await setParentLoginStatus(parent.id, enable ? "active" : "inactive");
      setNotice({ kind: "success", text: `Login ${enable ? "enabled" : "disabled"} for ${parentName(parent)}.` });
    });
  }

  function unlink(parent: Parent, studentId: string, label: string) {
    if (!window.confirm(`Remove ${label} from ${parentName(parent)}? The parent will no longer see this child.`)) return;
    void run(parent, async () => {
      await unlinkParentChild(parent.id, studentId);
      setNotice({ kind: "success", text: `${label} removed from ${parentName(parent)}.` });
    });
  }

  if (!data && loadError) {
    return (
      <div className="p-6">
        <p role="alert" className="text-sm text-red-700">
          {loadError}{" "}
          <button type="button" className="underline" onClick={reload}>
            Try again
          </button>
        </p>
      </div>
    );
  }

  if (!data) return <DotsLoader block size="lg" label="Loading parents" />;

  return (
    <div className="min-h-screen space-y-6 bg-slate-50 p-4 sm:p-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold bg-gradient-to-r from-indigo-700 via-violet-600 to-fuchsia-600 bg-clip-text text-transparent">Parents</h1>
          <p className="mt-1 text-sm text-slate-500">
            Parents and guardians, their children, and their parent dashboard logins.
          </p>
        </div>
        <button type="button" onClick={() => setAdding(true)} className={primaryBtn}>
          <Plus size={18} /> Add Parent
        </button>
      </div>

      {credentials && (
        <CredentialsBox name={credentials.name} credentials={credentials.credentials} onClose={() => setCredentials(null)} />
      )}

      {notice && (
        <div
          role={notice.kind === "error" ? "alert" : "status"}
          className={`flex items-start justify-between gap-3 rounded-lg border px-4 py-3 text-sm ${
            notice.kind === "error" ? "border-rose-200 bg-rose-50 text-rose-700" : "border-emerald-200 bg-emerald-50 text-emerald-800"
          }`}
        >
          <span>{notice.text}</span>
          <button type="button" onClick={() => setNotice(null)} aria-label="Dismiss">
            <X size={16} />
          </button>
        </div>
      )}

      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            className={`${input} pl-9`}
            placeholder="Search by name, phone or email"
            aria-label="Search parents"
            value={searchText}
            onChange={(event) => setSearchText(event.target.value)}
          />
        </div>
        <div className="flex rounded-lg border border-slate-300 p-0.5 text-sm" role="group" aria-label="Login filter">
          {([
            ["", "All"],
            ["with", "With login"],
            ["without", "Without login"],
          ] as [LoginFilter, string][]).map(([value, label]) => (
            <button
              key={label}
              type="button"
              onClick={() => {
                setLogin(value);
                setPage(1);
              }}
              aria-pressed={login === value}
              className={`rounded-md px-3 py-1.5 font-medium ${login === value ? "bg-gradient-to-r from-indigo-600 to-violet-600 shadow-md shadow-indigo-500/20 text-white" : "text-slate-600 hover:bg-slate-50"}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {loadError && (
        <p role="alert" className="text-sm text-red-700">
          {loadError}
        </p>
      )}

      <div className="relative overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        {loading && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-white/60">
            <DotsLoader />
          </div>
        )}
        <table className="w-full min-w-[860px] text-sm">
          <thead className="bg-gray-50 text-left text-xs font-semibold text-gray-500">
            <tr>
              <th className="px-4 py-3">Parent</th>
              <th className="px-4 py-3">Children</th>
              <th className="px-4 py-3">Dashboard login</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {data.parents.map((parent) => {
              const busy = busyId === parent.id;
              const user = parent.users;
              return (
                <tr key={parent.id} className="align-top">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-slate-900">{parentName(parent)}</p>
                    <p className="text-xs capitalize text-slate-500">{parent.relationship ?? "Parent"}</p>
                    <p className="mt-1 text-xs text-slate-500">{parent.phone || "No phone"}</p>
                    {parent.email && <p className="text-xs text-slate-500">{parent.email}</p>}
                  </td>
                  <td className="px-4 py-3">
                    <ul className="flex flex-wrap gap-1.5">
                      {parent.student_guardians.map((link) => {
                        const label = childLabel(link.students);
                        return (
                          <li key={link.students.id} className="inline-flex items-center gap-1 rounded-full bg-indigo-50 py-1 pl-2.5 pr-1.5 text-xs text-indigo-800">
                            {label}
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => unlink(parent, link.students.id, label)}
                              aria-label={`Remove ${label}`}
                              className="rounded-full p-0.5 hover:bg-indigo-100"
                            >
                              <X size={12} />
                            </button>
                          </li>
                        );
                      })}
                      {parent.student_guardians.length === 0 && <li className="text-xs text-slate-400">No child linked</li>}
                    </ul>
                  </td>
                  <td className="px-4 py-3">
                    {user ? (
                      <>
                        <p className="font-mono text-sm font-semibold text-slate-900">{user.username}</p>
                        <span
                          className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            user.status === "active" ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {user.status === "active" ? "Active" : "Disabled"}
                        </span>
                      </>
                    ) : (
                      <span className="text-xs text-slate-400">No login yet</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap justify-end gap-1.5">
                      {user ? (
                        <>
                          <button type="button" className={smallBtn} disabled={busy} onClick={() => resetPassword(parent)}>
                            <KeyRound size={14} /> Reset password
                          </button>
                          <button type="button" className={smallBtn} disabled={busy} onClick={() => toggleLogin(parent)}>
                            <Power size={14} /> {user.status === "active" ? "Disable" : "Enable"}
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          className={`${smallBtn} border-indigo-500 text-indigo-700`}
                          disabled={busy || parent.student_guardians.length === 0}
                          title={parent.student_guardians.length === 0 ? "Link a child first" : undefined}
                          onClick={() => setLoginFor(parent)}
                        >
                          <UserPlus size={14} /> Create login
                        </button>
                      )}
                      <button type="button" className={smallBtn} disabled={busy} onClick={() => setLinkFor(parent)}>
                        <Link2 size={14} /> Link child
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
            {data.parents.length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-12 text-center">
                  <Users className="mx-auto text-slate-300" size={32} />
                  <p className="mt-2 text-sm font-semibold text-slate-700">No parents found</p>
                  <p className="text-xs text-slate-500">
                    Parents added with a student's admission appear here. Use Add Parent for anyone else.
                  </p>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <Pagination
        currentPage={page}
        pageSize={limit}
        totalPages={data.pagination.totalPages}
        totalItems={data.pagination.total}
        onPageChange={setPage}
        onPageSizeChange={(size) => {
          setLimit(size);
          setPage(1);
        }}
      />

      {adding && (
        <AddParentDialog
          onClose={closeAdd}
          onSaved={(parent, created) => {
            closeAdd();
            setNotice({ kind: "success", text: `${parentName(parent)} added${created ? " with a login" : ""}.` });
            if (created) setCredentials({ name: parentName(parent), credentials: created });
            reload();
          }}
        />
      )}

      {loginFor && (
        <CreateLoginDialog
          parent={loginFor}
          onClose={() => setLoginFor(null)}
          onSaved={(created) => {
            setCredentials({ name: parentName(loginFor), credentials: created });
            setLoginFor(null);
            reload();
          }}
        />
      )}

      {linkFor && (
        <LinkChildDialog
          parent={linkFor}
          onClose={() => setLinkFor(null)}
          onSaved={(count) => {
            setNotice({ kind: "success", text: `${count} child${count === 1 ? "" : "ren"} linked to ${parentName(linkFor)}.` });
            setLinkFor(null);
            reload();
          }}
        />
      )}
    </div>
  );
}

// ---------- Login details (shown once) ----------
function CredentialsBox({ name, credentials, onClose }: { name: string; credentials: ParentCredentials; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  const schoolCode = getLastSchoolCode();
  const text = `School code: ${schoolCode}\nUsername: ${credentials.username}\nPassword: ${credentials.password}`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-4 text-sm text-indigo-900" role="status">
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1">
          <p className="font-semibold">Parent dashboard login for {name}</p>
          <p>
            School code: <span className="font-mono font-semibold">{schoolCode}</span>
          </p>
          <p>
            Username: <span className="font-mono font-semibold">{credentials.username}</span>
          </p>
          <p>
            Password: <span className="font-mono font-semibold">{credentials.password}</span>
          </p>
          <p className="text-xs text-indigo-700">
            Share these with the parent now. The password is shown only once and is stored encrypted.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={copy}
            className="flex h-9 items-center gap-1.5 rounded-lg border border-indigo-200 bg-white px-3 text-xs font-semibold text-indigo-800 hover:bg-indigo-100"
          >
            <Copy size={14} /> {copied ? "Copied" : "Copy"}
          </button>
          <button type="button" onClick={onClose} aria-label="Dismiss" className="text-indigo-700 hover:text-indigo-900">
            <X size={18} />
          </button>
        </div>
      </div>
    </div>
  );
}

// ---------- Dialog shell ----------
function Dialog({ title, onClose, children, wide = false }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  return (
    <div className="fixed inset-0 z-[70] flex items-start justify-center overflow-y-auto bg-black/40 p-4 sm:items-center">
      <div role="dialog" aria-modal="true" aria-label={title} className={`w-full ${wide ? "max-w-2xl" : "max-w-md"} rounded-xl bg-white shadow-xl`}>
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <h2 className="text-lg font-bold text-slate-900">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="text-slate-500 hover:text-slate-800">
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block font-medium text-slate-700">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-slate-500">{hint}</span>}
    </label>
  );
}

// ---------- Choose children ----------
function StudentPicker({
  selected,
  onChange,
  exclude = [],
  disabled,
}: {
  selected: StudentOption[];
  onChange: (students: StudentOption[]) => void;
  exclude?: string[];
  disabled?: boolean;
}) {
  const [text, setText] = useState("");
  const [results, setResults] = useState<{ text: string; students: StudentOption[] }>();
  const [error, setError] = useState("");

  useEffect(() => {
    const term = text.trim();
    if (!term) return;
    let active = true;
    const timer = window.setTimeout(() => {
      searchStudents(term).then(
        (students) => {
          if (active) {
            setResults({ text: term, students });
            setError("");
          }
        },
        (err) => {
          if (active) setError(errorText(err, "Could not search students."));
        },
      );
    }, 300);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [text]);

  const hidden = new Set([...exclude, ...selected.map((s) => s.id)]);
  const term = text.trim();
  const shown = term && results?.text === term ? results.students.filter((s) => !hidden.has(s.id)) : [];
  const searching = Boolean(term) && results?.text !== term && !error;

  return (
    <div className="space-y-2">
      {selected.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {selected.map((s) => (
            <li key={s.id} className="inline-flex items-center gap-1 rounded-full bg-indigo-50 py-1 pl-2.5 pr-1.5 text-xs text-indigo-800">
              {s.first_name} {s.last_name} ({s.admission_no})
              <button
                type="button"
                disabled={disabled}
                onClick={() => onChange(selected.filter((x) => x.id !== s.id))}
                aria-label={`Remove ${s.first_name}`}
                className="rounded-full p-0.5 hover:bg-indigo-100"
              >
                <X size={12} />
              </button>
            </li>
          ))}
        </ul>
      )}
      <input
        className={input}
        placeholder="Search child by name or admission number"
        aria-label="Search child"
        value={text}
        disabled={disabled}
        onChange={(event) => setText(event.target.value)}
      />
      {error && <p role="alert" className="text-xs text-red-600">{error}</p>}
      {searching && <p className="text-xs text-slate-500">Searching…</p>}
      {term && results?.text === term && (
        <ul className="max-h-48 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200">
          {shown.map((s) => (
            <li key={s.id}>
              <button
                type="button"
                disabled={disabled}
                onClick={() => {
                  onChange([...selected, s]);
                  setText("");
                }}
                className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm hover:bg-slate-50"
              >
                <span>
                  {s.first_name} {s.last_name} <span className="text-slate-500">({s.admission_no})</span>
                </span>
                <span className="text-xs text-slate-500">
                  {s.enrollment ? `Class ${s.enrollment.class_name}${s.enrollment.section_name ? `-${s.enrollment.section_name}` : ""}` : "Not enrolled"}
                </span>
              </button>
            </li>
          ))}
          {shown.length === 0 && <li className="px-3 py-2 text-xs text-slate-500">No matching students.</li>}
        </ul>
      )}
    </div>
  );
}

// ---------- Add parent ----------
function AddParentDialog({
  onClose,
  onSaved,
}: {
  onClose: () => void;
  onSaved: (parent: Parent, credentials: ParentCredentials | null) => void;
}) {
  const [children, setChildren] = useState<StudentOption[]>([]);
  const [relationship, setRelationship] = useState<Relationship>("father");
  const [createLogin, setCreateLogin] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (children.length === 0) {
      setError("Choose at least one child.");
      return;
    }
    const f = new FormData(event.currentTarget);
    const text = (name: string) => String(f.get(name) ?? "").trim() || null;
    setSaving(true);
    setError("");
    try {
      const result = await createParentAccount({
        first_name: text("first_name") ?? "",
        last_name: text("last_name"),
        relationship,
        phone: text("phone") ?? "",
        alternate_phone: text("alternate_phone"),
        email: text("email"),
        occupation: text("occupation"),
        address: text("address"),
        student_ids: children.map((c) => c.id),
        create_login: createLogin,
      });
      onSaved(result.parent, result.credentials);
    } catch (err) {
      setError(errorText(err, "Could not add the parent."));
    } finally {
      setSaving(false);
    }
  }

  // Phone fields: keep digits only, at most 10.
  function digitsOnly(event: FormEvent<HTMLInputElement>) {
    const el = event.currentTarget;
    el.value = el.value.replace(/\D/g, "").slice(0, 10);
  }

  return (
    <Dialog title="Add Parent" onClose={onClose} wide>
      <form onSubmit={submit} className="space-y-4 p-5">
        <fieldset disabled={saving} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="First name *">
            <input name="first_name" className={input} required maxLength={100} autoFocus />
          </Field>
          <Field label="Last name">
            <input name="last_name" className={input} maxLength={100} />
          </Field>
          <Field label="Relationship *">
            <select className={input} value={relationship} onChange={(e) => setRelationship(e.target.value as Relationship)}>
              {RELATIONSHIPS.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Phone *">
            <input
              name="phone"
              className={input}
              required
              maxLength={10}
              inputMode="numeric"
              pattern="[0-9]{10}"
              title="Enter a 10-digit phone number"
              onInput={digitsOnly}
            />
          </Field>
          <Field label="Alternate phone">
            <input
              name="alternate_phone"
              className={input}
              maxLength={10}
              inputMode="numeric"
              pattern="[0-9]{10}"
              title="Enter a 10-digit phone number"
              onInput={digitsOnly}
            />
          </Field>
          <Field label="Email" hint="Optional. Not needed to log in.">
            <input name="email" type="email" className={input} maxLength={254} />
          </Field>
          <Field label="Occupation">
            <input name="occupation" className={input} maxLength={120} />
          </Field>
          <Field label="Address">
            <input name="address" className={input} maxLength={2000} />
          </Field>
        </fieldset>

        <div>
          <p className="mb-1 text-sm font-medium text-slate-700">Children *</p>
          <StudentPicker selected={children} onChange={setChildren} disabled={saving} />
          <p className="mt-1 text-xs text-slate-500">
            The name and phone above must match the father / mother saved in each child's admission record, otherwise
            the child is not linked.
          </p>
        </div>

        <label className="flex items-start gap-2 rounded-lg bg-slate-50 p-3 text-sm">
          <input type="checkbox" className="mt-0.5" checked={createLogin} disabled={saving} onChange={(e) => setCreateLogin(e.target.checked)} />
          <span>
            <b>Create parent dashboard login</b>
            <span className="block text-xs text-slate-500">A username (P001…) and password are generated and shown once after saving.</span>
          </span>
        </label>

        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}

        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} disabled={saving} className="rounded-lg px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-100">
            Cancel
          </button>
          <button type="submit" disabled={saving} className={primaryBtn}>
            {saving ? "Saving…" : "Save parent"}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

// ---------- Login for an existing parent ----------
function CreateLoginDialog({
  parent,
  onClose,
  onSaved,
}: {
  parent: Parent;
  onClose: () => void;
  onSaved: (credentials: ParentCredentials) => void;
}) {
  const [email, setEmail] = useState(parent.email ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const result = await createParentLogin(parent.id, email.trim() || null);
      onSaved(result.credentials);
    } catch (err) {
      setError(errorText(err, "Could not create the login."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog title="Create parent login" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4 p-5">
        <p className="text-sm text-slate-600">
          <b>{parentName(parent)}</b> will be able to log in to the parent dashboard and see{" "}
          {parent.student_guardians.map((l) => childLabel(l.students)).join(", ")}.
        </p>
        <Field label="Email" hint="Optional. Leave empty if the parent has no email.">
          <input type="email" className={input} value={email} maxLength={254} disabled={saving} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} disabled={saving} className="rounded-lg px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-100">
            Cancel
          </button>
          <button type="submit" disabled={saving} className={primaryBtn}>
            {saving ? "Creating…" : "Create login"}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

// ---------- Link more children ----------
function LinkChildDialog({
  parent,
  onClose,
  onSaved,
}: {
  parent: Parent;
  onClose: () => void;
  onSaved: (count: number) => void;
}) {
  const [children, setChildren] = useState<StudentOption[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function save() {
    setSaving(true);
    setError("");
    try {
      await linkParentChildren(parent.id, children.map((c) => c.id));
      onSaved(children.length);
    } catch (err) {
      setError(errorText(err, "Could not link the children."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog title={`Link child to ${parentName(parent)}`} onClose={onClose}>
      <div className="space-y-4 p-5">
        <StudentPicker
          selected={children}
          onChange={setChildren}
          exclude={parent.student_guardians.map((l) => l.students.id)}
          disabled={saving}
        />
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} disabled={saving} className="rounded-lg px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-100">
            Cancel
          </button>
          <button type="button" onClick={save} disabled={saving || children.length === 0} className={primaryBtn}>
            {saving ? "Linking…" : "Link"}
          </button>
        </div>
      </div>
    </Dialog>
  );
}
