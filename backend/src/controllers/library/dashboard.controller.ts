import type {
  Request,
  Response,
} from "express";

import {
  sendSuccess,
  handleAcademicError,
} from "../../utils/academic-response";

import {
  getLibraryActor,
} from "./category.controller";

import {
  libraryDashboardQuerySchema,
} from "../../validations/library/library-dashboard.validation";

import {
  getLibraryDashboard,
} from "../../services/library-dashboard.service";

// ==========================================
// GET LIBRARY DASHBOARD
// ==========================================

export async function getLibraryDashboardController(
  req: Request,
  res: Response
) {

  try {

    const actor =
      getLibraryActor(req);

    const filters =
      libraryDashboardQuerySchema.parse(
        req.query
      );

    const data =
      await getLibraryDashboard(
        actor,
        filters
      );

    return sendSuccess(

      res,

      200,

      "Library dashboard retrieved successfully",

      data
    );

  } catch (error) {

    return handleAcademicError(
      res,
      error
    );
  }
}