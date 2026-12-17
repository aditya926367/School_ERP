// src/pages/common/myProfile.tsx
// The signed-in user's own profile, for every role. Account details come from
// GET /api/auth/account and are saved with PATCH /api/auth/account; nothing is
// kept in the browser. Teachers and parents also see their school record
// (read only, from the server).
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { formatDateTime, updateMyAccount, type MyAccount, type MyAccountUpdate } from "../../../api/common/accountApi";
import { getTeacherProfile, type TeacherProfile } from "../../../api/teacher/teacherPortalApi";
import { getParentProfile, toChildSummary, type ParentProfile } from "../../../api/parent/parentPortalApi";
import { getSchoolProfile } from "../../utils/schoolAuth";
import DotsLoader from "../../components/common/DotsLoader";
import { AccountHeader } from "./AccountHeader";
import { roleTitle, useMyAccount } from "./useMyAccount";

// Shown for a missing value instead of an invented one
const NOT_RECORDED = "Not recorded";

const labelStyle =
  "mb-2 block text-[13px] font-semibold uppercase tracking-wide text-gray-500";

const inputStyle =
  "h-[46px] w-full rounded-xl border border-gray-300 bg-white px-4 text-[15px] text-gray-900 outline-none focus:border-[#27348b] focus:ring-2 focus:ring-[#27348b]/15 disabled:bg-gray-50 disabled:text-gray-500";

const primaryBtn =
  "h-[44px] rounded-xl bg-[#27348b] px-6 text-[15px] font-semibold text-white hover:bg-[#1f2a73] disabled:cursor-not-allowed disabled:opacity-60";

const secondaryBtn =
  "h-[44px] rounded-xl border border-gray-300 bg-white px-6 text-[15px] font-semibold text-gray-700 hover:bg-gray-50";

function Field({ id, label, children }: { id?: string; label: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className={labelStyle}>{label}</label>
      {children}
    </div>
  );
}

type Draft = { full_name: string; email: string; phone: string };

const draftOf = (account: MyAccount): Draft => ({
  full_name: account.full_name,
  email: account.email,
  phone: account.phone ?? "",
});

export default function MyProfile() {
  const account = useMyAccount();
  const user = account.data;
  const roleCodes = user?.roles.map((r) => r.code.toLowerCase()) ?? [];
  const isTeacher = roleCodes.includes("teacher");
  const isParent = roleCodes.includes("parent");

  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");

  const editing = draft !== null;

  function update(key: keyof Draft, value: string) {
    if (draft) setDraft({ ...draft, [key]: value });
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!user || !draft) return;

    // Send only what changed
    const changes: MyAccountUpdate = {};
    if (draft.full_name.trim() !== user.full_name) changes.full_name = draft.full_name.trim();
    if (draft.email.trim().toLowerCase() !== user.email) changes.email = draft.email.trim();
    if (draft.phone.trim() !== (user.phone ?? "")) changes.phone = draft.phone.trim() || null;

    if (Object.keys(changes).length === 0) {
      setDraft(null);
      return;
    }
    if (changes.full_name === "") {
      setError("Name is required.");
      return;
    }

    setSaving(true);
    setError("");
    try {
      account.replace(await updateMyAccount(changes));
      setDraft(null);
      setSaved("Profile updated successfully.");
      window.setTimeout(() => setSaved(""), 3000);
      // Refresh the signed-in user's name/email held for this session
      getSchoolProfile().catch(() => undefined);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save your profile.");
    } finally {
      setSaving(false);
    }
  }

  const values = draft ?? (user ? draftOf(user) : { full_name: "", email: "", phone: "" });

  return (
    <div className="max-w-3xl">
      <h1 className="text-[32px] font-bold leading-tight text-gray-900">My Profile</h1>
      <p className="mb-6 mt-1 text-[17px] text-gray-500">
        View and update your personal details
      </p>

      {saved && (
        <div role="status" className="mb-4 rounded-xl bg-green-50 px-4 py-3 text-[14px] font-medium text-green-700">
          {saved}
        </div>
      )}

      <AccountHeader account={account} large />

      {user && (
        <form onSubmit={save} className="rounded-2xl bg-white p-6 shadow-sm">
          <h2 className="mb-5 text-[20px] font-bold text-gray-900">Account Details</h2>

          {error && (
            <div role="alert" className="mb-5 rounded-xl bg-red-50 px-4 py-3 text-[14px] font-medium text-red-700">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <Field id="profile-name" label="Full Name">
              <input
                id="profile-name"
                className={inputStyle}
                value={values.full_name}
                maxLength={180}
                disabled={!editing}
                autoComplete="name"
                onChange={(e) => update("full_name", e.target.value)}
              />
            </Field>
            <Field id="profile-email" label="Email">
              <input
                id="profile-email"
                type="email"
                className={inputStyle}
                value={values.email}
                maxLength={254}
                disabled={!editing}
                autoComplete="email"
                onChange={(e) => update("email", e.target.value)}
              />
            </Field>
            <Field id="profile-phone" label="Phone">
              <input
                id="profile-phone"
                type="tel"
                className={inputStyle}
                value={editing ? values.phone : values.phone || NOT_RECORDED}
                maxLength={30}
                disabled={!editing}
                autoComplete="tel"
                onChange={(e) => update("phone", e.target.value)}
              />
            </Field>
            <Field id="profile-username" label="Username">
              <input id="profile-username" className={inputStyle} value={user.username} disabled />
            </Field>
            <Field id="profile-role" label="Role">
              <input id="profile-role" className={inputStyle} value={roleTitle(user)} disabled />
            </Field>
            <Field id="profile-campus" label="Campus">
              <input id="profile-campus" className={inputStyle} value={user.campus?.name ?? "All campuses"} disabled />
            </Field>
            <Field id="profile-school" label="School">
              <input id="profile-school" className={inputStyle} value={`${user.school.name} (${user.school.school_code})`} disabled />
            </Field>
            <Field id="profile-last-login" label="Last Sign-in">
              <input id="profile-last-login" className={inputStyle} value={formatDateTime(user.last_login_at)} disabled />
            </Field>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <Link to="/myProChangePassword" className="text-[14px] font-semibold text-[#27348b] hover:underline">
              Change password
            </Link>
            <div className="flex gap-3">
              {editing ? (
                <>
                  <button type="button" onClick={() => { setDraft(null); setError(""); }} className={secondaryBtn}>
                    Cancel
                  </button>
                  <button type="submit" disabled={saving} className={primaryBtn}>
                    {saving ? "Saving…" : "Save Changes"}
                  </button>
                </>
              ) : (
                <button type="button" onClick={() => setDraft(draftOf(user))} className={primaryBtn}>
                  Edit Profile
                </button>
              )}
            </div>
          </div>
        </form>
      )}

      {isTeacher && <TeacherRecord />}
      {isParent && <ParentRecord />}
    </div>
  );
}

function useServerRecord<T>(load: () => Promise<T>, failure: string) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    load()
      .then((value) => { if (active) setData(value); })
      .catch((err) => { if (active) setError(err instanceof Error ? err.message : failure); });
    return () => { active = false; };
    // load and failure are fixed for each caller
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return { data, error };
}

function classSectionLabel(item: TeacherProfile["classes"][number]) {
  const name = /^class\b/i.test(item.class_name) ? item.class_name : `Class ${item.class_name}`;
  return `${name}-${item.section_name}`;
}

// Teachers: staff record (read only)
function TeacherRecord() {
  const { data: teacher, error } = useServerRecord(getTeacherProfile, "Could not load staff details");

  return (
    <div className="mt-6 rounded-2xl bg-white p-6 shadow-sm">
      <h2 className="mb-1 text-[20px] font-bold text-gray-900">Staff Details</h2>
      <p className="mb-5 text-[14px] text-gray-500">
        From your staff record. Ask the school admin to correct anything here.
      </p>

      {error ? (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-[14px] text-red-700">{error}</p>
      ) : !teacher ? (
        <DotsLoader size="sm" label="Loading staff details..." />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <Field label="Staff Code"><input className={inputStyle} value={teacher.staff_code || NOT_RECORDED} disabled /></Field>
            <Field label="Designation"><input className={inputStyle} value={teacher.designation ?? NOT_RECORDED} disabled /></Field>
            <Field label="Department"><input className={inputStyle} value={teacher.department ?? NOT_RECORDED} disabled /></Field>
            <Field label="Assigned Campus"><input className={inputStyle} value={teacher.campus?.name ?? NOT_RECORDED} disabled /></Field>
            <Field label="Staff Phone"><input className={inputStyle} value={teacher.phone ?? NOT_RECORDED} disabled /></Field>
            <Field label="Staff Email"><input className={inputStyle} value={teacher.email ?? NOT_RECORDED} disabled /></Field>
          </div>

          <div className="mt-6">
            <h3 className={labelStyle}>
              Classes and Subjects{teacher.academic_year ? ` (${teacher.academic_year.name})` : ""}
            </h3>
            {teacher.classes.length === 0 ? (
              <p className="text-[14px] text-gray-500">
                {teacher.academic_year
                  ? "No classes or subjects are assigned to you yet."
                  : "No current academic year is set."}
              </p>
            ) : (
              <ul className="divide-y divide-gray-100 rounded-xl border border-gray-200">
                {teacher.classes.map((item) => (
                  <li key={item.section_id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-[14px]">
                    <span className="font-semibold text-gray-900">{classSectionLabel(item)}</span>
                    <span className="text-gray-600">
                      {item.subjects.length > 0 ? item.subjects.join(", ") : "No subject"}
                      {item.is_class_teacher ? " · Class teacher" : ""}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </div>
  );
}

// Parents: guardian record and linked children (read only)
function ParentRecord() {
  const { data: parent, error } = useServerRecord<ParentProfile>(getParentProfile, "Could not load your details");
  const children = parent ? parent.student_guardians.map(toChildSummary) : [];

  return (
    <>
      <div className="mt-6 rounded-2xl bg-white p-6 shadow-sm">
        <h2 className="mb-1 text-[20px] font-bold text-gray-900">Guardian Details</h2>
        <p className="mb-5 text-[14px] text-gray-500">From the school&apos;s records. To correct anything here, please contact the school office.</p>
        {error ? (
          <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-[14px] text-red-700">{error}</p>
        ) : !parent ? (
          <DotsLoader size="sm" label="Loading your details" />
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <Field label="Relationship">
              <input
                className={inputStyle}
                value={parent.relationship ? `${parent.relationship[0].toUpperCase()}${parent.relationship.slice(1)}` : NOT_RECORDED}
                disabled
              />
            </Field>
            <Field label="Phone"><input className={inputStyle} value={parent.phone ?? NOT_RECORDED} disabled /></Field>
            <Field label="Alternate Phone"><input className={inputStyle} value={parent.alternate_phone ?? NOT_RECORDED} disabled /></Field>
            <Field label="Occupation"><input className={inputStyle} value={parent.occupation ?? NOT_RECORDED} disabled /></Field>
            <div className="sm:col-span-2">
              <Field label="Address"><input className={inputStyle} value={parent.address ?? NOT_RECORDED} disabled /></Field>
            </div>
          </div>
        )}
      </div>

      {parent && (
        <div className="mt-6 rounded-2xl bg-white p-6 shadow-sm">
          <h2 className="mb-4 text-[20px] font-bold text-gray-900">Linked Children</h2>
          {children.length === 0 ? (
            <p className="text-[14px] text-gray-500">No children are linked to your account yet.</p>
          ) : (
            <ul className="divide-y divide-gray-100 rounded-xl border border-gray-200">
              {children.map((child) => (
                <li key={child.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-[14px]">
                  <span className="font-semibold text-gray-900">{child.name}</span>
                  <span className="text-gray-600">
                    {child.enrollment?.class_name
                      ? `Class ${child.enrollment.class_name}${child.enrollment.section_name ? `-${child.enrollment.section_name}` : ""}`
                      : "Not enrolled this year"}
                    {child.is_primary ? " · Primary guardian" : ""}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </>
  );
}
