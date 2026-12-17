
import type { Request, Response } from "express";

import {
  sendSuccess,
  handleAcademicError,
} from "../../utils/academic-response";

import {
  getCommunicationActor,
} from "../common/notification.controller";

import {
  awardIdSchema,
  createAwardSchema,
  updateAwardSchema,
  awardQuerySchema,
  personalAwardQuerySchema,
} from "../../validations/admin/award.validation";

import * as service from "../../services/award.service";

export async function createAwardController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.createAward(
      getCommunicationActor(req),
      createAwardSchema.parse(req.body)
    );

    return sendSuccess(res, 201, "Award draft created", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

export async function getAwardsController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.getAwards(
      getCommunicationActor(req),
      awardQuerySchema.parse(req.query)
    );

    return sendSuccess(res, 200, "Awards retrieved", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

export async function getAwardByIdController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.getAwardById(
      getCommunicationActor(req),
      awardIdSchema.parse(req.params.id)
    );

    return sendSuccess(res, 200, "Award retrieved", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

export async function updateAwardController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.updateAward(
      getCommunicationActor(req),
      awardIdSchema.parse(req.params.id),
      updateAwardSchema.parse(req.body)
    );

    return sendSuccess(res, 200, "Award updated", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

export async function publishAwardController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.publishAward(
      getCommunicationActor(req),
      awardIdSchema.parse(req.params.id)
    );

    return sendSuccess(res, 200, "Award published", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

export async function archiveAwardController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.archiveAward(
      getCommunicationActor(req),
      awardIdSchema.parse(req.params.id)
    );

    return sendSuccess(res, 200, "Award archived", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

export function getMyAwardsController(
  portal: "student" | "parent"
) {
  return async (req: Request, res: Response) => {
    try {
      const data = await service.getMyAwards(
        getCommunicationActor(req),
        portal,
        personalAwardQuerySchema.parse(req.query)
      );

      return sendSuccess(res, 200, "Achievements retrieved", data);
    } catch (error) {
      return handleAcademicError(res, error);
    }
  };
}

export function getMyAwardByIdController(
  portal: "student" | "parent"
) {
  return async (req: Request, res: Response) => {
    try {
      const data = await service.getMyAwardById(
        getCommunicationActor(req),
        portal,
        awardIdSchema.parse(req.params.id)
      );

      return sendSuccess(res, 200, "Achievement retrieved", data);
    } catch (error) {
      return handleAcademicError(res, error);
    }
  };
}
