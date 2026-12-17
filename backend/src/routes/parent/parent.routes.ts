import { requireFeature } from "../../superAdminPortal/super-admin/middleware/feature-access.middleware";
import { parentReceiptRoutes } from "../accountant/receipt.routes";
import { parentFeeBillRoutes } from "../accountant/student-fee-bill.routes";
import { parentResultRoutes } from "../common/result.routes";
import { parentExamRoutes } from "../common/exam.routes";
import { parentHomeworkRoutes } from "../common/homework.routes";
import { parentTimetableRoutes } from "../common/timetable.routes";
import { parentAttendanceRoutes } from "../common/attendance.routes";
import { Router } from "express";

import {
  getMyParentProfileController,
  getMyParentCalendarController,
  getMyChildrenController,
  getMyChildByIdController,
} from "../../controllers/parent/parent.controller";

import {
  parentAnnouncementRoutes,
} from "../common/announcement.routes";

import {
  parentNoticeRoutes,
} from "../admin/notice.routes";

import messageRoutes from "../common/message.routes";
import notificationRoutes from "../common/notification.routes";
import { parentCertificateRoutes } from "../admin/certificate.routes";
import { parentAwardRoutes } from "../admin/award.routes";
import parentDashboardRoutes from "./parent-dashboard.routes";
import * as parentRead from "../../controllers/parent/parent-read.controller";

const router = Router();

router.get(
  "/profile",
  getMyParentProfileController
);

router.get(
  "/calendar",
  getMyParentCalendarController
);

router.get(
  "/children",
  getMyChildrenController
);

router.get(
  "/children/:studentId",
  getMyChildByIdController
);

// Single-statement Parent read endpoints (Parent V1.1). Registered before the
// module routers below, with the same feature checks; same paths, request
// validation and responses. The module routers stay as the fallback for
// every other path.
router.get("/attendance/children/:studentId", requireFeature("ATTENDANCE"), parentRead.getChildAttendanceController);
router.get("/timetable/children/:studentId", requireFeature("TIMETABLE"), parentRead.getChildTimetableController);
router.get("/homework/children/:studentId", requireFeature("HOMEWORK"), parentRead.getChildHomeworkController);
router.get("/exams/children/:studentId", requireFeature("EXAMINATION"), parentRead.getChildExamScheduleController);
router.get("/results/children/:studentId", requireFeature("EXAMINATION"), parentRead.getChildResultsController);
router.get("/results/children/:studentId/exams/:examId", requireFeature("EXAMINATION"), parentRead.getChildReportCardController);
router.get("/fee-bills/children/:studentId", requireFeature("FEES"), parentRead.getChildInvoicesController);
router.get("/fee-bills/children/:studentId/:id/challan", requireFeature("FEES"), parentRead.getChildFeeChallanController);
router.get("/fee-bills/children/:studentId/:id", requireFeature("FEES"), parentRead.getChildInvoiceByIdController);
router.get("/payment-history/children/:studentId", requireFeature("FEES"), parentRead.getChildPaymentHistoryController);
router.get("/payment-history/children/:studentId/:id/receipt", requireFeature("FEES"), parentRead.getChildReceiptController);

router.use("/attendance", requireFeature("ATTENDANCE"), parentAttendanceRoutes);

router.use("/timetable", requireFeature("TIMETABLE"), parentTimetableRoutes);

router.use("/homework", requireFeature("HOMEWORK"), parentHomeworkRoutes);

router.use("/exams", requireFeature("EXAMINATION"), parentExamRoutes);

router.use("/results", requireFeature("EXAMINATION"), parentResultRoutes);

router.use("/fee-bills", requireFeature("FEES"), parentFeeBillRoutes);

router.use("/payment-history", requireFeature("FEES"), parentReceiptRoutes);

router.use("/announcements", requireFeature("ANNOUNCEMENT"), parentAnnouncementRoutes);

router.use("/notices", requireFeature("NOTICE"), parentNoticeRoutes);

router.use("/messages", requireFeature("MESSAGING"), messageRoutes);
router.use("/notifications", requireFeature("NOTIFICATION"), notificationRoutes);
router.use("/certificates", requireFeature("CERTIFICATE"), parentCertificateRoutes);

router.use("/awards", requireFeature("AWARD"), parentAwardRoutes);
router.use("/dashboard", parentDashboardRoutes);
export default router;