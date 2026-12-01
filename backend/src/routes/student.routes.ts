import { studentReceiptRoutes } from "./receipt.routes";
import { studentFeeBillRoutes } from "./student-fee-bill.routes";
import { studentResultRoutes } from "./result.routes";
import { personalExamRoutes } from "./exam.routes";
import { studentHomeworkRoutes } from "./homework.routes";

import express from "express";
import prisma from "../db";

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

export default router;
