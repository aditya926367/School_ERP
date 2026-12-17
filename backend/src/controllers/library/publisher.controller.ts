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
  createPublisherSchema,
  updatePublisherSchema,
} from "../../validations/library/library-catalog.validation";

import * as service
  from "../../services/library-catalog.service";

// ==========================================
// CREATE PUBLISHER
// ==========================================

export async function createPublisherController(
  req: Request,
  res: Response
) {

  try {

    const data = await service.createPublisher(

      getLibraryActor(req),

      createPublisherSchema.parse(req.body)
    );

    return sendSuccess(
      res,
      201,
      "Publisher created successfully",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// GET PUBLISHERS
// ==========================================

export async function getPublishersController(
  req: Request,
  res: Response
) {

  try {

    const data = await service.getPublishers(

      getLibraryActor(req),

      catalogQuerySchema.parse(req.query)
    );

    return sendSuccess(
      res,
      200,
      "Publishers retrieved",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// GET PUBLISHER DETAILS
// ==========================================

export async function getPublisherByIdController(
  req: Request,
  res: Response
) {

  try {

    const data = await service.getPublisherById(

      getLibraryActor(req),

      catalogIdSchema.parse(req.params.id)
    );

    return sendSuccess(
      res,
      200,
      "Publisher retrieved",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}

// ==========================================
// UPDATE PUBLISHER
// ==========================================

export async function updatePublisherController(
  req: Request,
  res: Response
) {

  try {

    const data = await service.updatePublisher(

      getLibraryActor(req),

      catalogIdSchema.parse(req.params.id),

      updatePublisherSchema.parse(req.body)
    );

    return sendSuccess(
      res,
      200,
      "Publisher updated successfully",
      data
    );

  } catch (error) {

    return handleAcademicError(res, error);
  }
}