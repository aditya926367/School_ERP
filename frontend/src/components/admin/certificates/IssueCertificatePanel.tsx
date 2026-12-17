// Issue one certificate: pick a template and a student, create the draft, check it, then lock it.

import { useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { Award, FileCheck2, Lock, Printer, RotateCcw } from "lucide-react";
import DotsLoader from "../../common/DotsLoader";
import { getCertificateTemplates, issueCertificate, lockCertificate } from "../../../../api/admin/certificateApi";
import type { CertificateTemplate, CertificateType, IssuedCertificate } from "../../../../api/admin/certificateApi";
import type { StudentRecord } from "../../../../api/admin/studentApi";
import { StudentPicker } from "./shared";
import { errorText, inputClass, printCertificate } from "./utils";

export default function IssueCertificatePanel({
  title,
  description,
  certificateType,
}: {
  title: string;
  description: string;
  // Only templates of this type are offered; all types when omitted
  certificateType?: CertificateType;
}) {
  const navigate = useNavigate();
  const [templates, setTemplates] = useState<CertificateTemplate[] | null>(null);
  const [templatesError, setTemplatesError] = useState("");
  const [templateId, setTemplateId] = useState("");
  const [student, setStudent] = useState<StudentRecord | null>(null);
  const [remarks, setRemarks] = useState("");
  const [busy, setBusy] = useState<"" | "issue" | "lock">("");
  const [error, setError] = useState("");
  const [issued, setIssued] = useState<IssuedCertificate | null>(null);

  useEffect(() => {
    getCertificateTemplates({ certificate_type: certificateType, active_only: true })
      .then((data) => {
        setTemplates(data.records);
        if (data.records[0]) setTemplateId(data.records[0].id);
      })
      .catch((err) => setTemplatesError(errorText(err, "Could not load certificate templates")));
  }, [certificateType]);

  const academicYearId = student?.enrollment?.academic_year_id ?? "";

  async function handleIssue(e: FormEvent) {
    e.preventDefault();
    if (!student) return setError("Choose a student.");
    if (!academicYearId) return setError("This student is not enrolled in a class this year.");
    setBusy("issue");
    setError("");
    try {
      setIssued(await issueCertificate({ template_id: templateId, student_id: student.id, academic_year_id: academicYearId, remarks: remarks.trim() || null }));
    } catch (err) {
      setError(errorText(err, "Could not issue the certificate"));
    } finally {
      setBusy("");
    }
  }

  async function handleLock() {
    if (!issued) return;
    if (!window.confirm("Lock this certificate? It becomes final and can no longer be changed (only revoked).")) return;
    setBusy("lock");
    setError("");
    try {
      setIssued(await lockCertificate(issued.id));
    } catch (err) {
      setError(errorText(err, "Could not lock the certificate"));
    } finally {
      setBusy("");
    }
  }

  function startOver() {
    setIssued(null);
    setStudent(null);
    setRemarks("");
    setError("");
  }

  return (
    <div className="min-h-screen space-y-6 bg-slate-50 p-4 sm:p-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
        <div>
          <h1 className="text-2xl font-bold bg-gradient-to-r from-indigo-700 via-violet-600 to-fuchsia-600 bg-clip-text text-transparent">{title}</h1>
          <p className="mt-1 text-sm text-slate-500">{description}</p>
        </div>
        <button
          type="button"
          onClick={() => navigate("/manageCertificates")}
          className="inline-flex items-center gap-2 self-start rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          <FileCheck2 size={16} /> All certificates
        </button>
      </div>

      {templatesError && <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{templatesError}</p>}

      {templates === null && !templatesError ? (
        <DotsLoader block label="Loading templates" />
      ) : templates && templates.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <Award size={32} className="mx-auto text-slate-300" />
          <p className="mt-3 font-medium text-slate-800">No active {certificateType ?? ""} certificate template</p>
          <p className="mt-1 text-sm text-slate-500">Create a template first; it sets the wording of the certificate.</p>
          <button type="button" onClick={() => navigate("/createCertificate")} className="mt-4 rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 shadow-md shadow-indigo-500/20 px-4 py-2.5 text-sm font-medium text-white">
            Create template
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <form onSubmit={handleIssue} className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="font-semibold text-slate-900">Certificate details</h2>
            <label className="block text-sm font-medium text-slate-700">
              Template *
              <select required disabled={Boolean(issued)} value={templateId} onChange={(e) => setTemplateId(e.target.value)} className={`${inputClass} mt-1`}>
                {(templates ?? []).map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title} ({t.code})
                  </option>
                ))}
              </select>
            </label>
            <div className="text-sm font-medium text-slate-700">
              Student *
              <div className="mt-1">
                <StudentPicker value={student} onChange={setStudent} disabled={Boolean(issued)} />
              </div>
            </div>
            <label className="block text-sm font-medium text-slate-700">
              Remarks
              <textarea
                rows={3}
                maxLength={2000}
                disabled={Boolean(issued)}
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                className={`${inputClass} mt-1`}
                placeholder="Optional note kept with the certificate"
              />
            </label>
            {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
            {!issued ? (
              <button type="submit" disabled={busy !== ""} className="w-full rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 shadow-md shadow-indigo-500/20 px-4 py-2.5 text-sm font-medium text-white disabled:opacity-60">
                {busy === "issue" ? "Creating…" : "Create certificate"}
              </button>
            ) : (
              <button type="button" onClick={startOver} className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50">
                <RotateCcw size={16} /> Issue another
              </button>
            )}
          </form>

          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-semibold text-slate-900">Preview</h2>
              {issued && (
                <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${issued.status === "issued" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>
                  {issued.status === "issued" ? "Locked · final" : "Draft"}
                </span>
              )}
            </div>
            {!issued ? (
              <p className="py-12 text-center text-sm text-slate-500">The filled-in certificate appears here after you create it.</p>
            ) : (
              <>
                <div className="rounded-lg border-4 border-double border-indigo-500/40 p-6">
                  <h3 className="text-center text-lg font-bold text-indigo-700">{issued.display_title}</h3>
                  <p className="mb-4 text-center text-xs text-slate-500">No. {issued.certificate_no}</p>
                  <p className="whitespace-pre-line font-serif text-sm leading-7 text-slate-800">{issued.rendered_body}</p>
                </div>
                <div className="mt-4 flex flex-wrap justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => printCertificate(issued)}
                    className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <Printer size={16} /> {issued.status === "issued" ? "Print" : "Print draft"}
                  </button>
                  {issued.status === "draft" && (
                    <button
                      type="button"
                      onClick={handleLock}
                      disabled={busy !== ""}
                      className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-60"
                    >
                      <Lock size={16} /> {busy === "lock" ? "Locking…" : "Lock & finalise"}
                    </button>
                  )}
                </div>
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
