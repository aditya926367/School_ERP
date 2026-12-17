// Admin > Settings: read from and saved to /api/admin/system-settings.
// School name / contact details live in School Profile; the current academic year in Academic Years.

import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { Settings2, School, CalendarDays, Bell, ShieldCheck, Hash, Save, RotateCcw, CheckCircle2, ExternalLink } from "lucide-react";
import PageHeader from "../../components/common/PageHeader";
import DotsLoader from "../../components/common/DotsLoader";
import { getSystemSettings, updateSystemSettings } from "../../../api/admin/systemSettingApi";
import type { DateFormat, SettingsUpdate, SystemSettings } from "../../../api/admin/systemSettingApi";

type SettingsTab = "general" | "academic" | "notifications" | "formats" | "security";

type FormState = {
  date_format: DateFormat;
  term_start: string;
  term_end: string;
  minimum_attendance_percentage: string;
  email_notifications: boolean;
  sms_notifications: boolean;
  whatsapp_notifications: boolean;
  in_app_notifications: boolean;
  admission_prefix: string;
  student_id_prefix: string;
  receipt_prefix: string;
  invoice_prefix: string;
};

const DATE_FORMATS: DateFormat[] = ["DD/MM/YYYY", "MM/DD/YYYY", "YYYY-MM-DD", "DD-MM-YYYY"];

const tabs: { id: SettingsTab; label: string; icon: typeof Settings2 }[] = [
  { id: "general", label: "General", icon: School },
  { id: "academic", label: "Academic", icon: CalendarDays },
  { id: "notifications", label: "Notifications", icon: Bell },
  { id: "formats", label: "ID & Receipt Formats", icon: Hash },
  { id: "security", label: "Security", icon: ShieldCheck },
];

const inputClass =
  "mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/10 disabled:bg-slate-50 disabled:text-slate-500";
const labelClass = "block text-sm font-medium text-slate-700";

function toForm(s: SystemSettings): FormState {
  return {
    date_format: (s.general.date_format as DateFormat) ?? "DD/MM/YYYY",
    term_start: s.academic.term_start ?? "",
    term_end: s.academic.term_end ?? "",
    minimum_attendance_percentage: String(s.academic.minimum_attendance_percentage ?? 75),
    email_notifications: s.communication.email_notifications,
    sms_notifications: s.communication.sms_notifications,
    whatsapp_notifications: s.communication.whatsapp_notifications,
    in_app_notifications: s.communication.in_app_notifications,
    admission_prefix: s.student.admission_prefix,
    student_id_prefix: s.student.student_id_prefix,
    receipt_prefix: s.finance.receipt_prefix,
    invoice_prefix: s.finance.invoice_prefix,
  };
}

// Only the fields that changed are sent
function changesBetween(before: FormState, after: FormState): SettingsUpdate {
  const changes: SettingsUpdate = {};
  if (after.date_format !== before.date_format) changes.date_format = after.date_format;
  if (after.term_start !== before.term_start) changes.term_start = after.term_start || null;
  if (after.term_end !== before.term_end) changes.term_end = after.term_end || null;
  if (after.minimum_attendance_percentage !== before.minimum_attendance_percentage) {
    changes.minimum_attendance_percentage = Math.round(Number(after.minimum_attendance_percentage) * 100) / 100;
  }
  (["email_notifications", "sms_notifications", "whatsapp_notifications", "in_app_notifications"] as const).forEach((key) => {
    if (after[key] !== before[key]) changes[key] = after[key];
  });
  (["admission_prefix", "student_id_prefix", "receipt_prefix", "invoice_prefix"] as const).forEach((key) => {
    if (after[key].trim().toUpperCase() !== before[key]) changes[key] = after[key].trim();
  });
  return changes;
}

export default function SystemSettingsPage() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<SettingsTab>("general");
  const [settings, setSettings] = useState<SystemSettings | null>(null);
  const [form, setForm] = useState<FormState | null>(null);
  const [loadError, setLoadError] = useState("");
  const [saveError, setSaveError] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    getSystemSettings()
      .then((data) => {
        if (cancelled) return;
        setSettings(data);
        setForm(toForm(data));
        setLoadError("");
      })
      .catch((err) => {
        if (!cancelled) setLoadError(err instanceof Error ? err.message : "Could not load settings");
      });
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  useEffect(() => {
    if (!saved) return;
    const timer = window.setTimeout(() => setSaved(false), 2500);
    return () => window.clearTimeout(timer);
  }, [saved]);

  const original = useMemo(() => (settings ? toForm(settings) : null), [settings]);
  const changes = original && form ? changesBetween(original, form) : {};
  const dirty = Object.keys(changes).length > 0;

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => (current ? { ...current, [key]: value } : current));
    setSaved(false);
    setSaveError("");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!settings || !dirty) return;
    if (form && form.term_start && form.term_end && form.term_end < form.term_start) {
      setSaveError("Term end cannot be before term start.");
      return;
    }
    setSaving(true);
    setSaveError("");
    try {
      await updateSystemSettings(settings.version, changes);
      const fresh = await getSystemSettings();
      setSettings(fresh);
      setForm(toForm(fresh));
      setSaved(true);
    } catch (err) {
      setSaveError(
        err instanceof Error
          ? `${err.message}${/version|changed|conflict/i.test(err.message) ? " Reload to see the latest settings." : ""}`
          : "Could not save settings"
      );
    } finally {
      setSaving(false);
    }
  }

  function discardChanges() {
    if (original) setForm(original);
    setSaveError("");
  }

  const toggle = (
    key: "email_notifications" | "sms_notifications" | "whatsapp_notifications" | "in_app_notifications",
    title: string,
    description: string
  ) => (
    <label key={key} className="flex cursor-pointer items-start justify-between gap-4 rounded-lg border border-slate-200 p-4">
      <span>
        <span className="block text-sm font-semibold text-slate-800">{title}</span>
        <span className="mt-1 block text-sm text-slate-500">{description}</span>
      </span>
      <input
        type="checkbox"
        checked={form?.[key] ?? false}
        onChange={(event) => update(key, event.target.checked)}
        className="mt-1 h-4 w-4 accent-indigo-600"
      />
    </label>
  );

  const prefixInput = (key: "admission_prefix" | "student_id_prefix" | "receipt_prefix" | "invoice_prefix", label: string) => (
    <label className={labelClass}>
      {label}
      <input
        required
        maxLength={30}
        pattern="[A-Za-z0-9_\-]+"
        title="Letters, numbers, hyphens and underscores"
        value={form?.[key] ?? ""}
        onChange={(e) => update(key, e.target.value.toUpperCase())}
        className={inputClass}
      />
    </label>
  );

  if (!form && !loadError) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center bg-slate-50 p-6">
        <DotsLoader block size="lg" label="Loading settings" />
      </div>
    );
  }

  return (
    <div className="min-h-screen space-y-6 bg-slate-50 p-4 sm:p-6">
      <PageHeader title="Admin Settings" description="Academic settings, notification channels and number formats for your school" />

      {loadError && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          Could not load settings: {loadError}{" "}
          <button type="button" onClick={() => setReloadKey((k) => k + 1)} className="font-medium underline">
            Try again
          </button>
        </div>
      )}

      {form && settings && (
        <form onSubmit={handleSubmit} className="space-y-5">
          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="flex flex-col gap-4 border-b border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
              <div className="flex flex-wrap gap-2">
                {tabs.map((tab) => {
                  const Icon = tab.icon;
                  const on = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition ${
                        on ? "bg-gradient-to-r from-indigo-600 to-violet-600 shadow-md shadow-indigo-500/20 text-white" : "text-slate-600 hover:bg-slate-100"
                      }`}
                    >
                      <Icon size={16} />
                      {tab.label}
                    </button>
                  );
                })}
              </div>
              <p className="text-xs text-slate-500">
                Last saved {new Date(settings.updated_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}
              </p>
            </div>

            <div className="space-y-5 p-4 sm:p-5">
              {activeTab === "general" && (
                <>
                  <LinkCard
                    title="School name, logo and contact details"
                    description="Edit these on the School Profile page."
                    onClick={() => navigate("/admin/school-profile")}
                  />
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className={labelClass}>
                      Timezone
                      <input disabled value={settings.general.timezone} className={inputClass} />
                      <span className="mt-1 block text-xs text-slate-500">Set for the school; cannot be changed here.</span>
                    </label>
                    <label className={labelClass}>
                      Date format
                      <select
                        value={form.date_format}
                        onChange={(e) => update("date_format", e.target.value as DateFormat)}
                        className={inputClass}
                      >
                        {DATE_FORMATS.map((f) => (
                          <option key={f}>{f}</option>
                        ))}
                      </select>
                    </label>
                  </div>
                </>
              )}

              {activeTab === "academic" && (
                <>
                  <LinkCard
                    title="Current academic year"
                    description="Create years and choose the current one on the Academic Years page."
                    onClick={() => navigate("/admin/academic-years")}
                  />
                  <div className="grid gap-4 sm:grid-cols-3">
                    <label className={labelClass}>
                      Term start
                      <input type="date" value={form.term_start} onChange={(e) => update("term_start", e.target.value)} className={inputClass} />
                    </label>
                    <label className={labelClass}>
                      Term end
                      <input
                        type="date"
                        min={form.term_start || undefined}
                        value={form.term_end}
                        onChange={(e) => update("term_end", e.target.value)}
                        className={inputClass}
                      />
                    </label>
                    <label className={labelClass}>
                      Minimum attendance (%)
                      <input
                        type="number"
                        required
                        min={0}
                        max={100}
                        step={0.01}
                        value={form.minimum_attendance_percentage}
                        onChange={(e) => update("minimum_attendance_percentage", e.target.value)}
                        className={inputClass}
                      />
                    </label>
                  </div>
                </>
              )}

              {activeTab === "notifications" && (
                <div className="grid gap-3 sm:grid-cols-2">
                  {toggle("in_app_notifications", "In-app notifications", "Show alerts in the notification bell for every portal.")}
                  {toggle("email_notifications", "Email notifications", "Send important updates to registered email addresses.")}
                  {toggle("sms_notifications", "SMS notifications", "Send short alerts by SMS to registered phone numbers.")}
                  {toggle("whatsapp_notifications", "WhatsApp notifications", "Send alerts on WhatsApp to registered phone numbers.")}
                </div>
              )}

              {activeTab === "formats" && (
                <div className="grid gap-4 sm:grid-cols-2">
                  {prefixInput("admission_prefix", "Admission number prefix")}
                  {prefixInput("student_id_prefix", "Student ID prefix")}
                  {prefixInput("receipt_prefix", "Fee receipt prefix")}
                  {prefixInput("invoice_prefix", "Invoice prefix")}
                </div>
              )}

              {activeTab === "security" && (
                <div className="space-y-3">
                  <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-600">
                    Security settings are managed by the platform and shown here for reference.
                  </p>
                  <ReadOnlyRow label="Session timeout" value={`${settings.security.session_timeout_mins} minutes`} />
                  <ReadOnlyRow label="Strong passwords required" value={settings.security.require_strong_passwords ? "Yes" : "No"} />
                  <ReadOnlyRow label="Two-factor sign-in for admins" value={settings.security.two_factor_for_admins ? "Yes" : "No"} />
                </div>
              )}
            </div>
          </section>

          {saveError && (
            <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {saveError}
            </p>
          )}

          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-end">
            {saved && (
              <span className="inline-flex items-center gap-2 text-sm font-medium text-emerald-700">
                <CheckCircle2 size={16} /> Settings saved
              </span>
            )}
            <button
              type="button"
              onClick={discardChanges}
              disabled={!dirty || saving}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <RotateCcw size={16} /> Discard changes
            </button>
            <button
              type="submit"
              disabled={!dirty || saving}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 shadow-md shadow-indigo-500/20 px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50"
            >
              <Save size={16} /> {saving ? "Saving…" : "Save settings"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

function LinkCard({ title, description, onClick }: { title: string; description: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center justify-between gap-4 rounded-lg border border-dashed border-slate-300 p-4 text-left hover:bg-slate-50"
    >
      <span>
        <span className="block text-sm font-semibold text-slate-800">{title}</span>
        <span className="mt-1 block text-sm text-slate-500">{description}</span>
      </span>
      <ExternalLink size={16} className="shrink-0 text-slate-400" />
    </button>
  );
}

function ReadOnlyRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex items-center justify-between rounded-lg border border-slate-200 p-4 text-sm">
      <span className="text-slate-600">{label}</span>
      <span className="font-semibold text-slate-900">{value}</span>
    </div>
  );
}
