import type { Response } from "express";

import { Prisma } from "@prisma/client";

import { ZodError } from "zod";

import { StudentError } from "../services/student.service";

export function sendSuccess(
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

export function handleAcademicError(
  res: Response,
  error: unknown
) {
  res.setHeader("Cache-Control", "no-store");

  if (error instanceof ZodError) {
    return res.status(400).json({
      success: false,
      message: "Validation failed",
      errors: error.issues,
    });
  }

  if (error instanceof StudentError) {
    return res.status(error.statusCode).json({
      success: false,
      message: error.message,
    });
  }

  if (
    error instanceof
    Prisma.PrismaClientKnownRequestError
  ) {
    if (error.code === "P2002") {
      return res.status(409).json({
        success: false,
        message: "Duplicate record already exists",
      });
    }

    if (error.code === "P2003") {
      return res.status(409).json({
        success: false,
        message: "Invalid related record",
      });
    }

    if (error.code === "P2025") {
      return res.status(404).json({
        success: false,
        message: "Record not found",
      });
    }

    if (error.code === "P2034") {
      return res.status(409).json({
        success: false,
        message: "Concurrent operation detected. Please retry.",
      });
    }
  }

  console.error(
    "Academic module error:",
    error instanceof Error ? error.name : "Unknown error"
  );

  return res.status(500).json({
    success: false,
    message: "Internal server error",
  });
}