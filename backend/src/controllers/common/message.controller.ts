
import type { Request, Response } from "express";

import {
  sendSuccess,
  handleAcademicError,
} from "../../utils/academic-response";

import {
  getCommunicationActor,
} from "./notification.controller";

import {
  messageIdSchema,
  sendMessageSchema,
  messageQuerySchema,
  conversationQuerySchema,
  messageContactQuerySchema,
} from "../../validations/common/message.validation";

import * as service from "../../services/message.service";

export async function sendMessageController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.sendMessage(
      getCommunicationActor(req),
      sendMessageSchema.parse(req.body)
    );

    return sendSuccess(res, 201, "Message sent successfully", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

export async function getMessagesController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.getMessages(
      getCommunicationActor(req),
      messageQuerySchema.parse(req.query)
    );

    return sendSuccess(res, 200, "Messages retrieved", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

export async function getMessageByIdController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.getMessageById(
      getCommunicationActor(req),
      messageIdSchema.parse(req.params.id)
    );

    return sendSuccess(res, 200, "Message retrieved", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

export async function getUnreadMessageCountController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.getUnreadMessageCount(
      getCommunicationActor(req)
    );

    return sendSuccess(res, 200, "Unread count retrieved", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

export async function markMessageAsReadController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.markMessageAsRead(
      getCommunicationActor(req),
      messageIdSchema.parse(req.params.id)
    );

    return sendSuccess(res, 200, "Message marked as read", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

export async function markAllMessagesAsReadController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.markAllMessagesAsRead(
      getCommunicationActor(req)
    );

    return sendSuccess(res, 200, "All messages marked as read", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

export async function getConversationController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.getConversation(
      getCommunicationActor(req),
      messageIdSchema.parse(req.params.userId),
      conversationQuerySchema.parse(req.query)
    );

    return sendSuccess(res, 200, "Conversation retrieved", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

export async function getMessageContactsController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.getMessageContacts(
      getCommunicationActor(req),
      messageContactQuerySchema.parse(req.query)
    );

    return sendSuccess(res, 200, "Message contacts retrieved", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}
