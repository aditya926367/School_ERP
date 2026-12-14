import type { Request, Response } from "express";

import {
  sendSuccess,
  handleAcademicError,
} from "../../utils/academic-response";

import { getCampusScope } from "../../services/campus-scope.service";

// GET /api/school/header/campuses (any signed-in school user)
export async function getCampusScopeController(
  req: Request,
  res: Response
) {
  try {
    const user = req.user!;

    const data = await getCampusScope({
      schoolId: user.schoolId,
      userId: user.userId,
      roles: user.roles,
    });

    return sendSuccess(res, 200, "Campuses retrieved", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}
