export interface SchoolCustomizationSettings {
  displayName: string;
  logo: string;
  primaryColor: string;
  dateFormat: string;
  timeFormat: string;
  language: string;
  attendanceMode: string;
  allowLateAttendance: boolean;
  receiptPrefix: string;
  receiptFooter: string;
  gradingSystem: string;
  showGradesOnReport: boolean;
  emailNotifications: boolean;
  inAppNotifications: boolean;
  documentHeader: string;
  documentFooter: string;
}
export interface SchoolCustomizationRecord {
  schoolId: string;
  settings: SchoolCustomizationSettings;
  updatedAt: string;
}