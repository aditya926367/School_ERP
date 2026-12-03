import {
  getDefaultCustomization,
  customizationOptions,
} from "../data/customization.data";
import {
  getPreviewSchools,
} from "./schoolPreviewStore";
import type {
  SchoolCustomizationSettings,
  SchoolCustomizationRecord,
} from "../types/customization.types";
const STORAGE_KEY =
  "erp_super_admin_customization_preview_v1";
type RecordMap =
  Record<string, SchoolCustomizationRecord>;
function readRecords(): RecordMap {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed === "object" &&
      !Array.isArray(parsed)
    ) {
      return parsed as RecordMap;
    }
  } catch {
    // Fall back to preview defaults.
  }
  return {};
}
export function validateCustomization(
  settings: SchoolCustomizationSettings
): void {
  const defaults = getDefaultCustomization("");
  for (const key of Object.keys(defaults) as
    (keyof SchoolCustomizationSettings)[]) {
    if (typeof settings[key] !== typeof defaults[key]) {
      throw new Error("Invalid customization value.");
    }
  }
  if (
    !settings.displayName.trim() ||
    settings.displayName.length > 180
  ) {
    throw new Error("Enter a valid school display name.");
  }
  if (!/^#[0-9a-fA-F]{6}$/.test(settings.primaryColor)) {
    throw new Error("Invalid primary color.");
  }
  if (!/^[A-Z0-9-]{1,12}$/.test(settings.receiptPrefix)) {
    throw new Error(
      "Receipt prefix must contain 1-12 uppercase letters, numbers or hyphens."
    );
  }
  if (
    !customizationOptions.dateFormats.includes(settings.dateFormat) ||
    !customizationOptions.timeFormats.includes(settings.timeFormat) ||
    !customizationOptions.languages.includes(settings.language) ||
    !customizationOptions.attendanceModes.includes(settings.attendanceMode) ||
    !customizationOptions.gradingSystems.includes(settings.gradingSystem)
  ) {
    throw new Error("Invalid customization option.");
  }
  if (
    settings.logo &&
    (
      settings.logo.length > 300000 ||
      !/^data:image\/(?:png|jpeg|webp);base64,/.test(settings.logo)
    )
  ) {
    throw new Error("Invalid logo preview.");
  }
  if (
    settings.receiptFooter.length > 500 ||
    settings.documentHeader.length > 500 ||
    settings.documentFooter.length > 500
  ) {
    throw new Error("Document text is too long.");
  }
}
export function getSchoolCustomization(
  schoolId: string,
  schoolName: string
): SchoolCustomizationSettings {
  const defaults = getDefaultCustomization(schoolName);
  try {
    const settings = {
      ...defaults,
      ...readRecords()[schoolId]?.settings,
    };
    validateCustomization(settings);
    return settings;
  } catch {
    return defaults;
  }
}
export function saveSchoolCustomization(
  schoolId: string,
  settings: SchoolCustomizationSettings
): void {
  if (!getPreviewSchools().some(
    school => school.id === schoolId
  )) {
    throw new Error("School not found.");
  }
  validateCustomization(settings);
  const records = readRecords();
  records[schoolId] = {
    schoolId,
    settings: { ...settings },
    updatedAt: new Date().toISOString(),
  };
  sessionStorage.setItem(
    STORAGE_KEY,
    JSON.stringify(records)
  );
}