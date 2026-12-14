import type { Request, Response } from "express";

import { getSchoolId } from "../../utils/tenant";
import { sendSuccess, handleAcademicError } from "../../utils/academic-response";
import { getFeeOptions } from "../../services/fee-options.service";

// GET /api/accountant/fee-options
// Academic years and active classes (with sections) for the fee page dropdowns
export async function getFeeOptionsController(req: Request, res: Response) {
  try {
    const data = await getFeeOptions(getSchoolId(req));
    return sendSuccess(res, 200, "Fee options retrieved", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}
