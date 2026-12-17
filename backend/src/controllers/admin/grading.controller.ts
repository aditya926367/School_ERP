import type { Request, Response } from "express";

import { getSchoolId } from "../../utils/tenant";

import {
  sendSuccess,
  handleAcademicError,
} from "../../utils/academic-response";

import {
  gradingIdSchema,
  createGradingSchema,
  updateGradingSchema,
  gradingStatusSchema,
} from "../../validations/admin/grading.validation";

import * as service from "../../services/grading.service";

export async function getGradingScalesController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.getGradingScales(
      getSchoolId(req)
    );

    return sendSuccess(res, 200, "Grading scales retrieved", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

export async function getGradingByIdController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.getGradingById(
      getSchoolId(req),
      gradingIdSchema.parse(req.params.id)
    );

    return sendSuccess(res, 200, "Grading scale retrieved", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

export async function createGradingController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.createGrading(
      getSchoolId(req),
      createGradingSchema.parse(req.body)
    );

    return sendSuccess(res, 201, "Grading scale created", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

export async function updateGradingController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.updateGrading(
      getSchoolId(req),
      gradingIdSchema.parse(req.params.id),
      updateGradingSchema.parse(req.body)
    );

    return sendSuccess(res, 200, "Grading scale updated", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

export async function updateGradingStatusController(
  req: Request,
  res: Response
) {
  try {
    const input = gradingStatusSchema.parse(req.body);

    const data = await service.updateGradingStatus(
      getSchoolId(req),
      gradingIdSchema.parse(req.params.id),
      input.status
    );

    return sendSuccess(res, 200, "Grading status updated", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}