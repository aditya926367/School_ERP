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
import salaryStructureRoutes
  from "./salary-structure.routes";
import payrollRoutes from "./payroll.routes";

import payslipRoutes, {
  personalPayslipRoutes,
} from "./payslip.routes";

import {
  getAccountantDashboardController,
} from "../controllers/accountant/dashboard.controller";
import accountantDashboardRoutes
  from "./accountant-dashboard.routes";

  import {
  accountantAnnouncementRoutes,
} from "./announcement.routes";

import {
  accountantNoticeRoutes,
} from "./notice.routes";

import messageRoutes from "./message.routes";
import notificationRoutes from "./notification.routes";

const router = Router();

// accountant  routes will be added here later
    router.use("/payroll", payrollRoutes);
router.use("/", feeStructureRoutes);

router.use("/", feeAssignmentRoutes);

router.use("/fee-bills", studentFeeBillRoutes);

router.use("/payment-history", receiptRoutes);
router.use("/fee-payments", feeCollectionRoutes);

router.use("/pending-dues", pendingDuesRoutes);

router.use("/finance-reports", financeReportRoutes);

router.use("/expenses", expenseRoutes);
router.use(
  "/salary-structures",
  salaryStructureRoutes
);

router.use("/salary-payments", salaryPaymentRoutes);

router.use("/payslips", payslipRoutes);

router.use("/my-payslips", personalPayslipRoutes);
router.get(
  "/",
  getAccountantDashboardController
);

router.use(
  "/dashboard",
  accountantDashboardRoutes
);

router.use(
  "/announcements",
  accountantAnnouncementRoutes
);
router.use(
  "/notices",
  accountantNoticeRoutes
);
router.use("/messages", messageRoutes);
router.use("/notifications", notificationRoutes);

export default router;