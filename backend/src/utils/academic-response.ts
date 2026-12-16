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


// Extract PostgreSQL SQLSTATE from Prisma and driver-adapter errors.
function getPostgresErrorCode(error: unknown): string | null {
  if (!error || typeof error !== "object") return null;
  const err = error as {
    code?: unknown;
    message?: unknown;
    meta?: {
      code?: unknown;
      driverAdapterError?: {
        cause?: {
          originalCode?: unknown;
          kind?: unknown;
        };
      };
    };
    cause?: {
      originalCode?: unknown;
      kind?: unknown;
    };
  };
  const candidates = [
    err.meta?.code,
    err.meta?.driverAdapterError?.cause?.originalCode,
    err.cause?.originalCode,
    err.code,
  ];
  for (const value of candidates) {
    if (
      typeof value === "string" &&
      /^[0-9A-Z]{5}$/.test(value) &&
      !/^P[0-9]{4}$/.test(value)
    ) {
      return value;
    }
  }
  const kind =
    err.meta?.driverAdapterError?.cause?.kind ??
    err.cause?.kind;
  if (kind === "UniqueConstraintViolation") return "23505";
  if (kind === "ForeignKeyConstraintViolation") return "23503";
  if (kind === "TransactionWriteConflict") return "40001";
  return null;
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
    if (
      error.code === "P2010" &&
      String(error.meta?.code) === "23505"
    ) {
      return res.status(409).json({
        success: false,
        message: "Duplicate record already exists",
      });
    }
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

    // Transaction timed out (P2028) or no database connection was free in
    // time (P2024). The transaction is rolled back, so nothing was saved.
    if (error.code === "P2028" || error.code === "P2024") {
      console.error("Database too slow:", error.code, error.message);
      return res.status(503).json({
        success: false,
        message: "The server took too long to save this. Nothing was saved; please try again.",
      });
    }
  }

  
  // PostgreSQL raw SQL and driver-adapter errors.
  const pgCode = getPostgresErrorCode(error);
  if (pgCode === "23505") {
    return res.status(409).json({
      success: false,
      message: "Duplicate record already exists",
    });
  }
  if (pgCode === "23503") {
    return res.status(409).json({
      success: false,
      message: "Invalid related record",
    });
  }
  if (pgCode === "23514") {
    return res.status(400).json({
      success: false,
      message: "Data violates a database rule",
    });
  }
  if (pgCode === "40001" || pgCode === "40P01") {
    return res.status(409).json({
      success: false,
      message: "Concurrent operation detected. Please retry.",
    });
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