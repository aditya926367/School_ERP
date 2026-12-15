// Column types of the Parent dashboard queries, keyed by SHA-256 of the
// whitespace-normalised SQL text. Generated from the queries in
// parent-dashboard.service.ts / student-dashboard.service.ts /
// admin-dashboard.service.ts (Parent V1.1). A query whose SQL text changes no
// longer matches and is simply executed on its own (still correct).
import type { ColumnTypes } from "../lib/sql-batch-replay";

export const PARENT_DASHBOARD_COLUMN_TYPES: ColumnTypes = {
  // SELECT id, CONCAT_WS( ' ', first_name, last_name ) AS full_name, relationship FROM school_
  "d2b7c505a36f905a317b186f4baee27b2be087fbe0b14de14eec96c674699d22": [["id", "uuid"], ["full_name", "text"], ["relationship", "varchar"]],
  // SELECT id, name, start_date::text, end_date::text, is_current, status FROM school_erp.acad
  "58df5735e7d3b9077dec5b30799d8d78f15ebe36441705e61ad96bab8c441a3c": [["id", "uuid"], ["name", "varchar"], ["start_date", "text"], ["end_date", "text"], ["is_current", "bool"], ["status", "varchar"]],
  // SELECT id, name, school_code, logo_url FROM school_erp.schools WHERE id = $1::uuid
  "d031e5368392be550aa17b97db9ce51d86d48bfcd3f7ebd5a56b6f54733ab941": [["id", "uuid"], ["name", "varchar"], ["school_code", "varchar"], ["logo_url", "text"]],
  // SELECT minimum_attendance_percentage::float8 AS threshold FROM school_erp.system_settings
  "7784147dcdd0b55423c2ac515c059e4fd2c4e60444d9bddf2ddff7cbd876e6e1": [["threshold", "float8"]],
  // SELECT ( SELECT COUNT(*)::integer FROM school_erp.messages WHERE school_id = $1::uuid AND
  "90bd1b89e8516d040cae45a3e4a930da8479aec8ad7be6231b3744a94bc20d6b": [["unread_messages", "int4"], ["unread_notifications", "int4"]],
  // SELECT id, reference_no, title, notice_type, priority, published_at FROM school_erp.notice
  "3da9dd270d4bdcb77595baf0fe45d86033c01e57ad14159bfa620ee2ef43f21a": [["id", "uuid"], ["reference_no", "varchar"], ["title", "varchar"], ["notice_type", "varchar"], ["priority", "varchar"], ["published_at", "timestamptz"]],
  // SELECT id, title, body, notification_type, reference_id, is_read, created_at FROM school_e
  "a5f051ada6f94c1ba9f6bcf1a1121b6097459a04b3e339bc06715d400323c3f8": [["id", "uuid"], ["title", "varchar"], ["body", "text"], ["notification_type", "varchar"], ["reference_id", "uuid"], ["is_read", "bool"], ["created_at", "timestamptz"]],
  // SELECT st.id, st.admission_no, CONCAT_WS( ' ', st.first_name, st.last_name ) AS full_name,
  "bc5145ac20bca52440b2e4b22f5f72e095ce175d7b5304830cf5b06cfa3b224d": [["id", "uuid"], ["admission_no", "varchar"], ["full_name", "text"], ["photo_file_id", "uuid"], ["class_id", "uuid"], ["class_name", "varchar"], ["section_id", "uuid"], ["section_name", "varchar"], ["roll_no", "varchar"], ["is_primary", "bool"]],
  // SELECT id, title, holiday_date, end_date, holiday_type FROM school_erp.holidays WHERE scho
  "3c75f98555235bd2bce239b0591446aba65e384f876951610cf8cc5f6819d848": [["id", "uuid"], ["title", "varchar"], ["holiday_date", "date"], ["end_date", "date"], ["holiday_type", "varchar"]],
  // WITH linked_children AS ( SELECT DISTINCT st.id AS student_id FROM school_erp.student_guar
  "9dbe1096307c7807d88e766f1cb152188c21e2aaa33545136cb5456903d4f633": [["total_billed", "text"], ["total_paid", "text"], ["total_outstanding", "text"], ["pending_invoices", "int4"]],
  // SELECT st.id, st.admission_no, CONCAT_WS( ' ', st.first_name, st.last_name ) AS full_name,
  "76483ee26ce69598d530a3c0c9e083ff5da99575a25da7686260bef04332feb1": [["id", "uuid"], ["admission_no", "varchar"], ["full_name", "text"], ["status", "varchar"], ["campus_id", "uuid"], ["photo_file_id", "uuid"]],
  // SELECT e.id, e.class_id, c.name AS class_name, e.section_id, sec.name AS section_name, e.r
  "578deb3b746b38889a8099eeaedc5516f6e4a64a3d7854ba3da782f8481e89d7": [["id", "uuid"], ["class_id", "uuid"], ["class_name", "varchar"], ["section_id", "uuid"], ["section_name", "varchar"], ["roll_no", "varchar"], ["status", "varchar"], ["class_teacher_name", "text"]],
  // SELECT COUNT(*)::integer AS recorded_days, COUNT(*) FILTER ( WHERE status = 'present' )::i
  "4fef4b61926e6ca0b2078b67c9ea07fec4949b5effbe6c4a471b52e9b413a5f2": [["recorded_days", "int4"], ["present_days", "int4"], ["absent_days", "int4"], ["late_days", "int4"], ["leave_days", "int4"], ["attendance_percentage", "float8"]],
  // SELECT attendance_date::text AS attendance_date, status FROM school_erp.student_attendance
  "a0842507b0ba47a4016c7d591b0eadf96231a50df7d00db5655f1e472d14f102": [["attendance_date", "text"], ["status", "varchar"]],
  // WITH expected_subjects AS ( SELECT es.exam_id, es.section_id, COUNT(*)::integer AS subject
  "4c604d5dbc3d7ddb57125dda3e1954671389442d20c55c2b21cd0f5045943eee": [["exam_id", "uuid"], ["exam_name", "varchar"], ["section_id", "uuid"], ["subject_count", "int4"], ["published_at", "timestamptz"], ["maximum_marks", "text"], ["obtained_marks", "text"], ["percentage", "float8"], ["result_status", "text"]],
  // WITH allocations AS ( SELECT pa.invoice_id, SUM(pa.amount) AS paid_amount FROM school_erp.
  "a0c7e91cef497acf135092170365298470eb0a81d74f8e7af393960455e24a2f": [["total_invoices", "int4"], ["total_billed", "text"], ["total_paid", "text"], ["total_outstanding", "text"], ["overdue_amount", "text"], ["pending_invoices", "int4"]],
  // WITH allocations AS ( SELECT pa.invoice_id, SUM(pa.amount) AS paid_amount FROM school_erp.
  "598bab756c6a281b7e3fd8c3c8f843b113351554250f9abc4e1101a0c7727151": [["id", "uuid"], ["invoice_no", "varchar"], ["invoice_date", "date"], ["due_date", "date"], ["status", "varchar"], ["total_amount", "text"], ["paid_amount", "text"], ["outstanding_amount", "text"]],
  // SELECT id, title, category, award_date, achievement_level, position FROM school_erp.studen
  "f0710b83a4e4e294683d223053d89014e95ec3c8c38bfaac1aaa070243d2535a": [["id", "uuid"], ["title", "varchar"], ["category", "varchar"], ["award_date", "date"], ["achievement_level", "varchar"], ["position", "varchar"]],
  // SELECT id, certificate_no, certificate_title, certificate_type, issue_date FROM school_erp
  "f0371dd60418079d41af3713c342817760eba781d18ed3e89288afbe7fd658b2": [["id", "uuid"], ["certificate_no", "varchar"], ["certificate_title", "varchar"], ["certificate_type", "varchar"], ["issue_date", "date"]],
  // SELECT t.id, t.period_no, t.period_type, t.title, t.start_time::text, t.end_time::text, t.
  "759c1067997876abda8571800f7068fe5631e32b6c81c94e4c921d66ae628435": [["id", "uuid"], ["period_no", "int2"], ["period_type", "varchar"], ["title", "varchar"], ["start_time", "text"], ["end_time", "text"], ["room_no", "varchar"], ["subject_name", "varchar"], ["teacher_name", "text"]],
  // SELECT COUNT(*)::integer AS total_homework, COUNT(*) FILTER ( WHERE h.status = 'published'
  "ecb1fffe7a58d49e3a1cbc5d60e11467474a5eb1431f989402f7872bfd6dbd54": [["total_homework", "int4"], ["pending_homework", "int4"], ["submitted_homework", "int4"], ["evaluated_homework", "int4"], ["overdue_homework", "int4"]],
  // SELECT h.id, h.title, h.assigned_date, h.due_date, h.status AS homework_status, h.max_mark
  "86b887341b70d60d353f6a1241fe8dcfb9cd6a37307d0b86d7508792ab400d13": [["id", "uuid"], ["title", "varchar"], ["assigned_date", "date"], ["due_date", "date"], ["homework_status", "varchar"], ["max_marks", "text"], ["subject_name", "varchar"], ["submission_status", "varchar"], ["marks", "text"], ["feedback", "text"]],
  // SELECT ex.id AS exam_id, ex.name AS exam_name, es.id AS exam_subject_id, sub.name AS subje
  "bc816b5c310ed7391353590dd4599d7fa5ef6919949cf6d1554d14ecacfaa3ef": [["exam_id", "uuid"], ["exam_name", "varchar"], ["exam_subject_id", "uuid"], ["subject_name", "varchar"], ["exam_date", "date"], ["start_time", "text"], ["end_time", "text"], ["room_no", "varchar"], ["max_marks", "text"]],
  // SELECT id, title, content, priority, published_at FROM school_erp.announcements WHERE scho
  "8ad54134389728c9f64edf0739ab76e635850f6b6ff05c91ef3719aacf101a2f": [["id", "uuid"], ["title", "varchar"], ["content", "text"], ["priority", "varchar"], ["published_at", "timestamptz"]],
};
