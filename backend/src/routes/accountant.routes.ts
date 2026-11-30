import studentFeeBillRoutes from "./student-fee-bill.routes";
import feeAssignmentRoutes from "./fee-assignment.routes";
import feeStructureRoutes from "./fee-structure.routes";
import { Router } from "express";

const router = Router();

// accountant  routes will be added here later

router.use("/", feeStructureRoutes);

router.use("/", feeAssignmentRoutes);

router.use("/fee-bills", studentFeeBillRoutes);

export default router;