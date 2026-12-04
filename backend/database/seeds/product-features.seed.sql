
BEGIN;
SET LOCAL lock_timeout = '15s';
SET LOCAL statement_timeout = '60s';
DO $$
BEGIN
  IF (
    SELECT COUNT(*)
    FROM information_schema.tables
    WHERE table_schema = 'school_erp'
      AND table_type = 'BASE TABLE'
  ) <> 98 THEN
    RAISE EXCEPTION 'Expected 98 database tables';
  END IF;
END $$;
INSERT INTO school_erp.product_features (
  feature_code,
  feature_name,
  category,
  is_core,
  is_available,
  default_enabled,
  display_order
)
VALUES
('SCHOOL_PROFILE', 'School Profile', 'Core Modules', true, true, true, 10),
('USER_MANAGEMENT', 'User Management', 'Core Modules', true, true, true, 20),
('ACADEMIC_YEAR', 'Academic Years', 'Core Modules', true, true, true, 30),
('CLASS_SECTION', 'Classes & Sections', 'Core Modules', true, true, true, 40),
('SUBJECT', 'Subjects', 'Core Modules', true, true, true, 50),
('STUDENT', 'Students', 'Core Modules', true, true, true, 60),
('STAFF', 'Staff', 'Core Modules', true, true, true, 70),
('PARENT', 'Parents', 'Core Modules', true, true, true, 80),
('AUDIT_LOG', 'Audit Logs', 'Core Modules', true, true, true, 90),
('SYSTEM_SETTINGS', 'System Settings', 'Core Modules', true, true, true, 100),
('ADMISSION', 'Admissions', 'Academics & Attendance', false, true, true, 110),
('ATTENDANCE', 'Student Attendance', 'Academics & Attendance', false, true, true, 120),
('STAFF_ATTENDANCE', 'Staff Attendance', 'Academics & Attendance', false, true, true, 130),
('TIMETABLE', 'Timetable', 'Academics & Attendance', false, true, true, 140),
('HOMEWORK', 'Homework', 'Academics & Attendance', false, true, true, 150),
('EXAMINATION', 'Examination', 'Academics & Attendance', false, true, true, 160),
('HOLIDAY', 'Holiday Calendar', 'Academics & Attendance', false, true, true, 170),
('FEES', 'Fees Management', 'Finance & Library', false, true, true, 180),
('EXPENSE', 'Expenses', 'Finance & Library', false, true, true, 190),
('PAYROLL', 'Payroll', 'Finance & Library', false, true, true, 200),
('LIBRARY', 'Library Management', 'Finance & Library', false, true, true, 210),
('ANNOUNCEMENT', 'Announcements', 'Communication', false, true, true, 220),
('NOTICE', 'Notices', 'Communication', false, true, true, 230),
('MESSAGING', 'Messaging', 'Communication', false, true, true, 240),
('NOTIFICATION', 'Notifications', 'Communication', false, true, true, 250),
('CERTIFICATE', 'Certificates', 'Certificates & Reports', false, true, true, 260),
('AWARD', 'Awards', 'Certificates & Reports', false, true, true, 270),
('ACADEMIC_REPORTS', 'Academic Reports', 'Certificates & Reports', false, true, true, 280),
('ATTENDANCE_REPORTS', 'Attendance Reports', 'Certificates & Reports', false, true, true, 290),
('FINANCE_REPORTS', 'Finance Reports', 'Certificates & Reports', false, true, true, 300),
('TRANSPORT', 'Transport', 'Future Modules', false, false, false, 310),
('HOSTEL', 'Hostel', 'Future Modules', false, false, false, 320),
('AI_ASSISTANT', 'AI Assistant', 'Future Modules', false, false, false, 330),
('BIOMETRIC', 'Biometric Attendance', 'Future Modules', false, false, false, 340),
('ONLINE_PAYMENT', 'Online Payment', 'Future Modules', false, false, false, 350),
('SMS', 'SMS Integration', 'Future Modules', false, false, false, 360),
('WHATSAPP', 'WhatsApp Integration', 'Future Modules', false, false, false, 370),
('ONLINE_CLASS', 'Online Classes', 'Future Modules', false, false, false, 380)
ON CONFLICT (feature_code) DO NOTHING;
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM (VALUES
      ('SCHOOL_PROFILE', 'School Profile', 'Core Modules', true, true, true, 10),
('USER_MANAGEMENT', 'User Management', 'Core Modules', true, true, true, 20),
('ACADEMIC_YEAR', 'Academic Years', 'Core Modules', true, true, true, 30),
('CLASS_SECTION', 'Classes & Sections', 'Core Modules', true, true, true, 40),
('SUBJECT', 'Subjects', 'Core Modules', true, true, true, 50),
('STUDENT', 'Students', 'Core Modules', true, true, true, 60),
('STAFF', 'Staff', 'Core Modules', true, true, true, 70),
('PARENT', 'Parents', 'Core Modules', true, true, true, 80),
('AUDIT_LOG', 'Audit Logs', 'Core Modules', true, true, true, 90),
('SYSTEM_SETTINGS', 'System Settings', 'Core Modules', true, true, true, 100),
('ADMISSION', 'Admissions', 'Academics & Attendance', false, true, true, 110),
('ATTENDANCE', 'Student Attendance', 'Academics & Attendance', false, true, true, 120),
('STAFF_ATTENDANCE', 'Staff Attendance', 'Academics & Attendance', false, true, true, 130),
('TIMETABLE', 'Timetable', 'Academics & Attendance', false, true, true, 140),
('HOMEWORK', 'Homework', 'Academics & Attendance', false, true, true, 150),
('EXAMINATION', 'Examination', 'Academics & Attendance', false, true, true, 160),
('HOLIDAY', 'Holiday Calendar', 'Academics & Attendance', false, true, true, 170),
('FEES', 'Fees Management', 'Finance & Library', false, true, true, 180),
('EXPENSE', 'Expenses', 'Finance & Library', false, true, true, 190),
('PAYROLL', 'Payroll', 'Finance & Library', false, true, true, 200),
('LIBRARY', 'Library Management', 'Finance & Library', false, true, true, 210),
('ANNOUNCEMENT', 'Announcements', 'Communication', false, true, true, 220),
('NOTICE', 'Notices', 'Communication', false, true, true, 230),
('MESSAGING', 'Messaging', 'Communication', false, true, true, 240),
('NOTIFICATION', 'Notifications', 'Communication', false, true, true, 250),
('CERTIFICATE', 'Certificates', 'Certificates & Reports', false, true, true, 260),
('AWARD', 'Awards', 'Certificates & Reports', false, true, true, 270),
('ACADEMIC_REPORTS', 'Academic Reports', 'Certificates & Reports', false, true, true, 280),
('ATTENDANCE_REPORTS', 'Attendance Reports', 'Certificates & Reports', false, true, true, 290),
('FINANCE_REPORTS', 'Finance Reports', 'Certificates & Reports', false, true, true, 300),
('TRANSPORT', 'Transport', 'Future Modules', false, false, false, 310),
('HOSTEL', 'Hostel', 'Future Modules', false, false, false, 320),
('AI_ASSISTANT', 'AI Assistant', 'Future Modules', false, false, false, 330),
('BIOMETRIC', 'Biometric Attendance', 'Future Modules', false, false, false, 340),
('ONLINE_PAYMENT', 'Online Payment', 'Future Modules', false, false, false, 350),
('SMS', 'SMS Integration', 'Future Modules', false, false, false, 360),
('WHATSAPP', 'WhatsApp Integration', 'Future Modules', false, false, false, 370),
('ONLINE_CLASS', 'Online Classes', 'Future Modules', false, false, false, 380)
    ) AS expected(
      code, name, category, core,
      available, enabled, display_order
    )
    LEFT JOIN school_erp.product_features actual
      ON actual.feature_code = expected.code
    WHERE actual.feature_code IS NULL
       OR actual.feature_name IS DISTINCT FROM expected.name
       OR actual.category IS DISTINCT FROM expected.category
       OR actual.is_core IS DISTINCT FROM expected.core
       OR actual.is_available IS DISTINCT FROM expected.available
       OR actual.default_enabled IS DISTINCT FROM expected.enabled
  ) THEN
    RAISE EXCEPTION 'Feature catalogue verification failed';
  END IF;
END $$;
COMMIT;
