import type {
  SchoolCustomizationSettings,
} from "../types/customization.types";
export function getDefaultCustomization(
  schoolName: string
): SchoolCustomizationSettings {
  return {
    displayName: schoolName,
    logo: "",
    primaryColor: "#27348b",
    dateFormat: "DD/MM/YYYY",
    timeFormat: "12-hour",
    language: "English",
    attendanceMode: "Daily",
    allowLateAttendance: true,
    receiptPrefix: "REC",
    receiptFooter: "Thank you",
    gradingSystem: "Percentage",
    showGradesOnReport: true,
    emailNotifications: false,
    inAppNotifications: true,
    documentHeader: "School name and logo",
    documentFooter: "Authorized signature",
  };
}
// Temporary preview options.
// Configurable production options will be backend-owned.
export const customizationOptions = {
  dateFormats: [
    "DD/MM/YYYY",
    "MM/DD/YYYY",
    "YYYY-MM-DD",
  ],
  timeFormats: [
    "12-hour",
    "24-hour",
  ],
  languages: [
    "English",
    "Hindi",
  ],
  attendanceModes: [
    "Daily",
    "Period-wise",
  ],
  gradingSystems: [
    "Percentage",
    "Letter Grade",
    "CGPA",
  ],
};
export const brandingColors = [
  "#27348b",
  "#1e40af",
  "#166534",
  "#7c2d12",
  "#581c87",
  "#334155",
];