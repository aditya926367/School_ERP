import salaryPaymentRoutes from "./salary-payment.routes";
import financeReportRoutes from "./finance-report.routes";
import pendingDuesRoutes from "./pending-dues.routes";
import receiptRoutes from "./receipt.routes";
import studentFeeBillRoutes from "./student-fee-bill.routes";
import feeAssignmentRoutes, { discountApprovalRoutes } from "./fee-assignment.routes";
import feeStructureRoutes from "./fee-structure.routes";
import resultRoutes from "./result.routes";
import marksRoutes from "./marks.routes";
import examRoutes from "./exam.routes";
import gradingRoutes from "./grading.routes";
import homeworkRoutes from "./homework.routes";
import timetableRoutes from "./timetable.routes";
import staffAttendanceRoutes from "./staff-attendance.routes";
import attendanceRoutes from "./attendance.routes";
import parentManagementRoutes from "./parent-management.routes";
import teacherManagementRoutes from "./teacher-management.routes";
import { Router } from "express";

import {
  getSchoolProfileController,
  updateSchoolProfileController,
} from "../controllers/admin/admin.controller";
import expenseRoutes, {
  expenseApprovalRoutes,
} from "./expense.routes";

import salaryStructureRoutes, {
  salaryStructureManagementRoutes,
} from "./salary-structure.routes";

import payrollRoutes, {
  payrollApprovalRoutes,
} from "./payroll.routes";

import payslipRoutes, {
  personalPayslipRoutes,
} from "./payslip.routes";

import academicYearRoutes from "./academic-year.routes";
import classSectionRoutes from "./class-section.routes";
import subjectRoutes from "./subject.routes";
import holidayRoutes from "./holiday.routes";
import userRoutes from "./user.routes";
import studentManagementRoutes from "./student-management.routes";
import admissionRoutes from "./admission.routes";
import feeCollectionRoutes from "./fee-collection.routes";

import accountantDashboardRoutes
  from "./accountant-dashboard.routes";

const router = Router();

// School Profile
router.get(
  "/school-profile",
  getSchoolProfileController
);

router.patch(
  "/school-profile",
  updateSchoolProfileController
);

// Academic Years
router.use("/academic-years", academicYearRoutes);

// Classes and Sections
router.use("/", classSectionRoutes);

// Subjects
router.use("/", subjectRoutes);

// Holiday Calendar
router.use("/holidays", holidayRoutes);

// User Management
router.use("/", userRoutes);

// Student Management
router.use("/students", studentManagementRoutes);

// Admission Management
router.use("/admissions", admissionRoutes);

router.use("/", teacherManagementRoutes);

router.use("/parents", parentManagementRoutes);

router.use("/attendance", attendanceRoutes);

router.use("/staff-attendance", staffAttendanceRoutes);

router.use("/timetable", timetableRoutes);

router.use("/homework", homeworkRoutes);

router.use("/grading", gradingRoutes);

router.use("/exams", examRoutes);

router.use("/marks", marksRoutes);

router.use("/results", resultRoutes);

router.use("/", feeStructureRoutes);

router.use("/", feeAssignmentRoutes, discountApprovalRoutes);

router.use("/fee-bills", studentFeeBillRoutes);

router.use("/payment-history", receiptRoutes);
router.use("/fee-payments", feeCollectionRoutes);

router.use("/pending-dues", pendingDuesRoutes);

router.use("/finance-reports", financeReportRoutes);

router.use("/expenses", expenseRoutes);

router.use("/expenses", expenseApprovalRoutes);

router.use(
  "/salary-structures",
  salaryStructureRoutes
);

router.use(
  "/salary-structures",
  salaryStructureManagementRoutes
);

router.use("/payroll", payrollRoutes);

router.use("/payroll", payrollApprovalRoutes);

router.use("/salary-payments", salaryPaymentRoutes);

router.use("/payslips", payslipRoutes);

router.use("/my-payslips", personalPayslipRoutes);
router.use(
  "/finance-dashboard",
  accountantDashboardRoutes
);
export default router;