import { requireFeature } from "../superAdminPortal/super-admin/middleware/feature-access.middleware";
import { studentReceiptRoutes } from "./receipt.routes";
import { studentFeeBillRoutes } from "./student-fee-bill.routes";
import { studentResultRoutes } from "./result.routes";
import { personalExamRoutes } from "./exam.routes";
import { studentHomeworkRoutes } from "./homework.routes";
import { studentTimetableRoutes } from "./timetable.routes";

import express from "express";

import {
  studentAnnouncementRoutes,
} from "./announcement.routes";

import {
  studentNoticeRoutes,
} from "./notice.routes";

import messageRoutes from "./message.routes";
import notificationRoutes from "./notification.routes";
import { studentCertificateRoutes } from "./certificate.routes";
import { studentAwardRoutes } from "./award.routes";
import studentDashboardRoutes from "./student-dashboard.routes";

import { myAttendance, myClasses } from "../controllers/student/academics.controller";

import { myLibrary } from "../controllers/student/library.controller";

const router = express.Router();
router.get("/library", requireFeature("LIBRARY"), myLibrary);
router.get("/attendance", requireFeature("ATTENDANCE"), myAttendance);
router.get("/classes", myClasses);



router.use("/homework", requireFeature("HOMEWORK"), studentHomeworkRoutes);

router.use("/timetable", requireFeature("TIMETABLE"), studentTimetableRoutes);

router.use("/exams", requireFeature("EXAMINATION"), personalExamRoutes);

router.use("/results", requireFeature("EXAMINATION"), studentResultRoutes);

router.use("/fee-bills", requireFeature("FEES"), studentFeeBillRoutes);

router.use("/payment-history", requireFeature("FEES"), studentReceiptRoutes);

router.use("/announcements", requireFeature("ANNOUNCEMENT"), studentAnnouncementRoutes);

router.use("/notices", requireFeature("NOTICE"), studentNoticeRoutes);
router.use("/messages", requireFeature("MESSAGING"), messageRoutes);
router.use("/notifications", requireFeature("NOTIFICATION"), notificationRoutes);
router.use("/certificates", requireFeature("CERTIFICATE"), studentCertificateRoutes);
router.use("/awards", requireFeature("AWARD"), studentAwardRoutes);
router.use("/dashboard", studentDashboardRoutes);
export default router;
