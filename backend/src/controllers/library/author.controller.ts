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
  catalogIdSchema,
  catalogQuerySchema,
  createAuthorSchema,
  updateAuthorSchema,
} from "../../validations/library/library-catalog.validation";

import * as service
  from "../../services/library-catalog.service";

// ==========================================
// CREATE AUTHOR
// ==========================================

export async function createAuthorController(
  req: Request,
  res: Response
) {

  try {

    const data = await service.createAuthor(

      getLibraryActor(req),

      createAuthorSchema.parse(req.body)
    );

    return sendSuccess(
      res,
      201,
      "Author created successfully",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// GET AUTHORS
// ==========================================

export async function getAuthorsController(
  req: Request,
  res: Response
) {

  try {

    const data = await service.getAuthors(

      getLibraryActor(req),

      catalogQuerySchema.parse(req.query)
    );

    return sendSuccess(
      res,
      200,
      "Authors retrieved",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// GET AUTHOR DETAILS
// ==========================================

export async function getAuthorByIdController(
  req: Request,
  res: Response
) {

  try {

    const data = await service.getAuthorById(

      getLibraryActor(req),

      catalogIdSchema.parse(req.params.id)
    );

    return sendSuccess(
      res,
      200,
      "Author retrieved",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// UPDATE AUTHOR
// ==========================================

export async function updateAuthorController(
  req: Request,
  res: Response
) {

  try {

    const data = await service.updateAuthor(

      getLibraryActor(req),

      catalogIdSchema.parse(req.params.id),

      updateAuthorSchema.parse(req.body)
    );

    return sendSuccess(
      res,
      200,
      "Author updated successfully",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}