import type { Request, Response } from "express";

import { sendSuccess, handleAcademicError } from "../../utils/academic-response";
import { getLibraryActor } from "./category.controller";
import { updateLibrarySettingsSchema } from "../../validations/library/library-settings.validation";
import { getLibrarySettings, updateLibrarySettings } from "../../services/library-settings.service";

// GET /library/settings
export async function getLibrarySettingsController(req: Request, res: Response) {
  try {
    const data = await getLibrarySettings(getLibraryActor(req));
    return sendSuccess(res, 200, "Library settings retrieved", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}

// PATCH /library/settings
export async function updateLibrarySettingsController(req: Request, res: Response) {
  try {
    const data = await updateLibrarySettings(
      getLibraryActor(req),
      updateLibrarySettingsSchema.parse(req.body)
    );
    return sendSuccess(res, 200, "Library settings saved", data);
  } catch (error) {
    return handleAcademicError(res, error);
  }
}
