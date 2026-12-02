
import { Router } from "express";

import {
  getNotificationsController,
  getNotificationByIdController,
  getUnreadNotificationCountController,
  markNotificationAsReadController,
  markAllNotificationsAsReadController,
} from "../controllers/common/notification.controller";

const router = Router();

router.get("/", getNotificationsController);
router.get("/unread-count", getUnreadNotificationCountController);

router.patch("/read-all", markAllNotificationsAsReadController);

router.get("/:id", getNotificationByIdController);
router.patch("/:id/read", markNotificationAsReadController);

export default router;
