import type { Request, Response } from "express";
import { Prisma } from "@prisma/client";
import { ZodError } from "zod";

import { getSchoolId } from "../utils/tenant";

import {
  holidayIdSchema,
  createHolidaySchema,
  updateHolidaySchema,
  holidayQuerySchema,
} from "../validations/admin/holiday.validation";

import {
  HolidayError,
  getHolidays,
  getHolidayById,
  createHoliday,
  updateHoliday,
  deleteHoliday,
  getHolidayOptions,
} from "../services/holiday.service";

// Common success response
function sendSuccess(
  res: Response,
  statusCode: number,
  message: string,
  data: unknown = null
) {
  res.setHeader("Cache-Control", "no-store");

  return res.status(statusCode).json({
    success: true,
    message,
    data,
  });
}

// Common error handler
function handleError(res: Response, error: unknown) {
  if (error instanceof ZodError) {
    return res.status(400).json({
      success: false,
      message: "Validation failed",
      errors: error.issues,
    });
  }

  if (error instanceof HolidayError) {
    return res.status(error.statusCode).json({
      success: false,
      message: error.message,
    });
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      return res.status(409).json({
        success: false,
        message: "Holiday already exists",
      });
    }

    if (error.code === "P2003") {
      return res.status(409).json({
        success: false,
        message: "Invalid or dependent related record",
      });
    }

    if (error.code === "P2025") {
      return res.status(404).json({
        success: false,
        message: "Holiday not found",
      });
    }

    if (error.code === "P2034") {
      return res.status(409).json({
        success: false,
        message: "Concurrent update detected. Please retry.",
      });
    }

    if (error.code === "P2004") {
      return res.status(400).json({
        success: false,
        message: "Database constraint validation failed",
      });
    }
  }

  console.error("Holiday module error:", error);

  return res.status(500).json({
    success: false,
    message: "Internal server error",
  });
}

// GET all holidays
export async function getHolidaysController(
  req: Request,
  res: Response
) {
  try {
    const schoolId = getSchoolId(req);

    const filters = holidayQuerySchema.parse(req.query);

    const holidays = await getHolidays(schoolId, filters);

    return sendSuccess(
      res,
      200,
      "Holidays retrieved successfully",
      holidays
    );
  } catch (error) {
    return handleError(res, error);
  }
}

// GET single holiday
export async function getHolidayByIdController(
  req: Request,
  res: Response
) {
  try {
    const schoolId = getSchoolId(req);

    const holidayId = holidayIdSchema.parse(req.params.id);

    const holiday = await getHolidayById(
      schoolId,
      holidayId
    );

    return sendSuccess(
      res,
      200,
      "Holiday retrieved successfully",
      holiday
    );
  } catch (error) {
    return handleError(res, error);
  }
}

// POST holiday
export async function createHolidayController(
  req: Request,
  res: Response
) {
  try {
    const schoolId = getSchoolId(req);

    const data = createHolidaySchema.parse(req.body);

    const holiday = await createHoliday(schoolId, data);

    return sendSuccess(
      res,
      201,
      "Holiday created successfully",
      holiday
    );
  } catch (error) {
    return handleError(res, error);
  }
}

// PATCH holiday
export async function updateHolidayController(
  req: Request,
  res: Response
) {
  try {
    const schoolId = getSchoolId(req);

    const holidayId = holidayIdSchema.parse(req.params.id);

    const data = updateHolidaySchema.parse(req.body);

    const holiday = await updateHoliday(
      schoolId,
      holidayId,
      data
    );

    return sendSuccess(
      res,
      200,
      "Holiday updated successfully",
      holiday
    );
  } catch (error) {
    return handleError(res, error);
  }
}

// DELETE holiday
export async function deleteHolidayController(
  req: Request,
  res: Response
) {
  try {
    const schoolId = getSchoolId(req);

    const holidayId = holidayIdSchema.parse(req.params.id);

    await deleteHoliday(schoolId, holidayId);

    return sendSuccess(
      res,
      200,
      "Holiday deleted successfully"
    );
  } catch (error) {
    return handleError(res, error);
  }
}
// GET academic years + holiday types for the calendar form
export async function getHolidayOptionsController(
  req: Request,
  res: Response
) {
  try {
    const data = await getHolidayOptions(getSchoolId(req));

    return sendSuccess(res, 200, "Holiday options retrieved successfully", data);
  } catch (error) {
    return handleError(res, error);
  }
}
