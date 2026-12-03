import { useRef, useState } from "react";
import type { ChangeEvent, ReactNode } from "react";
import {
  School,
  Palette,
  Settings,
  ClipboardCheck,
  WalletCards,
  GraduationCap,
  Bell,
  FileText,
  Save,
  RotateCcw,
  Upload,
  X,
  LayoutDashboard,
  Users,
  CircleUserRound,
} from "lucide-react";
import PageHeader from "../../../components/common/PageHeader";
import StatusBadge from "../../../components/common/StatusBadge";
import { getPreviewSchools } from "../utils/schoolPreviewStore";
import {
  getFeatureOverrides,
  isPreviewFeatureEnabled,
} from "../utils/featurePreviewStore";
import { productFeatures } from "../data/features.data";
import {
  getDefaultCustomization,
  customizationOptions,
  brandingColors,
} from "../data/customization.data";
import {
  getSchoolCustomization,
  saveSchoolCustomization,
} from "../utils/customizationPreviewStore";
import type {
  SchoolCustomizationSettings,
} from "../types/customization.types";
const tabs = [
  { label: "Branding", icon: Palette },
  { label: "General", icon: Settings },
  { label: "Attendance", icon: ClipboardCheck },
  { label: "Fees", icon: WalletCards },
  { label: "Academic", icon: GraduationCap },
  { label: "Communication", icon: Bell },
  { label: "Documents", icon: FileText },
] as const;
type Tab = typeof tabs[number]["label"];
const panel =
  "rounded-xl border border-gray-200 bg-white shadow-sm";
const inputClass =
  "mt-1.5 min-h-10 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100";
const primary =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-[#27348b] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#202b75] disabled:cursor-not-allowed disabled:opacity-50";
const secondary =
  "inline-flex items-center justify-center gap-2 rounded-lg border border-gray-200 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50";
function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="block text-sm font-medium text-gray-700">
      {label}
      {children}
    </label>
  );
}
function Toggle({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between
      gap-4 rounded-lg border border-gray-200 p-4">
      <div>
        <p className="text-sm font-medium text-gray-900">
          {label}
        </p>
        <p className="mt-1 text-xs text-gray-500">
          {description}
        </p>
      </div>
      <button
        type="button"
        role="switch"
        aria-label={label}
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative h-6 w-11 shrink-0
          rounded-full transition-colors
          focus-visible:outline-2
          focus-visible:outline-blue-600
          ${checked ? "bg-[#27348b]" : "bg-gray-300"}`}
      >
        <span
          className={`absolute left-[3px] top-[3px]
            h-[18px] w-[18px] rounded-full bg-white
            shadow-sm transition-transform
            ${checked ? "translate-x-5" : "translate-x-0"}`}
        />
      </button>
    </div>
  );
}
function PortalPreview({
  settings,
}: {
  settings: SchoolCustomizationSettings;
}) {
  const color = /^#[0-9a-fA-F]{6}$/.test(
    settings.primaryColor
  ) ? settings.primaryColor : "#27348b";
  const channels = [1, 3, 5].map(position => {
    const value =
      parseInt(color.slice(position, position + 2), 16) / 255;
    return value <= 0.04045
      ? value / 12.92
      : Math.pow((value + 0.055) / 1.055, 2.4);
  });
  const luminance =
    0.2126 * channels[0] +
    0.7152 * channels[1] +
    0.0722 * channels[2];
  const foreground =
    luminance > 0.179 ? "#000000" : "#ffffff";
  return (
    <div className="overflow-hidden rounded-lg border border-gray-200">
      <div className="flex items-center justify-between
        gap-3 border-b border-gray-200 bg-white p-4">
        <div className="flex min-w-0 items-center gap-3">
          {settings.logo ? (
            <img
              src={settings.logo}
              alt="School logo preview"
              className="h-10 w-10 shrink-0 object-contain"
            />
          ) : (
            <School size={28} style={{ color }} />
          )}
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-gray-900">
              {settings.displayName || "School Name"}
            </p>
            <p className="text-xs text-gray-500">
              School Management Portal
            </p>
          </div>
        </div>
        <CircleUserRound
          size={24}
          style={{ color }}
          className="shrink-0"
        />
      </div>
      <div className="flex min-h-[220px]">
        <aside
          className="hidden w-40 shrink-0 space-y-5 p-4 sm:block"
          style={{
            backgroundColor: color,
            color: foreground,
          }}
        >
          {[
            { label: "Dashboard", icon: LayoutDashboard },
            { label: "Students", icon: Users },
            { label: "Teachers", icon: GraduationCap },
            { label: "Attendance", icon: ClipboardCheck },
          ].map(item => {
            const Icon = item.icon;
            return (
              <div
                key={item.label}
                className="flex items-center gap-2 text-xs"
              >
                <Icon size={16} />
                {item.label}
              </div>
            );
          })}
        </aside>
        <div className="min-w-0 flex-1 bg-gray-100 p-4">
          <h3 className="font-semibold text-gray-900">
            Admin Dashboard
          </h3>
          <div className="mt-4 grid grid-cols-2 gap-3">
            {["Students", "Teachers"].map(label => (
              <div
                key={label}
                className="rounded-lg border
                  border-gray-200 bg-white p-3"
              >
                <p className="text-xs text-gray-500">
                  Total {label}
                </p>
                <p className="mt-2 text-xl font-bold text-gray-900">
                  0
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
export default function SchoolCustomization() {
  const [schools] = useState(getPreviewSchools);
  const [schoolId, setSchoolId] = useState(
    schools[0]?.id ?? ""
  );
  const selectedSchool = schools.find(
    school => school.id === schoolId
  );
  const [saved, setSaved] = useState(
    () => getSchoolCustomization(
      schools[0]?.id ?? "",
      schools[0]?.name ?? ""
    )
  );
  const [draft, setDraft] =
    useState<SchoolCustomizationSettings>(
      () => ({ ...saved })
    );
  const [tab, setTab] = useState<Tab>("Branding");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);
  const uploadVersion = useRef(0);
  const dirty =
    JSON.stringify(saved) !== JSON.stringify(draft);
  function update<K extends keyof SchoolCustomizationSettings>(
    key: K,
    value: SchoolCustomizationSettings[K]
  ) {
    setDraft(previous => ({
      ...previous,
      [key]: value,
    }));
    setError("");
    setMessage("");
  }
  function switchSchool(nextId: string) {
    if (nextId === schoolId) return;
    if (
      dirty &&
      !window.confirm("Discard unsaved changes?")
    ) {
      return;
    }
    const school = schools.find(
      item => item.id === nextId
    );
    if (!school) return;
    uploadVersion.current += 1;
    const settings = getSchoolCustomization(
      school.id,
      school.name
    );
    setSchoolId(nextId);
    setSaved(settings);
    setDraft({ ...settings });
    setError("");
    setMessage("");
  }
  function uploadLogo(
    event: ChangeEvent<HTMLInputElement>
  ) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const version = ++uploadVersion.current;
    if (![
      "image/png",
      "image/jpeg",
      "image/webp",
    ].includes(file.type)) {
      setError("Select a PNG, JPG or WebP image.");
      return;
    }
    if (file.size > 200 * 1024) {
      setError("Logo must not exceed 200 KB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (uploadVersion.current !== version) return;
      if (typeof reader.result === "string") {
        update("logo", reader.result);
      }
    };
    reader.onerror = () => {
      if (uploadVersion.current === version) {
        setError("Unable to read image.");
      }
    };
    reader.readAsDataURL(file);
  }
  function saveSettings() {
    if (!selectedSchool) return;
    try {
      saveSchoolCustomization(
        selectedSchool.id,
        draft
      );
      setSaved({ ...draft });
      setError("");
      setMessage("Customization settings saved in preview.");
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Unable to save settings."
      );
    }
  }
  function featureAvailable(code: string) {
    const feature = productFeatures.find(
      item => item.code === code
    );
    return feature
      ? isPreviewFeatureEnabled(
          feature,
          getFeatureOverrides(schoolId)
        )
      : false;
  }
  type StringKey = {
    [K in keyof SchoolCustomizationSettings]:
      SchoolCustomizationSettings[K] extends string ? K : never
  }[keyof SchoolCustomizationSettings];
  function renderSelect(
    key: StringKey,
    label: string,
    options: string[]
  ) {
    return (
      <Field label={label}>
        <select
          value={draft[key]}
          onChange={event =>
            update(key, event.target.value)
          }
          className={inputClass}
        >
          {options.map(option => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      </Field>
    );
  }
  function renderText(
    key: StringKey,
    label: string,
    multiline = false
  ) {
    return (
      <Field label={label}>
        {multiline ? (
          <textarea
            rows={3}
            maxLength={500}
            value={draft[key]}
            onChange={event =>
              update(key, event.target.value)
            }
            className={inputClass}
          />
        ) : (
          <input
            value={draft[key]}
            maxLength={key === "receiptPrefix" ? 12 : 180}
            onChange={event =>
              update(
                key,
                key === "receiptPrefix"
                  ? event.target.value.toUpperCase()
                  : event.target.value
              )
            }
            className={inputClass}
          />
        )}
      </Field>
    );
  }
  return (
    <div className="space-y-6">
      <PageHeader
        title="School Customization"
        description="Manage school branding and operational preferences."
      />
      <p className="text-xs text-gray-500">
        Demonstration settings only. Actual school portals
        and business operations are not modified.
      </p>
      {/* School selector */}
      <section className={`${panel} p-5`}>
        <Field label="Select School">
          <select
            value={schoolId}
            onChange={event => switchSchool(event.target.value)}
            className={`${inputClass} max-w-xl`}
          >
            <option value="" disabled>
              Select School
            </option>
            {schools.map(school => (
              <option key={school.id} value={school.id}>
                {school.name} - {school.code}
              </option>
            ))}
          </select>
        </Field>
        {selectedSchool && (
          <div className="mt-4 flex items-center gap-3
            rounded-lg bg-gray-50 p-3">
            <School size={22} className="text-blue-600" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-gray-900">
                {selectedSchool.name}
              </p>
              <p className="text-xs text-gray-500">
                {selectedSchool.code}
              </p>
            </div>
            <StatusBadge status={selectedSchool.status} />
          </div>
        )}
      </section>
      {selectedSchool ? (
        <>
          {/* Customization tabs */}
          <section className={`${panel} overflow-hidden`}>
            <div className="flex overflow-x-auto px-3">
              {tabs.map(item => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.label}
                    type="button"
                    aria-pressed={tab === item.label}
                    onClick={() => setTab(item.label)}
                    className={`flex shrink-0 items-center
                      gap-2 border-b-2 px-4 py-4
                      text-sm font-medium transition-colors
                      ${tab === item.label
                        ? "border-[#27348b] text-[#27348b]"
                        : "border-transparent text-gray-500 hover:bg-gray-50"}`}
                  >
                    <Icon size={16} />
                    {item.label}
                  </button>
                );
              })}
            </div>
          </section>
          {/* Branding */}
          {tab === "Branding" && (
            <section className={`${panel} space-y-6 p-6`}>
              <h2 className="text-lg font-semibold text-gray-900">
                School Branding
              </h2>
              {renderText("displayName", "School Display Name")}
              <div>
                <p className="text-sm font-medium text-gray-700">
                  School Logo
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-4">
                  <div className="flex h-20 w-20 items-center
                    justify-center rounded-lg border border-gray-200
                    bg-gray-50">
                    {draft.logo ? (
                      <img
                        src={draft.logo}
                        alt="School logo"
                        className="h-full w-full object-contain p-2"
                      />
                    ) : (
                      <School size={32} className="text-gray-400" />
                    )}
                  </div>
                  <div className="space-y-2">
                    <input
                      ref={fileInput}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={uploadLogo}
                      className="hidden"
                    />
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        className={secondary}
                        onClick={() => fileInput.current?.click()}
                      >
                        <Upload size={16} />
                        Upload Logo
                      </button>
                      {draft.logo && (
                        <button
                          type="button"
                          className={secondary}
                          onClick={() => {
                            uploadVersion.current += 1;
                            update("logo", "");
                          }}
                        >
                          <X size={16} />
                          Remove
                        </button>
                      )}
                    </div>
                    <p className="text-xs text-gray-500">
                      PNG, JPG or WebP. Maximum 200 KB.
                    </p>
                  </div>
                </div>
              </div>
              <div>
                <p className="text-sm font-medium text-gray-700">
                  Primary Theme Color
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-3">
                  {brandingColors.map(color => (
                    <button
                      key={color}
                      type="button"
                      title={color}
                      aria-label={`Select color ${color}`}
                      aria-pressed={draft.primaryColor === color}
                      onClick={() => update("primaryColor", color)}
                      className={`h-9 w-9 rounded-md border-2
                        ${draft.primaryColor === color
                          ? "border-gray-900"
                          : "border-gray-200"}`}
                      style={{ backgroundColor: color }}
                    />
                  ))}
                  <input
                    type="color"
                    aria-label="Custom primary color"
                    value={draft.primaryColor}
                    onChange={event =>
                      update("primaryColor", event.target.value)
                    }
                    className="h-9 w-12 cursor-pointer"
                  />
                  <span className="text-sm text-gray-500">
                    {draft.primaryColor.toUpperCase()}
                  </span>
                </div>
              </div>
              <h3 className="text-sm font-semibold text-gray-900">
                School Portal Preview
              </h3>
              <PortalPreview settings={draft} />
            </section>
          )}
          {/* General */}
          {tab === "General" && (
            <section className={`${panel} space-y-5 p-6`}>
              <h2 className="text-lg font-semibold text-gray-900">
                General Preferences
              </h2>
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                {renderSelect(
                  "dateFormat",
                  "Date Format",
                  customizationOptions.dateFormats
                )}
                {renderSelect(
                  "timeFormat",
                  "Time Format",
                  customizationOptions.timeFormats
                )}
                {renderSelect(
                  "language",
                  "Preferred Language",
                  customizationOptions.languages
                )}
              </div>
            </section>
          )}
          {/* Attendance */}
          {tab === "Attendance" && (
            <section className={`${panel} space-y-5 p-6`}>
              <h2 className="text-lg font-semibold text-gray-900">
                Attendance Preferences
              </h2>
              {!featureAvailable("ATTENDANCE") && (
                <p className="rounded-lg border border-gray-200
                  bg-gray-50 p-3 text-sm text-gray-600">
                  Attendance is disabled in the current feature
                  configuration. Preferences can be prepared for later use.
                </p>
              )}
              {renderSelect(
                "attendanceMode",
                "Attendance Mode",
                customizationOptions.attendanceModes
              )}
              <Toggle
                label="Allow Late Attendance"
                description="Allow attendance records to include late status."
                checked={draft.allowLateAttendance}
                onChange={value =>
                  update("allowLateAttendance", value)
                }
              />
            </section>
          )}
          {/* Fees */}
          {tab === "Fees" && (
            <section className={`${panel} space-y-5 p-6`}>
              <h2 className="text-lg font-semibold text-gray-900">
                Fee Preferences
              </h2>
              {!featureAvailable("FEES") && (
                <p className="rounded-lg border border-gray-200
                  bg-gray-50 p-3 text-sm text-gray-600">
                  Fees Management is disabled for this school in preview.
                </p>
              )}
              {renderText("receiptPrefix", "Receipt Prefix")}
              {renderText("receiptFooter", "Receipt Footer", true)}
              <div className="rounded-lg border
                border-gray-200 bg-gray-50 p-4">
                <p className="text-xs text-gray-500">
                  Example Receipt Number
                </p>
                <p className="mt-2 text-lg font-semibold text-gray-900">
                  {draft.receiptPrefix || "REC"}-000001
                </p>
              </div>
            </section>
          )}
          {/* Academic */}
          {tab === "Academic" && (
            <section className={`${panel} space-y-5 p-6`}>
              <h2 className="text-lg font-semibold text-gray-900">
                Academic Preferences
              </h2>
              {renderSelect(
                "gradingSystem",
                "Grading System",
                customizationOptions.gradingSystems
              )}
              <Toggle
                label="Show Grades on Report Cards"
                description="Include grading information in report card preferences."
                checked={draft.showGradesOnReport}
                onChange={value =>
                  update("showGradesOnReport", value)
                }
              />
            </section>
          )}
          {/* Communication */}
          {tab === "Communication" && (
            <section className={`${panel} space-y-5 p-6`}>
              <h2 className="text-lg font-semibold text-gray-900">
                Communication Preferences
              </h2>
              <Toggle
                label="Email Notifications"
                description="Preference for school-related email notifications."
                checked={draft.emailNotifications}
                onChange={value =>
                  update("emailNotifications", value)
                }
              />
              <Toggle
                label="In-App Notifications"
                description="Preference for notifications inside the ERP."
                checked={draft.inAppNotifications}
                onChange={value =>
                  update("inAppNotifications", value)
                }
              />
            </section>
          )}
          {/* Documents */}
          {tab === "Documents" && (
            <section className={`${panel} space-y-5 p-6`}>
              <h2 className="text-lg font-semibold text-gray-900">
                Document Preferences
              </h2>
              {renderText("documentHeader", "Document Header", true)}
              {renderText("documentFooter", "Document Footer", true)}
            </section>
          )}
          {error && (
            <p role="alert"
              className="rounded-lg border border-red-200
                bg-white p-4 text-sm text-red-700">
              {error}
            </p>
          )}
          {message && (
            <p role="status"
              className="rounded-lg border border-green-200
                bg-white p-4 text-sm text-green-700">
              {message}
            </p>
          )}
          {/* Save actions */}
          <section className={`${panel} flex flex-wrap
            items-center justify-between gap-3 p-4`}>
            <p className="text-sm text-gray-500">
              {dirty
                ? "Unsaved customization changes"
                : "No unsaved changes"}
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className={secondary}
                onClick={() => {
                  uploadVersion.current += 1;
                  setDraft(
                    getDefaultCustomization(selectedSchool.name)
                  );
                  setError("");
                  setMessage("");
                }}
              >
                <RotateCcw size={16} />
                Reset Defaults
              </button>
              <button
                type="button"
                className={secondary}
                disabled={!dirty}
                onClick={() => {
                  uploadVersion.current += 1;
                  setDraft({ ...saved });
                  setError("");
                  setMessage("");
                }}
              >
                Discard
              </button>
              <button
                type="button"
                className={primary}
                disabled={!dirty}
                onClick={saveSettings}
              >
                <Save size={16} />
                Save Settings
              </button>
            </div>
          </section>
        </>
      ) : (
        <div className={`${panel} p-10 text-center
          text-sm text-gray-500`}>
          No school selected.
        </div>
      )}
    </div>
  );
}