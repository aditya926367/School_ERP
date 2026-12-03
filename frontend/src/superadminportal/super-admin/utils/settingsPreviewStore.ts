import type { PlatformSettings } from "../types/settings.types";
import { defaultPlatformSettings } from "../data/settings.data";
import { addPreviewAuditLog } from "./auditLogPreviewStore";
const KEY = "erp_super_admin_settings_preview_v1";
export function validatePlatformSettings(
  settings: PlatformSettings
): void {
  for (const key of Object.keys(defaultPlatformSettings) as
    (keyof PlatformSettings)[]) {
    if (typeof settings[key] !== typeof defaultPlatformSettings[key]) {
      throw new Error("Invalid setting: " + key);
    }
  }
  if (!settings.companyName.trim() || settings.companyName.length > 180) {
    throw new Error("Enter a valid company name.");
  }
  for (const email of [settings.companyEmail, settings.supportEmail]) {
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new Error("Enter valid email addresses.");
    }
  }
  if (
    settings.companyPhone &&
    !/^[+\d\s()-]{7,20}$/.test(settings.companyPhone)
  ) {
    throw new Error("Enter a valid company phone.");
  }
  if (!["Asia/Kolkata", "UTC"].includes(settings.timezone)) {
    throw new Error("Invalid timezone.");
  }
  if (settings.currency !== "INR") {
    throw new Error("Only INR is supported in this preview.");
  }
  if (!["DD/MM/YYYY", "MM/DD/YYYY", "YYYY-MM-DD"].includes(settings.dateFormat)) {
    throw new Error("Invalid date format.");
  }
  const ranges: [number, number, number, string][] = [
    [settings.renewalReminderDays, 1, 90, "Renewal reminder"],
    [settings.sessionTimeoutMinutes, 5, 480, "Session timeout"],
    [settings.minimumPasswordLength, 8, 64, "Password length"],
  ];
  for (const [value, min, max, label] of ranges) {
    if (!Number.isInteger(value) || value < min || value > max) {
      throw new Error(label + " must be between " + min + " and " + max + ".");
    }
  }
  if (
    settings.maintenanceMode &&
    !settings.maintenanceMessage.trim()
  ) {
    throw new Error("Enter a maintenance message.");
  }
  if (
    settings.maintenanceMessage.length > 500 ||
    settings.supportHours.length > 200
  ) {
    throw new Error("Settings text exceeds its maximum length.");
  }
}
export function getPreviewPlatformSettings(): PlatformSettings {
  const raw = sessionStorage.getItem(KEY);
  if (!raw) return { ...defaultPlatformSettings };
  const settings = {
    ...defaultPlatformSettings,
    ...JSON.parse(raw),
  };
  validatePlatformSettings(settings);
  return settings;
}
export function savePreviewPlatformSettings(
  settings: PlatformSettings
): void {
  validatePlatformSettings(settings);
  const previous = getPreviewPlatformSettings();
  const changed = (
    Object.keys(defaultPlatformSettings) as
      (keyof PlatformSettings)[]
  ).filter(key => previous[key] !== settings[key]);
  if (!changed.length) return;
  const oldRaw = sessionStorage.getItem(KEY);
  sessionStorage.setItem(KEY, JSON.stringify(settings));
  try {
    addPreviewAuditLog({
      module: "Settings",
      action: "Updated",
      description: "Platform preferences updated: " + changed.join(", "),
    });
  } catch (error) {
    if (oldRaw === null) {
      sessionStorage.removeItem(KEY);
    } else {
      sessionStorage.setItem(KEY, oldRaw);
    }
    throw error;
  }
}