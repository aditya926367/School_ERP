import { Router } from "express";

import {
  getHolidaysController,
  getHolidayByIdController,
  createHolidayController,
  updateHolidayController,
  deleteHolidayController,
  getHolidayOptionsController,
} from "../../controllers/holiday.controller";

const router = Router();

router.get("/", getHolidaysController);

// must stay above "/:id"
router.get("/options", getHolidayOptionsController);

router.get("/:id", getHolidayByIdController);

router.post("/", createHolidayController);

router.patch("/:id", updateHolidayController);

router.delete("/:id", deleteHolidayController);

export default router;