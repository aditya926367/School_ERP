import { requireFeature } from "../superAdminPortal/super-admin/middleware/feature-access.middleware";
import { parentReceiptRoutes } from "./receipt.routes";
import { parentFeeBillRoutes } from "./student-fee-bill.routes";
import { parentResultRoutes } from "./result.routes";
import { parentExamRoutes } from "./exam.routes";
import { parentHomeworkRoutes } from "./homework.routes";
import { parentTimetableRoutes } from "./timetable.routes";
import { parentAttendanceRoutes } from "./attendance.routes";
import { Router } from "express";

import {
  getMyParentProfileController,
  getMyChildrenController,
  getMyChildByIdController,
} from "../controllers/parent/parent.controller";

import {
  parentAnnouncementRoutes,
} from "./announcement.routes";

import {
  parentNoticeRoutes,
} from "./notice.routes";

import messageRoutes from "./message.routes";
import notificationRoutes from "./notification.routes";
import { parentCertificateRoutes } from "./certificate.routes";
import { parentAwardRoutes } from "./award.routes";
import parentDashboardRoutes from "./parent-dashboard.routes";

const router = Router();

router.get(
  "/profile",
  getMyParentProfileController
);

router.get(
  "/children",
  getMyChildrenController
);

router.get(
  "/children/:studentId",
  getMyChildByIdController
);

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