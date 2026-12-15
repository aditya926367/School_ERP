// src/pages/common/myProfile.tsx
import { useEffect, useState } from "react";
import { getCurrentUser, loadSaved, saveValue } from "../../utils/currentUser";
import { getTeacherProfile, type TeacherProfile } from "../../../api/teacherPortalApi";
import { getParentProfile, toChildSummary, type ParentProfile } from "../../../api/parentPortalApi";
import DotsLoader from "../../components/common/DotsLoader";

// Local profile edits are kept per school + user, so another account on
// the same browser never sees them.
function accountKey() {
  try {
    const user = JSON.parse(localStorage.getItem("logged_in_user") || "{}");
    return user.id && user.schoolId ? `${user.schoolId}:${user.id}` : "anonymous";
  } catch {
    return "anonymous";
  }
}

// Shown for a missing value instead of an invented one
const NOT_RECORDED = "Not recorded";

function classSectionLabel(item: TeacherProfile["classes"][number]) {
  const name = /^class\b/i.test(item.class_name) ? item.class_name : `Class ${item.class_name}`;
  return `${name}-${item.section_name}`;
}

type Profile = {
  name: string;
  email: string;
  phone: string;
};

const labelStyle =
  "mb-2 block text-[13px] font-semibold uppercase tracking-wide text-gray-500";

const inputStyle =
  "h-[46px] w-full rounded-xl border border-gray-300 bg-white px-4 text-[15px] text-gray-900 outline-none focus:border-[#27348b] focus:ring-2 focus:ring-[#27348b]/15 disabled:bg-gray-50 disabled:text-gray-500";

const primaryBtn =
  "h-[44px] rounded-xl bg-[#27348b] px-6 text-[15px] font-semibold text-white hover:bg-[#1f2a73]";

const secondaryBtn =
  "h-[44px] rounded-xl border border-gray-300 bg-white px-6 text-[15px] font-semibold text-gray-700 hover:bg-gray-50";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className={labelStyle}>{label}</label>
      {children}
    </div>
  );
}

export default function MyProfile() {
  // Who is logged in (role decides name, title and the extra detail)
  const user = getCurrentUser();
  const storageKey = `profile_${user.role}:${accountKey()}`;

  // Teachers: staff details from the server (read only)
  const isTeacher = user.role === "teacher";
  const [teacher, setTeacher] = useState<TeacherProfile | null>(null);
  const [teacherError, setTeacherError] = useState("");

  useEffect(() => {
    if (!isTeacher) return;
    let active = true;
    getTeacherProfile()
      .then((data) => {
        if (active) setTeacher(data);
      })
      .catch((error) => {
        if (active) setTeacherError(error instanceof Error ? error.message : "Could not load staff details");
      });
    return () => {
      active = false;
    };
  }, [isTeacher]);

  // Parents: guardian record from the server (read only; there is no
  // profile update API for parents, so nothing is edited or saved here)
  const isParent = user.role === "parent";
  const [parent, setParent] = useState<ParentProfile | null>(null);
  const [parentError, setParentError] = useState("");

  useEffect(() => {
    if (!isParent) return;
    let active = true;
    getParentProfile()
      .then((data) => {
        if (active) setParent(data);
      })
      .catch((error) => {
        if (active) setParentError(error instanceof Error ? error.message : "Could not load your details");
      });
    return () => {
      active = false;
    };
  }, [isParent]);

  const startProfile: Profile = loadSaved<Profile>(storageKey, {
    name: user.name,
    email: user.email,
    phone: user.phone,
  });

  const [profile, setProfile] = useState<Profile>(startProfile);
  const [draft, setDraft] = useState<Profile>(startProfile);
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState(false);

  function update(key: keyof Profile, value: string) {
    setDraft({ ...draft, [key]: value });
  }

  function save() {
    // TODO: call your API here (e.g. PUT /api/profile)
    saveValue(storageKey, draft);
    setProfile(draft);
    setEditing(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  }

  function cancel() {
    setDraft(profile);
    setEditing(false);
  }

  if (isParent) {
    return <ParentProfileView title={user.title} parent={parent} error={parentError} />;
  }

  const initials = profile.name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="max-w-3xl">
      <h1 className="text-[32px] font-bold leading-tight text-gray-900">My Profile</h1>
      <p className="mb-6 mt-1 text-[17px] text-gray-500">
        View and update your personal details
      </p>

      {saved && (
        <div className="mb-4 rounded-xl bg-green-50 px-4 py-3 text-[14px] font-medium text-green-700">
          Profile updated successfully.
        </div>
      )}

      {/* Card: identity */}
      <div className="mb-6 flex items-center gap-4 rounded-2xl bg-white p-6 shadow-sm">
        <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-[#27348b] text-[22px] font-bold text-white">
          {initials}
        </div>
        <div className="min-w-0">
          <div className="truncate text-[20px] font-bold text-gray-900">
            {profile.name}
          </div>
          <div className="text-[15px] text-gray-500">{user.title}</div>
        </div>
      </div>

      {/* Card: details */}
      <div className="rounded-2xl bg-white p-6 shadow-sm">
        <h2 className="mb-5 text-[20px] font-bold text-gray-900">Personal Details</h2>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Field label="Full Name">
            <input
              className={inputStyle}
              value={draft.name}
              disabled={!editing}
              onChange={(e) => update("name", e.target.value)}
            />
          </Field>
          <Field label="Email">
            <input
              type="email"
              className={inputStyle}
              value={draft.email}
              disabled={!editing}
              onChange={(e) => update("email", e.target.value)}
            />
          </Field>
          <Field label="Phone">
            <input
              className={inputStyle}
              value={draft.phone}
              disabled={!editing}
              onChange={(e) => update("phone", e.target.value)}
            />
          </Field>
          <Field label="Role">
            <input className={inputStyle} value={user.title} disabled />
          </Field>
          <Field label="Campus">
            <input
              className={inputStyle}
              value={isTeacher ? (teacher ? teacher.campus?.name ?? NOT_RECORDED : "") : user.campus}
              disabled
            />
          </Field>
          <Field label={isTeacher ? "Department" : user.extraLabel}>
            <input
              className={inputStyle}
              value={isTeacher ? (teacher ? teacher.department ?? NOT_RECORDED : "") : user.extraValue}
              disabled
            />
          </Field>
        </div>

        <div className="mt-6 flex justify-end gap-3">
          {editing ? (
            <>
              <button onClick={cancel} className={secondaryBtn}>
                Cancel
              </button>
              <button onClick={save} className={primaryBtn}>
                Save Changes
              </button>
            </>
          ) : (
            <button onClick={() => setEditing(true)} className={primaryBtn}>
              Edit Profile
            </button>
          )}
        </div>
      </div>

      {/* Card: teaching details (teachers, read only, from the staff record) */}
      {isTeacher && (
        <div className="mt-6 rounded-2xl bg-white p-6 shadow-sm">
          <h2 className="mb-1 text-[20px] font-bold text-gray-900">Staff Details</h2>
          <p className="mb-5 text-[14px] text-gray-500">
            From your staff record. Ask the school admin to correct anything here.
          </p>

          {teacherError ? (
            <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-[14px] text-red-700">
              {teacherError}
            </p>
          ) : !teacher ? (
            <p className="text-[14px] text-gray-500"><DotsLoader size="sm" label="Loading staff details..." /></p>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <Field label="Staff Code">
                  <input className={inputStyle} value={teacher.staff_code || NOT_RECORDED} disabled />
                </Field>
                <Field label="Designation">
                  <input className={inputStyle} value={teacher.designation ?? NOT_RECORDED} disabled />
                </Field>
                <Field label="Department">
                  <input className={inputStyle} value={teacher.department ?? NOT_RECORDED} disabled />
                </Field>
                <Field label="Assigned Campus">
                  <input className={inputStyle} value={teacher.campus?.name ?? NOT_RECORDED} disabled />
                </Field>
                <Field label="Staff Phone">
                  <input className={inputStyle} value={teacher.phone ?? NOT_RECORDED} disabled />
                </Field>
                <Field label="Staff Email">
                  <input className={inputStyle} value={teacher.email ?? NOT_RECORDED} disabled />
                </Field>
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
      )}
    </div>
  );
}
// Parent: read-only details from GET /api/parent/profile
function ParentProfileView({ title, parent, error }: { title: string; parent: ParentProfile | null; error: string }) {
  const name = parent ? [parent.first_name, parent.last_name].filter(Boolean).join(" ") : "";
  const children = parent ? parent.student_guardians.map(toChildSummary) : [];
  return (
    <div className="max-w-3xl">
      <h1 className="text-[32px] font-bold leading-tight text-gray-900">My Profile</h1>
      <p className="mb-6 mt-1 text-[17px] text-gray-500">Your details as recorded by the school</p>

      {error ? (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-[14px] text-red-700">{error}</p>
      ) : !parent ? (
        <div className="rounded-2xl bg-white p-6 shadow-sm">
          <DotsLoader block label="Loading your details" />
        </div>
      ) : (
        <>
          <div className="mb-6 flex items-center gap-4 rounded-2xl bg-white p-6 shadow-sm">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-[#27348b] text-[22px] font-bold text-white">
              {name.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0">
              <div className="truncate text-[20px] font-bold text-gray-900">{name}</div>
              <div className="text-[15px] text-gray-500">
                {title}
                {parent.relationship ? ` · ${parent.relationship[0].toUpperCase()}${parent.relationship.slice(1)}` : ""}
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-white p-6 shadow-sm">
            <h2 className="mb-1 text-[20px] font-bold text-gray-900">Guardian Details</h2>
            <p className="mb-5 text-[14px] text-gray-500">To correct anything here, please contact the school office.</p>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <Field label="Full Name"><input className={inputStyle} value={name || NOT_RECORDED} disabled /></Field>
              <Field label="Username"><input className={inputStyle} value={parent.users?.username ?? NOT_RECORDED} disabled /></Field>
              <Field label="Email"><input className={inputStyle} value={parent.email ?? parent.users?.email ?? NOT_RECORDED} disabled /></Field>
              <Field label="Phone"><input className={inputStyle} value={parent.phone ?? NOT_RECORDED} disabled /></Field>
              <Field label="Alternate Phone"><input className={inputStyle} value={parent.alternate_phone ?? NOT_RECORDED} disabled /></Field>
              <Field label="Occupation"><input className={inputStyle} value={parent.occupation ?? NOT_RECORDED} disabled /></Field>
              <div className="sm:col-span-2">
                <Field label="Address"><input className={inputStyle} value={parent.address ?? NOT_RECORDED} disabled /></Field>
              </div>
            </div>
          </div>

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
        </>
      )}
    </div>
  );
}
