import { requireFeature } from "../../superAdminPortal/super-admin/middleware/feature-access.middleware";
import salaryPaymentRoutes from "./salary-payment.routes";
import financeReportRoutes from "./finance-report.routes";
import pendingDuesRoutes from "./pending-dues.routes";
import receiptRoutes from "./receipt.routes";
import studentFeeBillRoutes from "./student-fee-bill.routes";
import feeAssignmentRoutes from "./fee-assignment.routes";
import feeStructureRoutes from "./fee-structure.routes";
import feeCollectionRoutes from "./fee-collection.routes";
import { Router } from "express";
import expenseRoutes from "./expense.routes";
import transportRoutes from "./transport.routes";
import salaryStructureRoutes
  from "./salary-structure.routes";
import payrollRoutes from "./payroll.routes";

import payslipRoutes, {
  personalPayslipRoutes,
} from "./payslip.routes";

import {
  getAccountantDashboardController,
} from "../../controllers/accountant/dashboard.controller";
import accountantDashboardRoutes
  from "./accountant-dashboard.routes";

  import {
  accountantAnnouncementRoutes,
} from "../common/announcement.routes";

import {
  accountantNoticeRoutes,
} from "../admin/notice.routes";

import messageRoutes from "../common/message.routes";
import notificationRoutes from "../common/notification.routes";

import { getFeeOptionsController } from "../../controllers/accountant/fee-options.controller";
import { feeEditRequestRoutes } from "./fee-edit-request.routes";
import {
  getFeeStudentsController,
  getPayrollStaffController,
  getFeeLogsController,
  getFeeProjectionController,
  getReconciliationDaysController,
  saveBankAmountController,
  clearBankAmountController,
} from "../../controllers/accountant/fee-insights.controller";
const router = Router();

// Academic years + active classes/sections for the fee page dropdowns
router.get("/fee-options", requireFeature("FEES"), getFeeOptionsController);

// Students (fee pages), staff with current salary (payroll pages)
router.get("/fee-students", requireFeature("FEES"), getFeeStudentsController);
router.get("/payroll-staff", requireFeature("PAYROLL"), getPayrollStaffController);

// Fee Logs, Monthly Projection, bank Reconciliation
router.get("/fee-logs", requireFeature("FEES"), getFeeLogsController);
router.get("/fee-projection", requireFeature("FEES"), getFeeProjectionController);
router.get("/fee-reconciliations", requireFeature("FEES"), getReconciliationDaysController);
router.put("/fee-reconciliations/:date", requireFeature("FEES"), saveBankAmountController);
router.delete("/fee-reconciliations/:date", requireFeature("FEES"), clearBankAmountController);

// Fee amount changes: accountant asks, admin approves, then the amounts can be changed once
router.use(["/fee-edit-requests", "/fee-structures/:id/edit-requests", "/fee-structures/:id/amounts"], requireFeature("FEES"));
router.use("/", feeEditRequestRoutes);

// accountant  routes will be added here later
    router.use("/payroll", requireFeature("PAYROLL"), payrollRoutes);
router.use(["/fee-heads", "/fee-structures"], requireFeature("FEES"));
router.use("/", feeStructureRoutes);

router.use(["/fee-assignments", "/fee-discounts"], requireFeature("FEES"));
router.use("/", feeAssignmentRoutes);

router.use("/fee-bills", requireFeature("FEES"), studentFeeBillRoutes);

router.use("/payment-history", requireFeature("FEES"), receiptRoutes);
router.use("/fee-payments", requireFeature("FEES"), feeCollectionRoutes);

router.use("/pending-dues", requireFeature("FEES"), pendingDuesRoutes);

router.use("/finance-reports", requireFeature("FINANCE_REPORTS"), financeReportRoutes);

router.use("/expenses", requireFeature("EXPENSE"), expenseRoutes);
// Buses, daily km + fuel, bus expenses, routes, students on buses
router.use("/transport", requireFeature("TRANSPORT"), transportRoutes);
router.use("/salary-structures", requireFeature("PAYROLL"), salaryStructureRoutes);

router.use("/salary-payments", requireFeature("PAYROLL"), salaryPaymentRoutes);

router.use("/payslips", requireFeature("PAYROLL"), payslipRoutes);

router.use("/my-payslips", requireFeature("PAYROLL"), personalPayslipRoutes);
router.get(
  "/",
  getAccountantDashboardController
);

router.use(
  "/dashboard",
  accountantDashboardRoutes
);

router.use("/announcements", requireFeature("ANNOUNCEMENT"), accountantAnnouncementRoutes);
router.use("/notices", requireFeature("NOTICE"), accountantNoticeRoutes);
router.use("/messages", requireFeature("MESSAGING"), messageRoutes);
router.use("/notifications", requireFeature("NOTIFICATION"), notificationRoutes);

export default router;