export interface PlatformSettings {
  companyName: string;
  companyEmail: string;
  companyPhone: string;
  timezone: string;
  currency: string;
  dateFormat: string;
  renewalReminderDays: number;
  emailNotifications: boolean;
  inAppNotifications: boolean;
  sessionTimeoutMinutes: number;
  minimumPasswordLength: number;
  requireStrongPassword: boolean;
  supportEmail: string;
  supportHours: string;
  maintenanceMode: boolean;
  maintenanceMessage: string;
}