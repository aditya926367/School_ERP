
import { Router } from "express";

import {
  getSystemSettingsController,
  getSystemSettingSectionController,
  updateSystemSettingsController,
  getSettingsHistoryController,
} from "../../controllers/admin/system-setting.controller";

const router = Router();

router.get("/", getSystemSettingsController);

router.patch("/", updateSystemSettingsController);

router.get("/history", getSettingsHistoryController);

router.get(
  "/:section",
  getSystemSettingSectionController
);

export default router;
