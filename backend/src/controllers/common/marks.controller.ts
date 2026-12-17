import type { Request, Response } from "express";

import {
  sendSuccess,
  handleAcademicError,
} from "../../utils/academic-response";

import {
  marksIdSchema,
  bulkMarksSchema,
} from "../../validations/common/marks.validation";

import { getExamActor } from "./exam.controller";

import * as service from "../../services/marks.service";

export async function getMarksController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.getMarks(
      getExamActor(req),
      marksIdSchema.parse(req.params.examSubjectId)
    );

    return sendSuccess(res, 200, "Marks retrieved", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

export async function saveMarksController(
  req: Request,
  res: Response
) {
  try {
    const data = await service.saveMarks(
      getExamActor(req),
      marksIdSchema.parse(req.params.examSubjectId),
      bulkMarksSchema.parse(req.body)
    );

    return sendSuccess(res, 200, "Marks saved successfully", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}