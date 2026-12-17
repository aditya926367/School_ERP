import { requireFeature, requireAllFeatures } from "../../superAdminPortal/super-admin/middleware/feature-access.middleware";

import { Router } from "express";

import adminSchoolProfileRoutes from "./admin-school-profile.routes";

// Academic Management
import academicYearRoutes from "./academic-year.routes";
import classSectionRoutes from "./class-section.routes";
import subjectRoutes from "./subject.routes";
import holidayRoutes from "./holiday.routes";

// User and Student Management
import userRoutes from "./user.routes";
import studentManagementRoutes from "./student-management.routes";
import admissionRoutes from "./admission.routes";
import teacherManagementRoutes from "./teacher-management.routes";
import adminTeacherRoutes from "./admin-teacher.routes";
import addStaffRoutes from "./addStaff.routes";
import adminClassRoutes from "./admin-class.routes";
import adminStudentRoutes from "./admin-student.routes";
import parentManagementRoutes from "./parent-management.routes";

// Attendance and Academics
import attendanceRoutes from "../common/attendance.routes";
import staffAttendanceRoutes from "./staff-attendance.routes";
import timetableRoutes from "../common/timetable.routes";
import homeworkRoutes from "../common/homework.routes";
import gradingRoutes from "./grading.routes";
import examRoutes from "../common/exam.routes";
import marksRoutes from "../common/marks.routes";
import resultRoutes from "../common/result.routes";

// Fee Management
import feeStructureRoutes from "../accountant/fee-structure.routes";
import { feeEditDecisionRoutes } from "../accountant/fee-edit-request.routes";
import feeAssignmentRoutes, {
  discountApprovalRoutes,
} from "../accountant/fee-assignment.routes";
import studentFeeBillRoutes from "../accountant/student-fee-bill.routes";
import feeCollectionRoutes from "../accountant/fee-collection.routes";
import receiptRoutes from "../accountant/receipt.routes";
import pendingDuesRoutes from "../accountant/pending-dues.routes";
import financeReportRoutes from "../accountant/finance-report.routes";

// Expense Management
import expenseRoutes, {
  expenseApprovalRoutes,
} from "../accountant/expense.routes";

// Payroll and Salary Management
import salaryStructureRoutes, {
  salaryStructureManagementRoutes,
} from "../accountant/salary-structure.routes";

import payrollRoutes, {
  payrollApprovalRoutes,
} from "../accountant/payroll.routes";

import salaryPaymentRoutes from "../accountant/salary-payment.routes";

import payslipRoutes, {
  personalPayslipRoutes,
} from "../accountant/payslip.routes";

// Finance Dashboard
import accountantDashboardRoutes from "../accountant/accountant-dashboard.routes";

// Communication Management
import announcementRoutes, {
  adminAnnouncementFeedRoutes,
} from "../common/announcement.routes";

import noticeRoutes, {
  adminNoticeFeedRoutes,
} from "./notice.routes";

import messageRoutes from "../common/message.routes";
import notificationRoutes from "../common/notification.routes";

import certificateRoutes from "./certificate.routes";

import awardRoutes from "./award.routes";
import academicReportRoutes from "./academic-report.routes";
import attendanceReportRoutes from "./attendance-report.routes";
import auditLogRoutes from "./audit-log.routes";
import systemSettingRoutes from "./system-setting.routes";
import adminDashboardRoutes from "./admin-dashboard.routes";

const router = Router();

// ==========================================
// SCHOOL PROFILE
// ==========================================

// School Profile: information, board and branding files (schools + system_settings)
router.use("/school-profile", adminSchoolProfileRoutes);

// ==========================================
// ACADEMIC MANAGEMENT
// ==========================================

router.use("/academic-years", academicYearRoutes);
router.use("/", classSectionRoutes);
router.use("/", subjectRoutes);
router.use("/holidays", requireFeature("HOLIDAY"), holidayRoutes);

// ==========================================
// USER AND STUDENT MANAGEMENT
// ==========================================

router.use("/", userRoutes);
router.use("/students", studentManagementRoutes);
router.use("/admissions", requireFeature("ADMISSION"), admissionRoutes);
router.use("/", teacherManagementRoutes);
router.use("/teachers", adminTeacherRoutes);
// Non-teaching staff (accountant, librarian, driver, ...) with logins
router.use("/add-staff", addStaffRoutes);
router.use("/student-records", adminStudentRoutes);
router.use("/class-management", adminClassRoutes);
router.use("/parents", parentManagementRoutes);

// ==========================================
// ATTENDANCE MANAGEMENT
// ==========================================

router.use("/attendance", requireFeature("ATTENDANCE"), attendanceRoutes);
router.use("/staff-attendance", requireFeature("STAFF_ATTENDANCE"), staffAttendanceRoutes);

// ==========================================
// ACADEMIC OPERATIONS
// ==========================================

router.use("/timetable", requireFeature("TIMETABLE"), timetableRoutes);
router.use("/homework", requireFeature("HOMEWORK"), homeworkRoutes);
router.use("/grading", requireFeature("EXAMINATION"), gradingRoutes);
router.use("/exams", requireFeature("EXAMINATION"), examRoutes);
router.use("/marks", requireFeature("EXAMINATION"), marksRoutes);
router.use("/results", requireFeature("EXAMINATION"), resultRoutes);

// ==========================================
// FEE MANAGEMENT
// ==========================================

// Feature protection for fee structure endpoints.
router.use(
  ["/fee-heads", "/fee-structures"],
  requireFeature("FEES")
);
router.use("/", feeStructureRoutes);
// Approve / reject the accountant's fee amount change requests
router.use("/fee-edit-requests", requireFeature("FEES"));
router.use("/", feeEditDecisionRoutes);
// Feature protection for fee assignment endpoints.
router.use(
  ["/fee-assignments", "/fee-discounts"],
  requireFeature("FEES")
);
router.use(
  "/",
  feeAssignmentRoutes,
  discountApprovalRoutes
);
router.use("/fee-bills", requireFeature("FEES"), studentFeeBillRoutes);
router.use("/fee-payments", requireFeature("FEES"), feeCollectionRoutes);
router.use("/payment-history", requireFeature("FEES"), receiptRoutes);
router.use("/pending-dues", requireFeature("FEES"), pendingDuesRoutes);
router.use("/finance-reports", requireFeature("FINANCE_REPORTS"), financeReportRoutes);

// ==========================================
// EXPENSE MANAGEMENT
// ==========================================

router.use("/expenses", requireFeature("EXPENSE"), expenseRoutes);
router.use("/expenses", requireFeature("EXPENSE"), expenseApprovalRoutes);

// ==========================================
// PAYROLL AND SALARY MANAGEMENT
// ==========================================

router.use("/salary-structures", requireFeature("PAYROLL"), salaryStructureRoutes);
router.use("/salary-structures", requireFeature("PAYROLL"), salaryStructureManagementRoutes);
router.use("/payroll", requireFeature("PAYROLL"), payrollRoutes);
router.use("/payroll", requireFeature("PAYROLL"), payrollApprovalRoutes);
router.use("/salary-payments", requireFeature("PAYROLL"), salaryPaymentRoutes);
router.use("/payslips", requireFeature("PAYROLL"), payslipRoutes);
router.use("/my-payslips", requireFeature("PAYROLL"), personalPayslipRoutes);

// ==========================================
// FINANCE DASHBOARD
// ==========================================

router.use("/finance-dashboard", accountantDashboardRoutes);

// ==========================================
// COMMUNICATION MANAGEMENT
// ==========================================

// Step 85: Announcements
router.use("/announcements", requireFeature("ANNOUNCEMENT"), announcementRoutes);
router.use("/announcement-feed", requireFeature("ANNOUNCEMENT"), adminAnnouncementFeedRoutes);

// Step 86: Notices and Circulars
router.use("/notices", requireFeature("NOTICE"), noticeRoutes);
router.use("/notice-feed", requireFeature("NOTICE"), adminNoticeFeedRoutes);

// Step 87: Messaging
router.use("/messages", requireFeature("MESSAGING"), messageRoutes);

// Step 88: Notifications
router.use("/notifications", requireFeature("NOTIFICATION"), notificationRoutes);
router.use("/certificates", requireFeature("CERTIFICATE"), certificateRoutes);
router.use("/awards", requireFeature("AWARD"), awardRoutes);
// Step 91: Academic Reports
router.use("/academic-reports", requireAllFeatures("EXAMINATION", "ACADEMIC_REPORTS"), academicReportRoutes);

// Step 92: Attendance Reports
router.use("/attendance-reports", requireFeature("ATTENDANCE_REPORTS"), attendanceReportRoutes);

// Step 93: Audit Log Management
router.use("/audit-logs", auditLogRoutes);

// Step 94: System Settings
router.use("/system-settings", systemSettingRoutes);
// Admin Dashboard
router.use("/dashboard", adminDashboardRoutes);
export default router;
