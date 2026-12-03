import { useState } from "react";
import {
  Building2, Settings as SettingsIcon,
  CalendarDays, Bell, ShieldCheck,
  Headphones, Wrench, Save, RotateCcw,
} from "lucide-react";
import PageHeader from "../../../components/common/PageHeader";
import { defaultPlatformSettings } from "../data/settings.data";
import {
  getPreviewPlatformSettings,
  savePreviewPlatformSettings,
} from "../utils/settingsPreviewStore";
import type { PlatformSettings } from "../types/settings.types";
const tabs = [
  { label: "Platform Profile", icon: Building2 },
  { label: "General", icon: SettingsIcon },
  { label: "Subscription", icon: CalendarDays },
  { label: "Notifications", icon: Bell },
  { label: "Security", icon: ShieldCheck },
  { label: "Support", icon: Headphones },
  { label: "Maintenance", icon: Wrench },
] as const;
type Tab = typeof tabs[number]["label"];
const panel =
  "rounded-xl border border-gray-200 bg-white shadow-sm";
const primary =
  "rounded-lg bg-[#27348b] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#202b75] disabled:opacity-50";
const secondary =
  "rounded-lg border border-gray-200 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 disabled:opacity-50";
const field =
  "mt-1.5 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500";
type StringKey = {
  [K in keyof PlatformSettings]:
    PlatformSettings[K] extends string ? K : never
}[keyof PlatformSettings];
type NumberKey = {
  [K in keyof PlatformSettings]:
    PlatformSettings[K] extends number ? K : never
}[keyof PlatformSettings];
type BooleanKey = {
  [K in keyof PlatformSettings]:
    PlatformSettings[K] extends boolean ? K : never
}[keyof PlatformSettings];
function loadSettings() {
  try {
    return { settings: getPreviewPlatformSettings(), error: "" };
  } catch {
    return {
      settings: { ...defaultPlatformSettings },
      error: "Unable to read platform settings.",
    };
  }
}
export default function Settings() {
  const [initial] = useState(loadSettings);
  const [saved, setSaved] = useState(initial.settings);
  const [draft, setDraft] = useState({ ...initial.settings });
  const [tab, setTab] = useState<Tab>("Platform Profile");
  const [error, setError] = useState(initial.error);
  const [message, setMessage] = useState("");
  const dirty = JSON.stringify(saved) !== JSON.stringify(draft);
  function update<K extends keyof PlatformSettings>(
    key: K,
    value: PlatformSettings[K]
  ) {
    setDraft(previous => ({ ...previous, [key]: value }));
    setError(initial.error);
    setMessage("");
  }
  function textField(
    key: StringKey,
    label: string,
    type = "text",
    maxLength = 180
  ) {
    return (
      <label className="block text-sm font-medium text-gray-700">
        {label}
        <input type={type} value={draft[key]} maxLength={maxLength}
          className={field}
          onChange={e => update(key, e.target.value)} />
      </label>
    );
  }
  function selectField(
    key: StringKey,
    label: string,
    options: string[]
  ) {
    return (
      <label className="block text-sm font-medium text-gray-700">
        {label}
        <select className={field} value={draft[key]}
          onChange={e => update(key, e.target.value)}>
          {options.map(value => <option key={value}>{value}</option>)}
        </select>
      </label>
    );
  }
  function numberField(
    key: NumberKey,
    label: string,
    min: number,
    max: number
  ) {
    return (
      <label className="block text-sm font-medium text-gray-700">
        {label}
        <input type="number" min={min} max={max} step={1}
          value={Number.isNaN(draft[key]) ? "" : draft[key]}
          className={field}
          onChange={e => update(key, e.target.valueAsNumber)} />
      </label>
    );
  }
  function toggle(
    key: BooleanKey,
    label: string,
    description: string
  ) {
    return (
      <div className="flex items-center justify-between gap-4 rounded-lg border border-gray-200 p-4">
        <div>
          <p className="text-sm font-medium">{label}</p>
          <p className="mt-1 text-xs text-gray-500">{description}</p>
        </div>
        <button type="button" role="switch"
          aria-label={label}
          aria-checked={draft[key]}
          onClick={() => update(key, !draft[key])}
          className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
            draft[key] ? "bg-[#27348b]" : "bg-gray-300"
          }`}>
          <span className={`absolute left-[3px] top-[3px] h-[18px] w-[18px] rounded-full bg-white shadow transition-transform ${
            draft[key] ? "translate-x-5" : "translate-x-0"
          }`} />
        </button>
      </div>
    );
  }
  function save() {
    if (initial.error) return;
    if (draft.maintenanceMode !== saved.maintenanceMode &&
      !window.confirm("Change the maintenance preference in preview?")) {
      return;
    }
    try {
      savePreviewPlatformSettings(draft);
      setSaved({ ...draft });
      setError("");
      setMessage("Platform preferences saved in preview.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to save settings.");
    }
  }
  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        description="Manage platform configuration and administrative preferences."
      />
      <p className="text-xs text-gray-500">
        Frontend preferences only. Security, notifications, maintenance
        and reminder settings are not enforced by the backend.
      </p>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[240px_minmax(0,1fr)]">
        <aside className={`${panel} h-fit space-y-1 p-3`}>
          {tabs.map(item => {
            const Icon = item.icon;
            return (
              <button key={item.label}
                aria-pressed={tab === item.label}
                onClick={() => setTab(item.label)}
                className={`flex w-full items-center gap-3 rounded-lg px-4 py-3 text-left text-sm font-medium ${
                  tab === item.label
                    ? "bg-[#27348b] text-white"
                    : "text-gray-700 hover:bg-gray-50"
                }`}>
                <Icon size={18} />
                {item.label}
              </button>
            );
          })}
        </aside>
        <section className={`${panel} space-y-5 p-6`}>
          <h2 className="border-b border-gray-200 pb-4 text-lg font-semibold text-gray-900">
            {tab}
          </h2>
          {tab === "Platform Profile" && (
            <>
              {textField("companyName", "Company Name")}
              {textField("companyEmail", "Company Email", "email")}
              {textField("companyPhone", "Company Phone", "tel", 20)}
            </>
          )}
          {tab === "General" && (
            <>
              {selectField("timezone", "Time Zone", ["Asia/Kolkata", "UTC"])}
              {selectField("currency", "Currency", ["INR"])}
              {selectField("dateFormat", "Date Format",
                ["DD/MM/YYYY", "MM/DD/YYYY", "YYYY-MM-DD"])}
            </>
          )}
          {tab === "Subscription" && (
            <>
              {numberField("renewalReminderDays", "Renewal Reminder (Days)", 1, 90)}
              <p className="text-sm text-gray-500">
                Preference for future renewal reminders. The current Renewals
                page still uses its existing 30-day expiration rule.
              </p>
            </>
          )}
          {tab === "Notifications" && (
            <>
              {toggle("emailNotifications", "Email Notifications", "Preferred email notification setting.")}
              {toggle("inAppNotifications", "In-App Notifications", "Preferred in-app notification setting.")}
            </>
          )}
          {tab === "Security" && (
            <>
              {numberField("sessionTimeoutMinutes", "Session Timeout (Minutes)", 5, 480)}
              {numberField("minimumPasswordLength", "Minimum Password Length", 8, 64)}
              {toggle("requireStrongPassword", "Require Strong Password", "Proposed platform password policy.")}
              <p className="rounded-lg border border-gray-200 bg-gray-50 p-3 text-sm text-gray-600">
                These preferences do not modify authentication,
                passwords or existing login sessions.
              </p>
            </>
          )}
          {tab === "Support" && (
            <>
              {textField("supportEmail", "Support Email", "email")}
              {textField("supportHours", "Support Working Hours", "text", 200)}
            </>
          )}
          {tab === "Maintenance" && (
            <>
              {toggle("maintenanceMode", "Maintenance Mode", "Store the intended maintenance state.")}
              <label className="block text-sm font-medium">
                Maintenance Message
                <textarea rows={4} maxLength={500} className={field}
                  value={draft.maintenanceMessage}
                  onChange={e => update("maintenanceMessage", e.target.value)} />
              </label>
              <p className="text-sm text-gray-500">
                Changing this preference does not disable the ERP.
              </p>
            </>
          )}
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
          {message && <p role="status" className="text-sm text-green-700">{message}</p>}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-200 pt-5">
            <p className="text-xs text-gray-500">
              {dirty ? "Unsaved changes" : "No unsaved changes"}
            </p>
            <div className="flex flex-wrap gap-2">
              <button className={secondary} disabled={!!initial.error} onClick={() => {
                setDraft({ ...defaultPlatformSettings });
                setError(""); setMessage("");
              }}>
                <span className="flex items-center gap-2"><RotateCcw size={16} /> Reset</span>
              </button>
              <button className={secondary} disabled={!dirty || !!initial.error}
                onClick={() => {
                  setDraft({ ...saved });
                  setError(""); setMessage("");
                }}>Discard</button>
              <button className={primary} disabled={!dirty || !!initial.error}
                onClick={save}>
                <span className="flex items-center gap-2"><Save size={16} /> Save Settings</span>
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}