
import type { Request, Response } from "express";

import { StudentError } from "../../services/student.service";
import { sendSuccess, handleAcademicError } from "../../utils/academic-response";

import {
  notificationIdSchema,
  notificationQuerySchema,
} from "../../validations/common/notification.validation";

import type {
  CommunicationActor,
} from "../../services/notification.service";

import * as service from "../../services/notification.service";

export function getCommunicationActor(
  req: Request
): CommunicationActor {
  if (!req.user) {
    throw new StudentError(401, "Authentication required");
  }

  return {
    schoolId: req.user.schoolId,
    userId: req.user.userId,
    roles: req.user.roles,
  };
}

export async function getNotificationsController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.getNotifications(
      getCommunicationActor(req),
      notificationQuerySchema.parse(req.query)
    );

    return sendSuccess(res, 200, "Notifications retrieved", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

export async function getNotificationByIdController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.getNotificationById(
      getCommunicationActor(req),
      notificationIdSchema.parse(req.params.id)
    );

    return sendSuccess(res, 200, "Notification retrieved", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

export async function getUnreadNotificationCountController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.getUnreadNotificationCount(
      getCommunicationActor(req)
    );

    return sendSuccess(res, 200, "Unread count retrieved", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

export async function markNotificationAsReadController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.markNotificationAsRead(
      getCommunicationActor(req),
      notificationIdSchema.parse(req.params.id)
    );

    return sendSuccess(res, 200, "Notification marked as read", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

export async function deleteNotificationController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.deleteNotification(
      getCommunicationActor(req),
      notificationIdSchema.parse(req.params.id)
    );

    return sendSuccess(res, 200, "Notification deleted", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

export async function markAllNotificationsAsReadController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.markAllNotificationsAsRead(
      getCommunicationActor(req)
    );

    return sendSuccess(res, 200, "All notifications marked as read", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}
