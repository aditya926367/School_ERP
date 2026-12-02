
import { Router } from "express";

import {
  getSchoolProfileController,
  updateSchoolProfileController,
} from "../controllers/admin/admin.controller";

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
import parentManagementRoutes from "./parent-management.routes";

// Attendance and Academics
import attendanceRoutes from "./attendance.routes";
import staffAttendanceRoutes from "./staff-attendance.routes";
import timetableRoutes from "./timetable.routes";
import homeworkRoutes from "./homework.routes";
import gradingRoutes from "./grading.routes";
import examRoutes from "./exam.routes";
import marksRoutes from "./marks.routes";
import resultRoutes from "./result.routes";

// Fee Management
import feeStructureRoutes from "./fee-structure.routes";
import feeAssignmentRoutes, {
  discountApprovalRoutes,
} from "./fee-assignment.routes";
import studentFeeBillRoutes from "./student-fee-bill.routes";
import feeCollectionRoutes from "./fee-collection.routes";
import receiptRoutes from "./receipt.routes";
import pendingDuesRoutes from "./pending-dues.routes";
import financeReportRoutes from "./finance-report.routes";

// Expense Management
import expenseRoutes, {
  expenseApprovalRoutes,
} from "./expense.routes";

// Payroll and Salary Management
import salaryStructureRoutes, {
  salaryStructureManagementRoutes,
} from "./salary-structure.routes";

import payrollRoutes, {
  payrollApprovalRoutes,
} from "./payroll.routes";

import salaryPaymentRoutes from "./salary-payment.routes";

import payslipRoutes, {
  personalPayslipRoutes,
} from "./payslip.routes";

// Finance Dashboard
import accountantDashboardRoutes from "./accountant-dashboard.routes";

// Communication Management
import announcementRoutes, {
  adminAnnouncementFeedRoutes,
} from "./announcement.routes";

import noticeRoutes, {
  adminNoticeFeedRoutes,
} from "./notice.routes";

import messageRoutes from "./message.routes";
import notificationRoutes from "./notification.routes";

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

router.get("/school-profile", getSchoolProfileController);
router.patch("/school-profile", updateSchoolProfileController);

// ==========================================
// ACADEMIC MANAGEMENT
// ==========================================

router.use("/academic-years", academicYearRoutes);
router.use("/", classSectionRoutes);
router.use("/", subjectRoutes);
router.use("/holidays", holidayRoutes);

// ==========================================
// USER AND STUDENT MANAGEMENT
// ==========================================

router.use("/", userRoutes);
router.use("/students", studentManagementRoutes);
router.use("/admissions", admissionRoutes);
router.use("/", teacherManagementRoutes);
router.use("/parents", parentManagementRoutes);

// ==========================================
// ATTENDANCE MANAGEMENT
// ==========================================

router.use("/attendance", attendanceRoutes);
router.use("/staff-attendance", staffAttendanceRoutes);

// ==========================================
// ACADEMIC OPERATIONS
// ==========================================

router.use("/timetable", timetableRoutes);
router.use("/homework", homeworkRoutes);
router.use("/grading", gradingRoutes);
router.use("/exams", examRoutes);
router.use("/marks", marksRoutes);
router.use("/results", resultRoutes);

// ==========================================
// FEE MANAGEMENT
// ==========================================

router.use("/", feeStructureRoutes);
router.use("/", feeAssignmentRoutes, discountApprovalRoutes);
router.use("/fee-bills", studentFeeBillRoutes);
router.use("/fee-payments", feeCollectionRoutes);
router.use("/payment-history", receiptRoutes);
router.use("/pending-dues", pendingDuesRoutes);
router.use("/finance-reports", financeReportRoutes);

// ==========================================
// EXPENSE MANAGEMENT
// ==========================================

router.use("/expenses", expenseRoutes);
router.use("/expenses", expenseApprovalRoutes);

// ==========================================
// PAYROLL AND SALARY MANAGEMENT
// ==========================================

router.use("/salary-structures", salaryStructureRoutes);
router.use("/salary-structures", salaryStructureManagementRoutes);
router.use("/payroll", payrollRoutes);
router.use("/payroll", payrollApprovalRoutes);
router.use("/salary-payments", salaryPaymentRoutes);
router.use("/payslips", payslipRoutes);
router.use("/my-payslips", personalPayslipRoutes);

// ==========================================
// FINANCE DASHBOARD
// ==========================================

router.use("/finance-dashboard", accountantDashboardRoutes);

// ==========================================
// COMMUNICATION MANAGEMENT
// ==========================================

// Step 85: Announcements
router.use("/announcements", announcementRoutes);
router.use("/announcement-feed", adminAnnouncementFeedRoutes);

// Step 86: Notices and Circulars
router.use("/notices", noticeRoutes);
router.use("/notice-feed", adminNoticeFeedRoutes);

// Step 87: Messaging
router.use("/messages", messageRoutes);

// Step 88: Notifications
router.use("/notifications", notificationRoutes);
router.use("/certificates", certificateRoutes);
router.use("/awards", awardRoutes);
// Step 91: Academic Reports
router.use("/academic-reports", academicReportRoutes);

// Step 92: Attendance Reports
router.use("/attendance-reports", attendanceReportRoutes);

// Step 93: Audit Log Management
router.use("/audit-logs", auditLogRoutes);

// Step 94: System Settings
router.use("/system-settings", systemSettingRoutes);
// Admin Dashboard
router.use("/dashboard", adminDashboardRoutes);
router.use("/finance-dashboard", accountantDashboardRoutes);
export default router;
