
import { Router } from "express";

import {
  getNotificationsController,
  getNotificationByIdController,
  getUnreadNotificationCountController,
  markNotificationAsReadController,
  markAllNotificationsAsReadController,
  deleteNotificationController,
} from "../../controllers/common/notification.controller";

const router = Router();

router.get("/", getNotificationsController);
router.get("/unread-count", getUnreadNotificationCountController);

router.patch("/read-all", markAllNotificationsAsReadController);

router.get("/:id", getNotificationByIdController);
router.patch("/:id/read", markNotificationAsReadController);
router.delete("/:id", deleteNotificationController);

export default router;
