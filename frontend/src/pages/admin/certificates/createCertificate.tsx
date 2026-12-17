// Admin > Certificates > Templates (/api/admin/certificates/templates).
// A template sets a certificate's title and wording; {{placeholders}} are filled in when it is issued.

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, Pencil, Power, X, Save, FileText, Send } from "lucide-react";
import DotsLoader from "../../../components/common/DotsLoader";
import {
  CERTIFICATE_PLACEHOLDERS,
  CERTIFICATE_TYPES,
  createCertificateTemplate,
  getCertificateTemplates,
  setCertificateTemplateActive,
  updateCertificateTemplate,
} from "../../../../api/admin/certificateApi";
import type { CertificateTemplate, CertificateType } from "../../../../api/admin/certificateApi";
import { errorText, inputClass } from "../../../components/admin/certificates/utils";

// Starting wording for each type
const STARTER_TEXT: Record<CertificateType, string> = {
  bonafide:
    "This is to certify that {{student_name}} (Admission No. {{admission_no}}), born on {{date_of_birth}}, is a bonafide student of {{school_name}}, studying in Class {{class_name}} {{section_name}} during the academic year {{academic_year}}.",
  character:
    "This is to certify that {{student_name}} (Admission No. {{admission_no}}) was a student of {{school_name}} in Class {{class_name}} during {{academic_year}}. To the best of our knowledge, the student bears a good moral character.",
  transfer:
    "This is to certify that {{student_name}} (Admission No. {{admission_no}}), born on {{date_of_birth}}, studied in Class {{class_name}} {{section_name}} at {{school_name}} during {{academic_year}}. The student has cleared all dues and is granted this transfer certificate on {{issue_date}}.",
  participation:
    "This certificate is awarded to {{student_name}} of Class {{class_name}} {{section_name}} for participating in school activities during {{academic_year}} at {{school_name}}.",
  achievement:
    "This certificate is proudly presented to {{student_name}} of Class {{class_name}} {{section_name}} in recognition of outstanding achievement during {{academic_year}}.",
  custom: "This is to certify that {{student_name}} of Class {{class_name}} …",
};

const typeLabel = (value: string) => CERTIFICATE_TYPES.find((t) => t.value === value)?.label ?? value;

export default function CreateCertificate() {
  const navigate = useNavigate();
  const [templates, setTemplates] = useState<CertificateTemplate[]>([]);
  const [loadedKey, setLoadedKey] = useState("");
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [editing, setEditing] = useState<CertificateTemplate | "new" | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const reload = useCallback(() => setReloadKey((k) => k + 1), []);

  // Loading until the answer for these exact filters arrives
  const requestKey = JSON.stringify([reloadKey]);
  const loading = loadedKey !== requestKey;

  useEffect(() => {
    let cancelled = false;
    getCertificateTemplates()
      .then((data) => {
        if (!cancelled) {
          setTemplates(data.records);
          setError("");
        }
      })
      .catch((err) => !cancelled && setError(errorText(err, "Could not load templates")))
      .finally(() => !cancelled && setLoadedKey(requestKey));
    return () => {
      cancelled = true;
    };
  }, [reloadKey, requestKey]);

  async function toggle(t: CertificateTemplate) {
    setBusyId(t.id);
    setError("");
    try {
      await setCertificateTemplateActive(t.id, !t.is_active);
      reload();
    } catch (err) {
      setError(errorText(err, "Could not change the template status"));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="min-h-screen space-y-6 bg-slate-50 p-4 sm:p-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
        <div>
          <h1 className="text-2xl font-bold bg-gradient-to-r from-indigo-700 via-violet-600 to-fuchsia-600 bg-clip-text text-transparent">Certificate Templates</h1>
          <p className="mt-1 text-sm text-slate-500">Design the wording of each certificate once, then issue it to any student.</p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => navigate("/individualCertificate")}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Send size={16} /> Issue certificate
          </button>
          <button
            type="button"
            onClick={() => setEditing("new")}
            className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 shadow-md shadow-indigo-500/20 px-4 py-2.5 text-sm font-medium text-white"
          >
            <Plus size={16} /> New template
          </button>
        </div>
      </div>

      {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      {loading && templates.length === 0 ? (
        <DotsLoader block label="Loading templates" />
      ) : templates.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <FileText size={32} className="mx-auto text-slate-300" />
          <p className="mt-3 font-medium text-slate-800">No templates yet</p>
          <p className="mt-1 text-sm text-slate-500">Create one for each certificate your school issues (bonafide, character, transfer…).</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {templates.map((t) => (
            <section key={t.id} className={`rounded-xl border border-slate-200 bg-white p-5 shadow-sm ${t.is_active ? "" : "opacity-70"}`}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-semibold text-slate-900">{t.title}</h2>
                    <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-xs font-semibold text-indigo-700">{typeLabel(t.certificate_type)}</span>
                    <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${t.is_active ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>
                      {t.is_active ? "Active" : "Inactive"}
                    </span>
                  </div>
                  <p className="mt-1 font-mono text-xs text-slate-500">{t.code}</p>
                </div>
                <div className="flex gap-1">
                  <button type="button" title="Edit" onClick={() => setEditing(t)} className="rounded-lg p-2 text-slate-500 hover:bg-indigo-50 hover:text-indigo-700">
                    <Pencil size={16} />
                  </button>
                  <button
                    type="button"
                    title={t.is_active ? "Deactivate" : "Activate"}
                    disabled={busyId === t.id}
                    onClick={() => toggle(t)}
                    className="rounded-lg p-2 text-slate-500 hover:bg-amber-50 hover:text-amber-700 disabled:opacity-50"
                  >
                    <Power size={16} />
                  </button>
                </div>
              </div>
              <p className="mt-3 line-clamp-4 whitespace-pre-line text-sm leading-6 text-slate-600">{t.body_template}</p>
            </section>
          ))}
        </div>
      )}

      {editing && (
        <TemplateForm
          template={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            reload();
          }}
        />
      )}
    </div>
  );
}

function TemplateForm({ template, onClose, onSaved }: { template: CertificateTemplate | null; onClose: () => void; onSaved: () => void }) {
  const [type, setType] = useState<CertificateType>((template?.certificate_type as CertificateType) ?? "bonafide");
  const [code, setCode] = useState(template?.code ?? "");
  const [title, setTitle] = useState(template?.title ?? "Bonafide Certificate");
  const [body, setBody] = useState(template?.body_template ?? STARTER_TEXT.bonafide);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const bodyRef = useRef<HTMLTextAreaElement>(null);

  function changeType(next: CertificateType) {
    // Replace the starter text only while it has not been edited
    if (!template && body === STARTER_TEXT[type]) setBody(STARTER_TEXT[next]);
    if (!template && title === `${typeLabel(type)} Certificate`) setTitle(`${typeLabel(next)} Certificate`);
    setType(next);
  }

  function insertPlaceholder(key: string) {
    const el = bodyRef.current;
    const token = `{{${key}}}`;
    if (!el) return setBody((b) => b + token);
    const start = el.selectionStart ?? body.length;
    const end = el.selectionEnd ?? body.length;
    const next = body.slice(0, start) + token + body.slice(end);
    setBody(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + token.length, start + token.length);
    });
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      if (template) await updateCertificateTemplate(template.id, { title: title.trim(), body_template: body.trim() });
      else await createCertificateTemplate({ code: code.trim(), certificate_type: type, title: title.trim(), body_template: body.trim() });
      onSaved();
    } catch (err) {
      setError(errorText(err, "Could not save the template"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <form onSubmit={submit} className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-xl bg-white shadow-xl">
        <div className="flex items-start justify-between border-b border-slate-200 p-5">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">{template ? "Edit template" : "New certificate template"}</h2>
            <p className="mt-1 text-sm text-slate-500">Click a field below to insert it where the cursor is.</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-2 hover:bg-slate-100" aria-label="Close"><X size={18} /></button>
        </div>
        <div className="space-y-4 p-5">
          <div className="grid gap-4 sm:grid-cols-3">
            <label className="text-sm font-medium text-slate-700">
              Type *
              <select disabled={Boolean(template)} value={type} onChange={(e) => changeType(e.target.value as CertificateType)} className={`${inputClass} mt-1`}>
                {CERTIFICATE_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>{t.label}</option>
                ))}
              </select>
            </label>
            <label className="text-sm font-medium text-slate-700">
              Code *
              <input
                required
                disabled={Boolean(template)}
                minLength={2}
                maxLength={60}
                pattern="[A-Za-z0-9_\-]+"
                title="Letters, numbers, hyphens and underscores"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                className={`${inputClass} mt-1`}
                placeholder="e.g. BONAFIDE"
              />
            </label>
            <label className="text-sm font-medium text-slate-700">
              Title *
              <input required minLength={3} maxLength={160} value={title} onChange={(e) => setTitle(e.target.value)} className={`${inputClass} mt-1`} />
            </label>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {CERTIFICATE_PLACEHOLDERS.map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => insertPlaceholder(key)}
                className="rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-1 font-mono text-xs text-indigo-700 hover:bg-indigo-100"
              >
                {key}
              </button>
            ))}
          </div>
          <label className="block text-sm font-medium text-slate-700">
            Wording *
            <textarea
              ref={bodyRef}
              required
              minLength={10}
              maxLength={20000}
              rows={10}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              className={`${inputClass} mt-1 font-serif leading-7`}
            />
          </label>
          {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        </div>
        <div className="flex justify-end gap-2 border-t border-slate-100 bg-slate-50 p-4">
          <button type="button" onClick={onClose} className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700">Cancel</button>
          <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 shadow-md shadow-indigo-500/20 px-4 py-2 text-sm font-medium text-white disabled:opacity-60">
            <Save size={16} /> {saving ? "Saving…" : "Save template"}
          </button>
        </div>
      </form>
    </div>
  );
}
