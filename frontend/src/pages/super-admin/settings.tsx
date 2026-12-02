import { useState } from "react";
import type { FormEvent, ReactNode } from "react";

import {
  Settings,
  Building2,
  Globe,
  IndianRupee,
  Bell,
  ShieldCheck,
  UserRound,
  Save,
  RotateCcw,
  Mail,
  Phone,
  MapPin,
  LockKeyhole,
  Eye,
  EyeOff,
  Info,
  CheckCircle2,
  AlertTriangle,
  Server,
  CalendarDays,
  CreditCard,
  Clock,
} from "lucide-react";

// =====================================================
// TYPES
// =====================================================

type SettingsTab =
  | "company"
  | "platform"
  | "billing"
  | "notifications"
  | "security"
  | "account";

interface CompanySettings {
  companyName: string;
  legalName: string;
  registrationNumber: string;
  gstNumber: string;
  email: string;
  phone: string;
  website: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
}

interface PlatformSettings {
  platformName: string;
  timezone: string;
  language: string;
  dateFormat: string;
  maintenanceMode: boolean;
  allowSchoolRegistration: boolean;
}

interface BillingSettings {
  currency: string;
  gstEnabled: boolean;
  gstPercentage: string;
  invoicePrefix: string;
  receiptPrefix: string;
  paymentDueDays: string;
  allowPartialPayments: boolean;
  automaticInvoiceGeneration: boolean;
}

interface NotificationSettings {
  emailEnabled: boolean;
  smsEnabled: boolean;
  renewalReminderEnabled: boolean;
  renewalReminderDays: string;
  paymentReminderEnabled: boolean;
  paymentReminderDays: string;
  paymentConfirmation: boolean;
  schoolRegistrationAlert: boolean;
  supportTicketAlert: boolean;
  securityAlert: boolean;
}

interface SecuritySettings {
  minimumPasswordLength: string;
  sessionTimeoutMinutes: string;
  maximumLoginAttempts: string;
  accountLockMinutes: string;
  twoFactorEnabled: boolean;
  forcePasswordChange: boolean;
  loginAlerts: boolean;
}

interface AccountSettings {
  name: string;
  userId: string;
  email: string;
  phone: string;
  role: string;
  lastLogin: string | null;
}

interface PasswordForm {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

interface SettingsData {
  company: CompanySettings;
  platform: PlatformSettings;
  billing: BillingSettings;
  notifications: NotificationSettings;
  security: SecuritySettings;
  account: AccountSettings;
}

// =====================================================
// CONFIGURATION
// =====================================================

const tabs = [
  {
    id: "company" as const,
    title: "Company Profile",
    description: "Company information and contact details",
    icon: Building2,
  },
  {
    id: "platform" as const,
    title: "Platform Settings",
    description: "General ERP configuration",
    icon: Globe,
  },
  {
    id: "billing" as const,
    title: "Billing Settings",
    description: "Invoices, payments and taxes",
    icon: IndianRupee,
  },
  {
    id: "notifications" as const,
    title: "Notifications",
    description: "Alerts and communication preferences",
    icon: Bell,
  },
  {
    id: "security" as const,
    title: "Security Settings",
    description: "Account and platform protection",
    icon: ShieldCheck,
  },
  {
    id: "account" as const,
    title: "My Account",
    description: "Super Admin profile and password",
    icon: UserRound,
  },
];

const timezones = [
  "Asia/Kolkata",
  "Asia/Dubai",
  "Asia/Singapore",
  "Europe/London",
  "America/New_York",
  "UTC",
];

const languages = ["English", "Hindi"];

const dateFormats = [
  "DD/MM/YYYY",
  "MM/DD/YYYY",
  "YYYY-MM-DD",
];

const currencies = [
  { value: "INR", label: "INR — Indian Rupee" },
  { value: "USD", label: "USD — US Dollar" },
  { value: "GBP", label: "GBP — British Pound" },
  { value: "EUR", label: "EUR — Euro" },
];

// =====================================================
// STYLES
// =====================================================

const cardClass =
  "rounded-xl border border-gray-200 bg-white p-5 shadow-sm sm:p-6";

const inputClass =
  "w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition focus:border-[#27348b] focus:ring-2 focus:ring-blue-100 disabled:cursor-not-allowed disabled:bg-slate-100";

const primaryButton =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-[#27348b] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#1e296f] disabled:cursor-not-allowed disabled:opacity-50";

const secondaryButton =
  "inline-flex items-center justify-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50";

// =====================================================
// HELPERS
// =====================================================

function isValidEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
    value.trim()
  );
}

function isValidInteger(
  value: string,
  minimum: number,
  maximum: number
) {
  return (
    /^\d+$/.test(value.trim()) &&
    Number.isSafeInteger(Number(value)) &&
    Number(value) >= minimum &&
    Number(value) <= maximum
  );
}

function formatDateTime(value?: string | null) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  });
}

// =====================================================
// LOCAL UI COMPONENTS
// =====================================================

function Section({
  title,
  description,
  icon,
  children,
}: {
  title: string;
  description?: string;
  icon: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className={cardClass}>
      <div className="mb-6 flex items-center gap-3">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-[#27348b]">
          {icon}
        </div>

        <div>
          <h2 className="font-bold text-slate-900">
            {title}
          </h2>

          {description && (
            <p className="mt-1 text-sm text-slate-500">
              {description}
            </p>
          )}
        </div>
      </div>

      {children}
    </section>
  );
}

function Field({
  label,
  value,
  onChange,
  type = "text",
  placeholder,
  required = false,
  readOnly = false,
  error,
  maxLength,
}: {
  label: string;
  value: string;
  onChange?: (value: string) => void;
  type?: string;
  placeholder?: string;
  required?: boolean;
  readOnly?: boolean;
  error?: string;
  maxLength?: number;
}) {
  return (
    <div>
      <label className="block">
        <span className="mb-1.5 block text-sm font-medium text-slate-700">
          {label}
          {required && (
            <span className="ml-1 text-red-500">*</span>
          )}
        </span>

        <input
          type={type}
          value={value}
          placeholder={placeholder}
          required={required}
          readOnly={readOnly}
          maxLength={maxLength}
          aria-invalid={Boolean(error)}
          className={`${inputClass} ${
            readOnly ? "bg-slate-50" : ""
          } ${
            error ? "border-red-400" : ""
          }`}
          onChange={(event) =>
            onChange?.(event.target.value)
          }
        />
      </label>

      {error && (
        <p className="mt-1 text-xs text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}

function SelectField({
  label,
  value,
  options,
  onChange,
  error,
}: {
  label: string;
  value: string;
  options: {
    value: string;
    label: string;
  }[];
  onChange: (value: string) => void;
  error?: string;
}) {
  return (
    <div>
      <label className="block">
        <span className="mb-1.5 block text-sm font-medium text-slate-700">
          {label}
        </span>

        <select
          value={value}
          className={inputClass}
          onChange={(event) =>
            onChange(event.target.value)
          }
        >
          <option value="">Select option</option>

          {options.map((option) => (
            <option
              key={option.value}
              value={option.value}
            >
              {option.label}
            </option>
          ))}
        </select>
      </label>

      {error && (
        <p className="mt-1 text-xs text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}

function Toggle({
  label,
  description,
  checked,
  onChange,
  disabled = false,
}: {
  label: string;
  description: string;
  checked: boolean | undefined;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-5 rounded-lg border border-gray-200 p-4">
      <div className="min-w-0 flex-1">
        <h3 className="text-sm font-semibold text-slate-800">
          {label}
        </h3>

        <p className="mt-1 text-xs leading-relaxed text-slate-500">
          {description}
        </p>
      </div>

      {checked === undefined && (
        <span className="text-xs text-slate-400">
          Not configured
        </span>
      )}

      <button
        type="button"
        role="switch"
        aria-label={label}
        aria-checked={checked ?? false}
        disabled={disabled}
        onClick={() => onChange(!(checked ?? false))}
        className={`relative h-6 w-11 shrink-0 rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
          checked
            ? "bg-[#27348b]"
            : "bg-slate-300"
        }`}
      >
        <span
          className={`absolute top-1 h-4 w-4 rounded-full bg-white shadow-sm transition-transform ${
            checked
              ? "translate-x-6"
              : "translate-x-1"
          }`}
          style={{ left: 0 }}
        />
      </button>
    </div>
  );
}

function Notice({
  children,
  warning = false,
}: {
  children: ReactNode;
  warning?: boolean;
}) {
  const Icon = warning ? AlertTriangle : Info;

  return (
    <div
      className={`flex items-start gap-3 rounded-lg border p-4 ${
        warning
          ? "border-amber-100 bg-amber-50 text-amber-800"
          : "border-blue-100 bg-blue-50 text-blue-800"
      }`}
    >
      <Icon size={19} className="shrink-0" />

      <div className="text-xs leading-relaxed">
        {children}
      </div>
    </div>
  );
}

function PasswordInput({
  label,
  value,
  onChange,
  autoComplete = "new-password",
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete?: string;
}) {
  const [visible, setVisible] = useState(false);

  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-slate-700">
        {label}
      </span>

      <div className="relative">
        <input
          type={visible ? "text" : "password"}
          value={value}
          required
          maxLength={128}
          autoComplete={autoComplete}
          className={`${inputClass} pr-11`}
          onChange={(event) =>
            onChange(event.target.value)
          }
        />

        <button
          type="button"
          aria-label={
            visible ? "Hide password" : "Show password"
          }
          onClick={() => setVisible(!visible)}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500"
        >
          {visible ? (
            <EyeOff size={18} />
          ) : (
            <Eye size={18} />
          )}
        </button>
      </div>
    </label>
  );
}

// =====================================================
// MAIN COMPONENT
// =====================================================

export default function SuperAdminSettings() {
  // Future backend integration will populate this state.
  // No hardcoded company or account records.

  const [settingsData] =
    useState<SettingsData | null>(null);

  const [activeTab, setActiveTab] =
    useState<SettingsTab>("company");

  // Draft values are temporary UI state only.

  const [companyDraft, setCompanyDraft] =
    useState<Partial<CompanySettings>>({});

  const [platformDraft, setPlatformDraft] =
    useState<Partial<PlatformSettings>>({});

  const [billingDraft, setBillingDraft] =
    useState<Partial<BillingSettings>>({});

  const [notificationDraft, setNotificationDraft] =
    useState<Partial<NotificationSettings>>({});

  const [securityDraft, setSecurityDraft] =
    useState<Partial<SecuritySettings>>({});

  const [accountDraft, setAccountDraft] =
    useState<Partial<AccountSettings>>({});

  const [errors, setErrors] =
    useState<Record<string, string>>({});

  const [message, setMessage] = useState("");

  const [passwordForm, setPasswordForm] =
    useState<PasswordForm>({
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    });

  const [passwordError, setPasswordError] =
    useState("");

  const [passwordMessage, setPasswordMessage] =
    useState("");

  // ===================================================
  // MERGE SERVER DATA AND UNSAVED DRAFTS
  // ===================================================

  const company = {
    ...settingsData?.company,
    ...companyDraft,
  };

  const platform = {
    ...settingsData?.platform,
    ...platformDraft,
  };

  const billing = {
    ...settingsData?.billing,
    ...billingDraft,
  };

  const notifications = {
    ...settingsData?.notifications,
    ...notificationDraft,
  };

  const security = {
    ...settingsData?.security,
    ...securityDraft,
  };

  const account = {
    ...settingsData?.account,
    ...accountDraft,
  };

  const currentTab = tabs.find(
    (tab) => tab.id === activeTab
  );

  // ===================================================
  // UPDATE HANDLERS
  // ===================================================

  function clearFeedback(field: string) {
    setErrors((previous) => {
      const updated = { ...previous };
      delete updated[field];
      return updated;
    });

    setMessage("");
  }

  function updateCompany<K extends keyof CompanySettings>(
    field: K,
    value: CompanySettings[K]
  ) {
    setCompanyDraft((previous) => ({
      ...previous,
      [field]: value,
    }));

    clearFeedback(field);
  }

  function updatePlatform<K extends keyof PlatformSettings>(
    field: K,
    value: PlatformSettings[K]
  ) {
    setPlatformDraft((previous) => ({
      ...previous,
      [field]: value,
    }));

    clearFeedback(field);
  }

  function updateBilling<K extends keyof BillingSettings>(
    field: K,
    value: BillingSettings[K]
  ) {
    setBillingDraft((previous) => ({
      ...previous,
      [field]: value,
    }));

    clearFeedback(field);
  }

  function updateNotification<
    K extends keyof NotificationSettings
  >(
    field: K,
    value: NotificationSettings[K]
  ) {
    setNotificationDraft((previous) => ({
      ...previous,
      [field]: value,
    }));

    clearFeedback(field);
  }

  function updateSecurity<K extends keyof SecuritySettings>(
    field: K,
    value: SecuritySettings[K]
  ) {
    setSecurityDraft((previous) => ({
      ...previous,
      [field]: value,
    }));

    clearFeedback(field);
  }

  function updateAccount<K extends keyof AccountSettings>(
    field: K,
    value: AccountSettings[K]
  ) {
    setAccountDraft((previous) => ({
      ...previous,
      [field]: value,
    }));

    clearFeedback(field);
  }

  // ===================================================
  // TAB AND RESET HANDLERS
  // ===================================================

  function changeTab(tab: SettingsTab) {
    setActiveTab(tab);
    setErrors({});
    setMessage("");

    setPasswordForm({
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    });

    setPasswordError("");
    setPasswordMessage("");
  }

  function resetCurrentTab() {
    switch (activeTab) {
      case "company":
        setCompanyDraft({});
        break;

      case "platform":
        setPlatformDraft({});
        break;

      case "billing":
        setBillingDraft({});
        break;

      case "notifications":
        setNotificationDraft({});
        break;

      case "security":
        setSecurityDraft({});
        break;

      case "account":
        setAccountDraft({});
        break;
    }

    setErrors({});
    setMessage("");
  }

  const draftCounts: Record<SettingsTab, number> = {
    company: Object.keys(companyDraft).length,
    platform: Object.keys(platformDraft).length,
    billing: Object.keys(billingDraft).length,
    notifications: Object.keys(notificationDraft).length,
    security: Object.keys(securityDraft).length,
    account: Object.keys(accountDraft).length,
  };

  const hasChanges = draftCounts[activeTab] > 0;

  // ===================================================
  // SETTINGS VALIDATION
  // ===================================================

  function validateSettings(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    const newErrors: Record<string, string> = {};

    setMessage("");

    if (activeTab === "company") {
      if (!company.companyName?.trim()) {
        newErrors.companyName =
          "Company name is required.";
      }

      if (!company.legalName?.trim()) {
        newErrors.legalName =
          "Legal company name is required.";
      }

      if (!isValidEmail(company.email ?? "")) {
        newErrors.email =
          "Enter a valid company email.";
      }

      if (
        company.phone &&
        !/^\+?[0-9\s-]{7,18}$/.test(company.phone)
      ) {
        newErrors.phone =
          "Enter a valid phone number.";
      }

      if (
        company.gstNumber &&
        !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(
          company.gstNumber
        )
      ) {
        newErrors.gstNumber =
          "Enter a valid GSTIN format.";
      }

      if (
        company.pincode &&
        !/^[1-9]\d{5}$/.test(company.pincode)
      ) {
        newErrors.pincode =
          "Enter a valid 6-digit PIN code.";
      }

      if (company.website?.trim()) {
        try {
          const url = new URL(company.website);

          if (
            !["http:", "https:"].includes(url.protocol)
          ) {
            throw new Error("Invalid protocol");
          }
        } catch {
          newErrors.website =
            "Enter a valid HTTP or HTTPS website URL.";
        }
      }
    }

    if (activeTab === "platform") {
      if (!platform.platformName?.trim()) {
        newErrors.platformName =
          "Platform name is required.";
      }

      if (!timezones.includes(platform.timezone ?? "")) {
        newErrors.timezone =
          "Select a timezone.";
      }

      if (!languages.includes(platform.language ?? "")) {
        newErrors.language =
          "Select a language.";
      }

      if (!dateFormats.includes(platform.dateFormat ?? "")) {
        newErrors.dateFormat =
          "Select a date format.";
      }
    }

    if (activeTab === "billing") {
      if (
        !currencies.some(
          (item) => item.value === billing.currency
        )
      ) {
        newErrors.currency =
          "Select a billing currency.";
      }

      if (billing.gstEnabled) {
        const gst = billing.gstPercentage ?? "";

        if (
          !/^\d+(\.\d{1,2})?$/.test(gst) ||
          Number(gst) < 0 ||
          Number(gst) > 100
        ) {
          newErrors.gstPercentage =
            "Enter a valid tax percentage.";
        }
      }

      if (
        !/^[A-Z0-9-]{1,15}$/.test(
          billing.invoicePrefix ?? ""
        )
      ) {
        newErrors.invoicePrefix =
          "Use 1–15 letters, numbers or hyphens.";
      }

      if (
        !/^[A-Z0-9-]{1,15}$/.test(
          billing.receiptPrefix ?? ""
        )
      ) {
        newErrors.receiptPrefix =
          "Enter a valid receipt prefix.";
      }

      if (
        !isValidInteger(
          billing.paymentDueDays ?? "",
          0,
          365
        )
      ) {
        newErrors.paymentDueDays =
          "Enter payment due days between 0 and 365.";
      }
    }

    if (activeTab === "notifications") {
      if (
        notifications.renewalReminderEnabled &&
        !isValidInteger(
          notifications.renewalReminderDays ?? "",
          1,
          365
        )
      ) {
        newErrors.renewalReminderDays =
          "Enter reminder days between 1 and 365.";
      }

      if (
        notifications.paymentReminderEnabled &&
        !isValidInteger(
          notifications.paymentReminderDays ?? "",
          1,
          365
        )
      ) {
        newErrors.paymentReminderDays =
          "Enter reminder days between 1 and 365.";
      }
    }

    if (activeTab === "security") {
      if (
        !isValidInteger(
          security.minimumPasswordLength ?? "",
          15,
          128
        )
      ) {
        newErrors.minimumPasswordLength =
          "Password length must be between 15 and 128.";
      }

      if (
        !isValidInteger(
          security.sessionTimeoutMinutes ?? "",
          5,
          1440
        )
      ) {
        newErrors.sessionTimeoutMinutes =
          "Enter a timeout between 5 and 1440 minutes.";
      }

      if (
        !isValidInteger(
          security.maximumLoginAttempts ?? "",
          3,
          10
        )
      ) {
        newErrors.maximumLoginAttempts =
          "Enter login attempts between 3 and 10.";
      }

      if (
        !isValidInteger(
          security.accountLockMinutes ?? "",
          1,
          1440
        )
      ) {
        newErrors.accountLockMinutes =
          "Enter lock duration between 1 and 1440 minutes.";
      }
    }

    if (activeTab === "account") {
      if (!account.name?.trim()) {
        newErrors.name =
          "Full name is required.";
      }

      if (!isValidEmail(account.email ?? "")) {
        newErrors.email =
          "Enter a valid email address.";
      }

      if (
        account.phone &&
        !/^[6-9]\d{9}$/.test(account.phone)
      ) {
        newErrors.phone =
          "Enter a valid 10-digit mobile number.";
      }
    }

    setErrors(newErrors);

    if (Object.keys(newErrors).length > 0) {
      return;
    }

    setMessage(
      "Form validation passed. Saving settings requires backend integration."
    );
  }

  // ===================================================
  // PASSWORD MANAGEMENT
  // ===================================================

  function updatePassword(
    field: keyof PasswordForm,
    value: string
  ) {
    setPasswordForm((previous) => ({
      ...previous,
      [field]: value,
    }));

    setPasswordError("");
    setPasswordMessage("");
  }

  function validatePassword(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    setPasswordError("");
    setPasswordMessage("");

    if (!passwordForm.currentPassword) {
      setPasswordError("Enter your current password.");
      return;
    }

    const configuredLength =
      settingsData?.security.minimumPasswordLength;

    const minimumLength =
      configuredLength &&
      isValidInteger(configuredLength, 15, 128)
        ? Number(configuredLength)
        : 15;

    if (
      passwordForm.newPassword.length < minimumLength ||
      passwordForm.newPassword.length > 128
    ) {
      setPasswordError(
        `New password must contain ${minimumLength}–128 characters.`
      );
      return;
    }

    if (
      passwordForm.currentPassword ===
      passwordForm.newPassword
    ) {
      setPasswordError(
        "New password must be different from the current password."
      );
      return;
    }

    if (
      passwordForm.newPassword !==
      passwordForm.confirmPassword
    ) {
      setPasswordError("Passwords do not match.");
      return;
    }

    setPasswordMessage(
      "Password format validated. Changing the password requires secure backend verification."
    );
  }

  // ===================================================
  // PAGE UI
  // ===================================================

  return (
    <div className="space-y-6">
      {/* PAGE HEADER */}

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
            Settings
          </h1>

          <p className="mt-1 text-sm text-slate-500 sm:text-base">
            Manage company information, platform configuration
            and administrative preferences.
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-4 py-2.5 text-sm font-medium text-[#27348b]">
          <ShieldCheck size={18} />
          Super Admin
        </div>
      </div>

      {/* BACKEND STATUS */}

      {settingsData === null && (
        <Notice>
          Saved platform settings are currently unavailable.
          You can enter and validate configuration values,
          but changes cannot be saved until backend integration.
        </Notice>
      )}

      {/* SETTINGS LAYOUT */}

      <div className="grid min-w-0 grid-cols-1 items-start gap-6 xl:grid-cols-[270px_minmax(0,1fr)]">

        {/* SETTINGS NAVIGATION */}

        <aside className="rounded-xl border border-gray-200 bg-white p-3 shadow-sm">
          <div className="flex items-center gap-2 border-b border-gray-100 px-3 pb-4 pt-2">
            <Settings size={20} className="text-[#27348b]" />

            <h2 className="font-bold text-slate-900">
              Configuration
            </h2>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-1 sm:grid-cols-2 xl:grid-cols-1">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const selected = activeTab === tab.id;

              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => changeTab(tab.id)}
                  aria-current={selected ? "page" : undefined}
                  className={`flex w-full items-center gap-3 rounded-lg p-3 text-left transition ${
                    selected
                      ? "bg-[#27348b] text-white"
                      : "text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  <Icon size={20} className="shrink-0" />

                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold">
                      {tab.title}
                    </p>

                    <p
                      className={`mt-1 text-[11px] leading-relaxed ${
                        selected
                          ? "text-blue-100"
                          : "text-slate-500"
                      }`}
                    >
                      {tab.description}
                    </p>
                  </div>

                  {draftCounts[tab.id] > 0 && (
                    <span
                      title="Unsaved changes"
                      className="h-2 w-2 shrink-0 rounded-full bg-amber-400"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </aside>

        {/* SETTINGS CONTENT */}

        <div className="min-w-0 space-y-6">
          <div className={cardClass}>
            <h2 className="text-xl font-bold text-slate-900">
              {currentTab?.title}
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              {currentTab?.description}
            </p>

            {hasChanges && (
              <p className="mt-3 flex items-center gap-2 text-xs font-medium text-amber-600">
                <span className="h-2 w-2 rounded-full bg-amber-400" />
                Unsaved changes
              </p>
            )}
          </div>

          <form
            onSubmit={validateSettings}
            noValidate
            className="space-y-6"
          >

            {/* ========================================= */}
            {/* COMPANY PROFILE */}
            {/* ========================================= */}

            {activeTab === "company" && (
              <>
                <Section
                  title="Company Information"
                  description="Registered company and legal information."
                  icon={<Building2 size={24} />}
                >
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Field
                      label="Company Name"
                      value={company.companyName ?? ""}
                      required
                      error={errors.companyName}
                      placeholder="Enter company name"
                      onChange={(value) =>
                        updateCompany("companyName", value)
                      }
                    />

                    <Field
                      label="Legal Company Name"
                      value={company.legalName ?? ""}
                      required
                      error={errors.legalName}
                      placeholder="Enter registered legal name"
                      onChange={(value) =>
                        updateCompany("legalName", value)
                      }
                    />

                    <Field
                      label="Company Registration / LLPIN"
                      value={company.registrationNumber ?? ""}
                      placeholder="Enter registration number"
                      onChange={(value) =>
                        updateCompany(
                          "registrationNumber",
                          value.toUpperCase()
                        )
                      }
                    />

                    <Field
                      label="GST Number"
                      value={company.gstNumber ?? ""}
                      maxLength={15}
                      error={errors.gstNumber}
                      placeholder="Enter GSTIN"
                      onChange={(value) =>
                        updateCompany(
                          "gstNumber",
                          value.toUpperCase()
                        )
                      }
                    />
                  </div>
                </Section>

                <Section
                  title="Contact Information"
                  description="Official company communication details."
                  icon={<Mail size={24} />}
                >
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Field
                      label="Official Email"
                      type="email"
                      value={company.email ?? ""}
                      required
                      error={errors.email}
                      placeholder="Enter official email"
                      onChange={(value) =>
                        updateCompany("email", value)
                      }
                    />

                    <Field
                      label="Contact Number"
                      type="tel"
                      value={company.phone ?? ""}
                      error={errors.phone}
                      placeholder="Enter contact number"
                      onChange={(value) =>
                        updateCompany("phone", value)
                      }
                    />

                    <div className="sm:col-span-2">
                      <Field
                        label="Company Website"
                        type="url"
                        value={company.website ?? ""}
                        error={errors.website}
                        placeholder="Enter website URL"
                        onChange={(value) =>
                          updateCompany("website", value)
                        }
                      />
                    </div>
                  </div>
                </Section>

                <Section
                  title="Registered Office Address"
                  icon={<MapPin size={24} />}
                >
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <label className="block">
                        <span className="mb-1.5 block text-sm font-medium text-slate-700">
                          Office Address
                        </span>

                        <textarea
                          rows={3}
                          value={company.address ?? ""}
                          placeholder="Enter complete office address"
                          className={inputClass}
                          onChange={(event) =>
                            updateCompany(
                              "address",
                              event.target.value
                            )
                          }
                        />
                      </label>
                    </div>

                    <Field
                      label="City"
                      value={company.city ?? ""}
                      onChange={(value) =>
                        updateCompany("city", value)
                      }
                    />

                    <Field
                      label="State"
                      value={company.state ?? ""}
                      onChange={(value) =>
                        updateCompany("state", value)
                      }
                    />

                    <Field
                      label="PIN Code"
                      value={company.pincode ?? ""}
                      maxLength={6}
                      error={errors.pincode}
                      onChange={(value) =>
                        updateCompany(
                          "pincode",
                          value.replace(/\D/g, "")
                        )
                      }
                    />
                  </div>
                </Section>
              </>
            )}

            {/* ========================================= */}
            {/* PLATFORM SETTINGS */}
            {/* ========================================= */}

            {activeTab === "platform" && (
              <>
                <Section
                  title="General Configuration"
                  description="Configure platform-wide preferences."
                  icon={<Globe size={24} />}
                >
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Field
                      label="ERP Platform Name"
                      value={platform.platformName ?? ""}
                      required
                      error={errors.platformName}
                      placeholder="Enter ERP platform name"
                      onChange={(value) =>
                        updatePlatform("platformName", value)
                      }
                    />

                    <SelectField
                      label="Default Timezone"
                      value={platform.timezone ?? ""}
                      error={errors.timezone}
                      options={timezones.map((value) => ({
                        value,
                        label: value,
                      }))}
                      onChange={(value) =>
                        updatePlatform("timezone", value)
                      }
                    />

                    <SelectField
                      label="Default Language"
                      value={platform.language ?? ""}
                      error={errors.language}
                      options={languages.map((value) => ({
                        value,
                        label: value,
                      }))}
                      onChange={(value) =>
                        updatePlatform("language", value)
                      }
                    />

                    <SelectField
                      label="Default Date Format"
                      value={platform.dateFormat ?? ""}
                      error={errors.dateFormat}
                      options={dateFormats.map((value) => ({
                        value,
                        label: value,
                      }))}
                      onChange={(value) =>
                        updatePlatform("dateFormat", value)
                      }
                    />
                  </div>
                </Section>

                <Section
                  title="Platform Access"
                  description="Manage registration and platform availability."
                  icon={<Server size={24} />}
                >
                  <div className="space-y-3">
                    <Toggle
                      label="Maintenance Mode"
                      description="Temporarily restrict normal ERP access during maintenance."
                      checked={platform.maintenanceMode}
                      onChange={(value) =>
                        updatePlatform("maintenanceMode", value)
                      }
                    />

                    <Toggle
                      label="Allow School Registration"
                      description="Permit authorized registration of new schools."
                      checked={platform.allowSchoolRegistration}
                      onChange={(value) =>
                        updatePlatform(
                          "allowSchoolRegistration",
                          value
                        )
                      }
                    />

                    {platform.maintenanceMode && (
                      <Notice warning>
                        Maintenance mode can affect all registered
                        schools. Enabling it in production must require
                        backend authorization and confirmation.
                        This draft does not change platform availability.
                      </Notice>
                    )}
                  </div>
                </Section>
              </>
            )}

            {/* ========================================= */}
            {/* BILLING SETTINGS */}
            {/* ========================================= */}

            {activeTab === "billing" && (
              <>
                <Section
                  title="Currency and Tax Settings"
                  description="Configure ERP subscription billing."
                  icon={<IndianRupee size={24} />}
                >
                  <div className="space-y-4">
                    <SelectField
                      label="Billing Currency"
                      value={billing.currency ?? ""}
                      options={currencies}
                      error={errors.currency}
                      onChange={(value) =>
                        updateBilling("currency", value)
                      }
                    />

                    <Toggle
                      label="Enable GST"
                      description="Include GST in applicable ERP subscription invoices."
                      checked={billing.gstEnabled}
                      onChange={(value) =>
                        updateBilling("gstEnabled", value)
                      }
                    />

                    {billing.gstEnabled && (
                      <Field
                        label="GST Percentage"
                        type="number"
                        value={billing.gstPercentage ?? ""}
                        error={errors.gstPercentage}
                        placeholder="Enter applicable GST percentage"
                        onChange={(value) =>
                          updateBilling("gstPercentage", value)
                        }
                      />
                    )}

                    <Notice>
                      Actual tax applicability, tax calculations and
                      invoice amounts must be verified by the backend.
                      Billing changes must not rewrite historical invoices.
                    </Notice>
                  </div>
                </Section>

                <Section
                  title="Invoice and Receipt Configuration"
                  description="Configure financial document numbering."
                  icon={<CreditCard size={24} />}
                >
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Field
                      label="Invoice Prefix"
                      value={billing.invoicePrefix ?? ""}
                      maxLength={15}
                      error={errors.invoicePrefix}
                      placeholder="Enter invoice prefix"
                      onChange={(value) =>
                        updateBilling(
                          "invoicePrefix",
                          value.toUpperCase()
                        )
                      }
                    />

                    <Field
                      label="Receipt Prefix"
                      value={billing.receiptPrefix ?? ""}
                      maxLength={15}
                      error={errors.receiptPrefix}
                      placeholder="Enter receipt prefix"
                      onChange={(value) =>
                        updateBilling(
                          "receiptPrefix",
                          value.toUpperCase()
                        )
                      }
                    />

                    <Field
                      label="Default Payment Due Days"
                      type="number"
                      value={billing.paymentDueDays ?? ""}
                      error={errors.paymentDueDays}
                      placeholder="Enter number of days"
                      onChange={(value) =>
                        updateBilling("paymentDueDays", value)
                      }
                    />
                  </div>
                </Section>

                <Section
                  title="Payment Preferences"
                  icon={<CreditCard size={24} />}
                >
                  <div className="space-y-3">
                    <Toggle
                      label="Allow Partial Payments"
                      description="Permit schools to pay subscription invoices in installments."
                      checked={billing.allowPartialPayments}
                      onChange={(value) =>
                        updateBilling(
                          "allowPartialPayments",
                          value
                        )
                      }
                    />

                    <Toggle
                      label="Automatic Invoice Generation"
                      description="Generate invoices through the backend billing schedule."
                      checked={billing.automaticInvoiceGeneration}
                      onChange={(value) =>
                        updateBilling(
                          "automaticInvoiceGeneration",
                          value
                        )
                      }
                    />
                  </div>
                </Section>
              </>
            )}

            {/* ========================================= */}
            {/* NOTIFICATION SETTINGS */}
            {/* ========================================= */}

            {activeTab === "notifications" && (
              <>
                <Section
                  title="Communication Channels"
                  description="Manage available notification channels."
                  icon={<Mail size={24} />}
                >
                  <div className="space-y-3">
                    <Toggle
                      label="Email Notifications"
                      description="Allow platform notifications through email."
                      checked={notifications.emailEnabled}
                      onChange={(value) =>
                        updateNotification("emailEnabled", value)
                      }
                    />

                    <Toggle
                      label="SMS Notifications"
                      description="Allow notifications through a configured SMS provider."
                      checked={notifications.smsEnabled}
                      onChange={(value) =>
                        updateNotification("smsEnabled", value)
                      }
                    />
                  </div>
                </Section>

                <Section
                  title="Subscription and Payment Reminders"
                  icon={<CalendarDays size={24} />}
                >
                  <div className="space-y-4">
                    <Toggle
                      label="Renewal Reminders"
                      description="Notify schools before their ERP subscription expires."
                      checked={notifications.renewalReminderEnabled}
                      onChange={(value) =>
                        updateNotification(
                          "renewalReminderEnabled",
                          value
                        )
                      }
                    />

                    {notifications.renewalReminderEnabled && (
                      <Field
                        label="Remind Before Expiry (Days)"
                        type="number"
                        value={notifications.renewalReminderDays ?? ""}
                        error={errors.renewalReminderDays}
                        onChange={(value) =>
                          updateNotification(
                            "renewalReminderDays",
                            value
                          )
                        }
                      />
                    )}

                    <Toggle
                      label="Payment Reminders"
                      description="Notify schools before outstanding invoices become due."
                      checked={notifications.paymentReminderEnabled}
                      onChange={(value) =>
                        updateNotification(
                          "paymentReminderEnabled",
                          value
                        )
                      }
                    />

                    {notifications.paymentReminderEnabled && (
                      <Field
                        label="Remind Before Due Date (Days)"
                        type="number"
                        value={notifications.paymentReminderDays ?? ""}
                        error={errors.paymentReminderDays}
                        onChange={(value) =>
                          updateNotification(
                            "paymentReminderDays",
                            value
                          )
                        }
                      />
                    )}

                    <Toggle
                      label="Payment Confirmation"
                      description="Send confirmation after verified payments."
                      checked={notifications.paymentConfirmation}
                      onChange={(value) =>
                        updateNotification(
                          "paymentConfirmation",
                          value
                        )
                      }
                    />
                  </div>
                </Section>

                <Section
                  title="Administrative Alerts"
                  icon={<Bell size={24} />}
                >
                  <div className="space-y-3">
                    <Toggle
                      label="School Registration Alerts"
                      description="Notify authorized administrators when a school is registered."
                      checked={notifications.schoolRegistrationAlert}
                      onChange={(value) =>
                        updateNotification(
                          "schoolRegistrationAlert",
                          value
                        )
                      }
                    />

                    <Toggle
                      label="Support Ticket Alerts"
                      description="Notify the support team about new school tickets."
                      checked={notifications.supportTicketAlert}
                      onChange={(value) =>
                        updateNotification(
                          "supportTicketAlert",
                          value
                        )
                      }
                    />

                    <Toggle
                      label="Security Alerts"
                      description="Notify authorized administrators about relevant security events."
                      checked={notifications.securityAlert}
                      onChange={(value) =>
                        updateNotification("securityAlert", value)
                      }
                    />

                    <Notice>
                      Email and SMS delivery require backend
                      integrations. Provider credentials must be
                      stored securely on the server.
                    </Notice>
                  </div>
                </Section>
              </>
            )}

            {/* ========================================= */}
            {/* SECURITY SETTINGS */}
            {/* ========================================= */}

            {activeTab === "security" && (
              <>
                <Section
                  title="Password Policy"
                  description="Configure administrative account password requirements."
                  icon={<LockKeyhole size={24} />}
                >
                  <div className="space-y-4">
                    <Field
                      label="Minimum Password Length"
                      type="number"
                      value={security.minimumPasswordLength ?? ""}
                      error={errors.minimumPasswordLength}
                      placeholder="Enter minimum password length"
                      onChange={(value) =>
                        updateSecurity(
                          "minimumPasswordLength",
                          value
                        )
                      }
                    />

                    <Toggle
                      label="Force Initial Password Change"
                      description="Require newly created administrators to replace temporary passwords."
                      checked={security.forcePasswordChange}
                      onChange={(value) =>
                        updateSecurity("forcePasswordChange", value)
                      }
                    />
                  </div>
                </Section>

                <Section
                  title="Session and Login Security"
                  icon={<Clock size={24} />}
                >
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Field
                      label="Session Timeout (Minutes)"
                      type="number"
                      value={security.sessionTimeoutMinutes ?? ""}
                      error={errors.sessionTimeoutMinutes}
                      onChange={(value) =>
                        updateSecurity(
                          "sessionTimeoutMinutes",
                          value
                        )
                      }
                    />

                    <Field
                      label="Maximum Failed Login Attempts"
                      type="number"
                      value={security.maximumLoginAttempts ?? ""}
                      error={errors.maximumLoginAttempts}
                      onChange={(value) =>
                        updateSecurity(
                          "maximumLoginAttempts",
                          value
                        )
                      }
                    />

                    <Field
                      label="Account Lock Duration (Minutes)"
                      type="number"
                      value={security.accountLockMinutes ?? ""}
                      error={errors.accountLockMinutes}
                      onChange={(value) =>
                        updateSecurity(
                          "accountLockMinutes",
                          value
                        )
                      }
                    />
                  </div>
                </Section>

                <Section
                  title="Additional Security"
                  icon={<ShieldCheck size={24} />}
                >
                  <div className="space-y-3">
                    <Toggle
                      label="Two-Factor Authentication"
                      description="Require an additional authentication factor for administrative access."
                      checked={security.twoFactorEnabled}
                      onChange={(value) =>
                        updateSecurity("twoFactorEnabled", value)
                      }
                    />

                    <Toggle
                      label="Login Alerts"
                      description="Send alerts about relevant administrative login activity."
                      checked={security.loginAlerts}
                      onChange={(value) =>
                        updateSecurity("loginAlerts", value)
                      }
                    />

                    <Notice warning>
                      These controls are configuration drafts only.
                      Password policies, session expiry, rate limiting,
                      account locking and two-factor authentication
                      must be implemented and enforced by the backend.
                    </Notice>
                  </div>
                </Section>
              </>
            )}

            {/* ========================================= */}
            {/* MY ACCOUNT */}
            {/* ========================================= */}

            {activeTab === "account" && (
              <>
                <Section
                  title="Account Overview"
                  icon={<UserRound size={24} />}
                >
                  <div className="flex flex-wrap items-center gap-4 rounded-xl bg-slate-50 p-5">
                    <div className="flex h-16 w-16 items-center justify-center rounded-xl bg-indigo-100 text-[#27348b]">
                      <UserRound size={32} />
                    </div>

                    <div className="min-w-0 flex-1">
                      <h3 className="break-words text-lg font-bold text-slate-900">
                        {settingsData?.account.name || "—"}
                      </h3>

                      <p className="mt-1 text-sm text-slate-500">
                        {settingsData?.account.email || "Account data unavailable"}
                      </p>

                      <p className="mt-2 text-xs text-slate-500">
                        Last login:{" "}
                        {formatDateTime(account.lastLogin)}
                      </p>
                    </div>

                    <span className="rounded-full bg-indigo-100 px-3 py-1 text-xs font-semibold text-[#27348b]">
                      {account.role || "—"}
                    </span>
                  </div>
                </Section>

                <Section
                  title="Personal Information"
                  description="Manage your Super Admin profile."
                  icon={<Phone size={24} />}
                >
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Field
                      label="Full Name"
                      value={account.name ?? ""}
                      required
                      error={errors.name}
                      onChange={(value) =>
                        updateAccount("name", value)
                      }
                    />

                    <Field
                      label="User ID"
                      value={account.userId ?? ""}
                      placeholder="User ID unavailable"
                      readOnly
                    />

                    <Field
                      label="Email Address"
                      type="email"
                      value={account.email ?? ""}
                      required
                      error={errors.email}
                      onChange={(value) =>
                        updateAccount("email", value)
                      }
                    />

                    <Field
                      label="Mobile Number"
                      type="tel"
                      value={account.phone ?? ""}
                      maxLength={10}
                      error={errors.phone}
                      onChange={(value) =>
                        updateAccount(
                          "phone",
                          value.replace(/\D/g, "")
                        )
                      }
                    />

                    <Field
                      label="Account Role"
                      value={account.role ?? ""}
                      placeholder="Role unavailable"
                      readOnly
                    />
                  </div>

                  <div className="mt-4">
                    <Notice>
                      User ID and account role cannot be modified
                      from this profile form. Changes to the account
                      email require secure backend verification.
                    </Notice>
                  </div>
                </Section>
              </>
            )}

            {/* VALIDATION ERRORS */}

            {Object.keys(errors).length > 0 && (
              <div
                role="alert"
                className="rounded-lg border border-red-100 bg-red-50 p-4 text-sm text-red-700"
              >
                Please correct the highlighted configuration fields.
              </div>
            )}

            {/* VALIDATION MESSAGE */}

            {message && (
              <div
                role="status"
                className="flex items-start gap-3 rounded-lg border border-blue-100 bg-blue-50 p-4 text-sm text-blue-700"
              >
                <CheckCircle2 size={19} className="shrink-0" />
                {message}
              </div>
            )}

            {/* SAVE SETTINGS FOOTER */}

            <div className={`${cardClass} flex flex-wrap items-center justify-end gap-3`}>
              <button
                type="button"
                onClick={resetCurrentTab}
                disabled={!hasChanges}
                className={secondaryButton}
              >
                <RotateCcw size={17} />
                Reset Changes
              </button>

              <button
                type="submit"
                className={secondaryButton}
              >
                <CheckCircle2 size={17} />
                Validate Settings
              </button>

              <button
                type="button"
                disabled
                title="Available after backend integration"
                className={primaryButton}
              >
                <Save size={17} />
                Save Changes
              </button>
            </div>
          </form>

          {/* ========================================= */}
          {/* CHANGE PASSWORD - SEPARATE FORM */}
          {/* ========================================= */}

          {activeTab === "account" && (
            <Section
              title="Change Password"
              description="Manage your account password securely."
              icon={<LockKeyhole size={24} />}
            >
              <form
                onSubmit={validatePassword}
                noValidate
                className="space-y-4"
              >
                <PasswordInput
                  label="Current Password"
                  value={passwordForm.currentPassword}
                  autoComplete="current-password"
                  onChange={(value) =>
                    updatePassword("currentPassword", value)
                  }
                />

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <PasswordInput
                    label="New Password"
                    value={passwordForm.newPassword}
                    onChange={(value) =>
                      updatePassword("newPassword", value)
                    }
                  />

                  <PasswordInput
                    label="Confirm New Password"
                    value={passwordForm.confirmPassword}
                    onChange={(value) =>
                      updatePassword("confirmPassword", value)
                    }
                  />
                </div>

                <Notice>
                  Existing passwords are never retrieved or
                  displayed. The backend must verify the current
                  password, enforce the password policy and securely
                  hash the new password.
                </Notice>

                {passwordError && (
                  <p
                    role="alert"
                    className="rounded-lg bg-red-50 p-3 text-sm text-red-700"
                  >
                    {passwordError}
                  </p>
                )}

                {passwordMessage && (
                  <p
                    role="status"
                    className="rounded-lg bg-blue-50 p-3 text-sm text-blue-700"
                  >
                    {passwordMessage}
                  </p>
                )}

                <div className="flex flex-wrap justify-end gap-3 border-t border-gray-100 pt-4">
                  <button
                    type="button"
                    onClick={() => {
                      setPasswordForm({
                        currentPassword: "",
                        newPassword: "",
                        confirmPassword: "",
                      });

                      setPasswordError("");
                      setPasswordMessage("");
                    }}
                    className={secondaryButton}
                  >
                    <RotateCcw size={17} />
                    Clear
                  </button>

                  <button
                    type="submit"
                    className={secondaryButton}
                  >
                    Validate Password
                  </button>

                  <button
                    type="button"
                    disabled
                    title="Available after backend integration"
                    className={primaryButton}
                  >
                    <LockKeyhole size={17} />
                    Change Password
                  </button>
                </div>
              </form>
            </Section>
          )}
        </div>
      </div>
    </div>
  );
}