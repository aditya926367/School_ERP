
import type { Request, Response } from "express";

import {
  sendSuccess,
  handleAcademicError,
} from "../../utils/academic-response";

import {
  getCommunicationActor,
} from "../common/notification.controller";

import {
  systemSettingSectionSchema,
  updateSystemSettingsSchema,
  settingsHistoryQuerySchema,
} from "../../validations/admin/system-setting.validation";

import * as service from "../../services/system-setting.service";

export async function getSystemSettingsController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.getSystemSettings(
      getCommunicationActor(req)
    );

    return sendSuccess(
      res,
      200,
      "System settings retrieved",
      data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

export async function getSystemSettingSectionController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.getSystemSettingSection(
      getCommunicationActor(req),
      systemSettingSectionSchema.parse(
        req.params.section
      )
    );

    return sendSuccess(
      res,
      200,
      "Settings section retrieved",
      data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

export async function updateSystemSettingsController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.updateSystemSettings(
      getCommunicationActor(req),
      updateSystemSettingsSchema.parse(req.body)
    );

    return sendSuccess(
      res,
      200,
      data.changed
        ? "System settings updated"
        : "No settings changes required",
      data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

export async function getSettingsHistoryController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.getSettingsHistory(
      getCommunicationActor(req),
      settingsHistoryQuerySchema.parse(req.query)
    );

    return sendSuccess(
      res,
      200,
      "Settings history retrieved",
      data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}
