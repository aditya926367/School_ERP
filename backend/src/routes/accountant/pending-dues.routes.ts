import { Router } from "express";

import {
  getPendingDuesController,
  getClassWiseDuesController,
  getStudentWiseDuesController,
  getDefaultersController,
  createReminderController,
  createBulkRemindersController,
  getReminderHistoryController,
  cancelReminderController,
} from "../../controllers/accountant/pending-dues.controller";

const router = Router();

// ==========================================
// PENDING DUES
// ==========================================

router.get(
  "/",
  getPendingDuesController
);

router.get(
  "/class-wise",
  getClassWiseDuesController
);

router.get(
  "/student-wise",
  getStudentWiseDuesController
);

router.get(
  "/defaulters",
  getDefaultersController
);

// ==========================================
// FEE REMINDERS
// ==========================================

router.get(
  "/reminders",
  getReminderHistoryController
);

router.post(
  "/reminders",
  createReminderController
);

router.post(
  "/reminders/bulk",
  createBulkRemindersController
);

router.patch(
  "/reminders/:id/cancel",
  cancelReminderController
);

export default router;