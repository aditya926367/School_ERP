import type { PlatformSettings } from "../types/settings.types";
export const defaultPlatformSettings: PlatformSettings = {
  companyName: "ADEE Tech Consultancy",
  companyEmail: "",
  companyPhone: "",
  timezone: "Asia/Kolkata",
  currency: "INR",
  dateFormat: "DD/MM/YYYY",
  renewalReminderDays: 30,
  emailNotifications: false,
  inAppNotifications: true,
  sessionTimeoutMinutes: 30,
  minimumPasswordLength: 12,
  requireStrongPassword: true,
  supportEmail: "",
  supportHours: "Monday - Saturday, 9 AM - 6 PM",
  maintenanceMode: false,
  maintenanceMessage: "The platform is temporarily under maintenance.",
};