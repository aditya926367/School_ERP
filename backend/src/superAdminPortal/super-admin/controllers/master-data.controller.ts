import type { Request, Response } from "express";
import {
  sendSuccess,
  handleAcademicError,
} from "../../../utils/academic-response";
import { StudentError } from
  "../../../services/student.service";
import { getSuperAdminActor } from
  "../middleware/auth.middleware";
import { masterCategoryCodeSchema } from
  "../validations/master-data.validation";
import * as service from
  "../services/master-data.service";
export async function getMasterCategoriesController(
  _req: Request,
  res: Response
) {
  try {
    const data = await service.getMasterCategories(
      getSuperAdminActor(res)
    );
    return sendSuccess(
      res,
      200,
      "Master data retrieved",
      data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}
export async function getMasterCategoryController(
  req: Request,
  res: Response
) {
  try {
    const result =
      masterCategoryCodeSchema.safeParse(
        req.params.code
      );
    if (!result.success) {
      throw new StudentError(
        400,
        "Invalid master category code"
      );
    }
    const data =
      await service.getMasterCategoryByCode(
        getSuperAdminActor(res),
        result.data
      );
    return sendSuccess(
      res,
      200,
      "Master category retrieved",
      data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}