import { personalExamRoutes } from "./exam.routes";
import marksRoutes from "./marks.routes";
import homeworkRoutes from "./homework.routes";
import { teacherTimetableRoutes } from "./timetable.routes";
import attendanceRoutes from "./attendance.routes";
import { Router } from "express";
import {
  personalPayslipRoutes,
} from "./payslip.routes";

import announcementRoutes, {
  teacherAnnouncementFeedRoutes,
} from "./announcement.routes";

import {
  teacherNoticeRoutes,
} from "./notice.routes";

import messageRoutes from "./message.routes";
import notificationRoutes from "./notification.routes";

import teacherDashboardRoutes from "./teacher-dashboard.routes";

const router = Router();

// Teacher Dashboard: GET /api/teacher/dashboard
router.use("/dashboard", teacherDashboardRoutes);

router.use("/attendance", attendanceRoutes);

router.use("/timetable", teacherTimetableRoutes);

router.use("/homework", homeworkRoutes);

router.use("/marks", marksRoutes);

router.use("/exams", personalExamRoutes);

router.use(
  "/my-payslips",
  personalPayslipRoutes
);

router.use(
  "/announcements",
  announcementRoutes
);

router.use(
  "/announcement-feed",
  teacherAnnouncementFeedRoutes
);

router.use(
  "/notices",
  teacherNoticeRoutes
);

router.use("/messages", messageRoutes);
router.use("/notifications", notificationRoutes);

export default router;