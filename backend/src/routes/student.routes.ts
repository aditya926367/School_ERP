import { studentReceiptRoutes } from "./receipt.routes";
import { studentFeeBillRoutes } from "./student-fee-bill.routes";
import { studentResultRoutes } from "./result.routes";
import { personalExamRoutes } from "./exam.routes";
import { studentHomeworkRoutes } from "./homework.routes";

import express from "express";
import prisma from "../db";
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

const router = express.Router();

router.get("/students", async (_req, res) => {
  try {
    const students = await prisma.students.findMany();

    res.json(students);
  } catch (error) {
    console.error("STUDENT FETCH ERROR:", error);

    res.status(500).json({
      error: "Failed to fetch students",
    });
  }
});

router.use("/homework", studentHomeworkRoutes);

router.use("/exams", personalExamRoutes);

router.use("/results", studentResultRoutes);

router.use("/fee-bills", studentFeeBillRoutes);

router.use("/payment-history", studentReceiptRoutes);

router.use(
  "/announcements",
  studentAnnouncementRoutes
);

router.use(
  "/notices",
  studentNoticeRoutes
);
router.use("/messages", messageRoutes);
router.use("/notifications", notificationRoutes);
router.use("/certificates", studentCertificateRoutes);
router.use("/awards", studentAwardRoutes);
router.use("/dashboard", studentDashboardRoutes);
export default router;
