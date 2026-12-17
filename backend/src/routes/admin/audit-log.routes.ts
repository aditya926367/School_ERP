
import { Router } from "express";

import {
  getAuditLogsController,
  getAuditLogByIdController,
  getAuditSummaryController,
  getAuditFiltersController,
} from "../../controllers/admin/audit-log.controller";

const router = Router();

router.get("/", getAuditLogsController);
router.get("/summary", getAuditSummaryController);
router.get("/filters", getAuditFiltersController);
router.get("/:id", getAuditLogByIdController);

export default router;
