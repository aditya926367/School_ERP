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

router.use("/attendance", parentAttendanceRoutes);

router.use("/timetable", parentTimetableRoutes);

router.use("/homework", parentHomeworkRoutes);

router.use("/exams", parentExamRoutes);

router.use("/results", parentResultRoutes);

router.use("/fee-bills", parentFeeBillRoutes);

router.use("/payment-history", parentReceiptRoutes);

router.use(
  "/announcements",
  parentAnnouncementRoutes
);

router.use(
  "/notices",
  parentNoticeRoutes
);

router.use("/messages", messageRoutes);
router.use("/notifications", notificationRoutes);
router.use("/certificates", parentCertificateRoutes);

router.use("/awards", parentAwardRoutes);
router.use("/dashboard", parentDashboardRoutes);
export default router;