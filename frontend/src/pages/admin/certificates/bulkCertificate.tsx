// Admin > Certificates > Bulk: issue one template to many students of a class / section.
// Each student gets a draft via POST /api/admin/certificates/issue; lock them from Manage / Lock.

import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Users, CheckCircle2, XCircle, FileCheck2 } from "lucide-react";
import DotsLoader from "../../../components/common/DotsLoader";
import { getCertificateTemplates, issueCertificate } from "../../../../api/admin/certificateApi";
import type { CertificateTemplate } from "../../../../api/admin/certificateApi";
import { getAllStudentRecords, getStudentFormOptions } from "../../../../api/admin/studentApi";
import type { StudentFormOptions, StudentRecord } from "../../../../api/admin/studentApi";
import { errorText, inputClass, studentName } from "../../../components/admin/certificates/utils";

type Outcome = { ok: boolean; message: string };

export default function BulkCertificate() {
  const navigate = useNavigate();
  const [templates, setTemplates] = useState<CertificateTemplate[]>([]);
  const [options, setOptions] = useState<StudentFormOptions | null>(null);
  const [setupError, setSetupError] = useState("");

  const [templateId, setTemplateId] = useState("");
  const [classId, setClassId] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [remarks, setRemarks] = useState("");

  // Students of the chosen class / section; `key` says which choice they belong to
  const [loaded, setLoaded] = useState<{ key: string; students: StudentRecord[] }>({ key: "", students: [] });
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [outcomes, setOutcomes] = useState<Record<string, Outcome>>({});

  useEffect(() => {
    Promise.all([getCertificateTemplates({ active_only: true }), getStudentFormOptions()])
      .then(([t, o]) => {
        setTemplates(t.records);
        if (t.records[0]) setTemplateId(t.records[0].id);
        setOptions(o);
      })
      .catch((err) => setSetupError(errorText(err, "Could not load templates and classes")));
  }, []);

  const studentsKey = classId ? `${classId}|${sectionId}` : "";
  const students = loaded.key === studentsKey ? loaded.students : [];
  const loadingStudents = Boolean(classId) && loaded.key !== studentsKey;

  useEffect(() => {
    if (!studentsKey) return;
    let cancelled = false;
    getAllStudentRecords({ class_id: classId, section_id: sectionId || undefined, status: "active" })
      .then((list) => {
        if (cancelled) return;
        setLoaded({ key: studentsKey, students: list });
        setSelected(new Set(list.map((s) => s.id)));
      })
      .catch((err) => {
        if (cancelled) return;
        setLoaded({ key: studentsKey, students: [] });
        setSetupError(errorText(err, "Could not load students"));
      });
    return () => {
      cancelled = true;
    };
  }, [studentsKey, classId, sectionId]);

  // A new class or section starts with a clean slate
  function chooseGroup(nextClassId: string, nextSectionId: string) {
    setClassId(nextClassId);
    setSectionId(nextSectionId);
    setSelected(new Set());
    setOutcomes({});
  }

  const sections = options?.classes.find((c) => c.id === classId)?.sections ?? [];
  const allSelected = students.length > 0 && selected.size === students.length;

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function runBulk() {
    const targets = students.filter((s) => selected.has(s.id));
    if (!templateId || targets.length === 0) return;
    if (!window.confirm(`Create ${targets.length} draft certificate(s)?`)) return;
    setRunning(true);
    setProgress(0);
    setOutcomes({});
    // One at a time so the server is not flooded and each result is shown
    for (const [i, s] of targets.entries()) {
      let outcome: Outcome;
      if (!s.enrollment?.academic_year_id) {
        outcome = { ok: false, message: "Not enrolled this year" };
      } else {
        try {
          const cert = await issueCertificate({
            template_id: templateId,
            student_id: s.id,
            academic_year_id: s.enrollment.academic_year_id,
            remarks: remarks.trim() || null,
          });
          outcome = { ok: true, message: cert.certificate_no };
        } catch (err) {
          outcome = { ok: false, message: errorText(err, "Failed") };
        }
      }
      setOutcomes((prev) => ({ ...prev, [s.id]: outcome }));
      setProgress(i + 1);
    }
    setRunning(false);
  }

  const done = Object.values(outcomes);
  const succeeded = done.filter((o) => o.ok).length;
  const failed = done.length - succeeded;

  return (
    <div className="min-h-screen space-y-6 bg-slate-50 p-4 sm:p-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
        <div>
          <h1 className="text-2xl font-bold bg-gradient-to-r from-indigo-700 via-violet-600 to-fuchsia-600 bg-clip-text text-transparent">Bulk Certificates</h1>
          <p className="mt-1 text-sm text-slate-500">Create draft certificates for a whole class or section in one go.</p>
        </div>
        <button
          type="button"
          onClick={() => navigate("/lockUnlockCertificate")}
          className="inline-flex items-center gap-2 self-start rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          <FileCheck2 size={16} /> Review & lock drafts
        </button>
      </div>

      {setupError && <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{setupError}</p>}

      <section className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-4">
        <label className="text-sm font-medium text-slate-700">
          Template *
          <select value={templateId} onChange={(e) => setTemplateId(e.target.value)} disabled={running} className={`${inputClass} mt-1`}>
            {templates.length === 0 && <option value="">No active templates</option>}
            {templates.map((t) => (
              <option key={t.id} value={t.id}>{t.title}</option>
            ))}
          </select>
        </label>
        <label className="text-sm font-medium text-slate-700">
          Class *
          <select value={classId} onChange={(e) => chooseGroup(e.target.value, "")} disabled={running} className={`${inputClass} mt-1`}>
            <option value="">Select class</option>
            {(options?.classes ?? []).map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </label>
        <label className="text-sm font-medium text-slate-700">
          Section
          <select value={sectionId} onChange={(e) => chooseGroup(classId, e.target.value)} disabled={!classId || running} className={`${inputClass} mt-1`}>
            <option value="">All sections</option>
            {sections.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </label>
        <label className="text-sm font-medium text-slate-700">
          Remarks
          <input value={remarks} maxLength={2000} onChange={(e) => setRemarks(e.target.value)} disabled={running} className={`${inputClass} mt-1`} placeholder="Optional, same for all" />
        </label>
      </section>

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4">
          <div className="flex items-center gap-2 text-sm text-slate-700">
            <Users size={16} />
            {classId ? `${selected.size} of ${students.length} students selected` : "Choose a class to list its students"}
            {loadingStudents && <DotsLoader size="sm" />}
          </div>
          <div className="flex items-center gap-3">
            {done.length > 0 && (
              <span className="text-sm text-slate-600">
                {running ? `Working… ${progress}/${selected.size}` : `${succeeded} created${failed ? `, ${failed} failed` : ""}`}
              </span>
            )}
            <button
              type="button"
              onClick={runBulk}
              disabled={running || !templateId || selected.size === 0}
              className="rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 shadow-md shadow-indigo-500/20 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
            >
              {running ? "Creating…" : `Create ${selected.size} certificate${selected.size === 1 ? "" : "s"}`}
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-left text-sm">
            <thead className="bg-gray-50 text-xs uppercase text-gray-500">
              <tr>
                <th className="w-10 px-4 py-3">
                  <input
                    type="checkbox"
                    aria-label="Select all"
                    checked={allSelected}
                    disabled={running || students.length === 0}
                    onChange={() => setSelected(allSelected ? new Set() : new Set(students.map((s) => s.id)))}
                  />
                </th>
                <th className="px-4 py-3 font-semibold">Student</th>
                <th className="px-4 py-3 font-semibold">Admission No</th>
                <th className="px-4 py-3 font-semibold">Class</th>
                <th className="px-4 py-3 font-semibold">Result</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {students.map((s) => {
                const o = outcomes[s.id];
                return (
                  <tr key={s.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <input type="checkbox" checked={selected.has(s.id)} disabled={running} onChange={() => toggle(s.id)} aria-label={`Select ${studentName(s)}`} />
                    </td>
                    <td className="px-4 py-3 font-medium capitalize text-slate-900">{studentName(s)}</td>
                    <td className="px-4 py-3 text-slate-600">{s.admission_no}</td>
                    <td className="px-4 py-3 text-slate-600">
                      {s.enrollment ? `${s.enrollment.class_name}${s.enrollment.section_name ? ` ${s.enrollment.section_name}` : ""}` : "—"}
                    </td>
                    <td className="px-4 py-3">
                      {o && (
                        <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${o.ok ? "text-emerald-700" : "text-red-600"}`}>
                          {o.ok ? <CheckCircle2 size={14} /> : <XCircle size={14} />}
                          {o.message}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
              {classId && !loadingStudents && students.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-12 text-center text-sm text-slate-500">No active students in this class.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
