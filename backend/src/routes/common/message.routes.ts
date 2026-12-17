
import { Router } from "express";

import {
  sendMessageController,
  getMessagesController,
  getMessageByIdController,
  getUnreadMessageCountController,
  markMessageAsReadController,
  markAllMessagesAsReadController,
  getConversationController,
  getMessageContactsController,
} from "../../controllers/common/message.controller";

const router = Router();

router.get("/", getMessagesController);
router.post("/", sendMessageController);

router.get("/contacts", getMessageContactsController);
router.get("/unread-count", getUnreadMessageCountController);

router.get("/conversation/:userId", getConversationController);

router.patch("/read-all", markAllMessagesAsReadController);

router.get("/:id", getMessageByIdController);
router.patch("/:id/read", markMessageAsReadController);

export default router;
