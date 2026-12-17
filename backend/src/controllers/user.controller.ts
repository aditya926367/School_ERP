import type { Request, Response } from "express";

import { Prisma } from "@prisma/client";

import { ZodError } from "zod";

import { getSchoolId } from "../utils/tenant";

import {
  userIdSchema,
  createUserSchema,
  updateUserSchema,
  updateUserStatusSchema,
  updateUserRolesSchema,
  resetUserPasswordSchema,
  userQuerySchema,
} from "../validations/admin/user.validation";

import {
  UserError,
  getUsers,
  getUserById,
  createUser,
  updateUser,
  updateUserStatus,
  updateUserRoles,
  resetUserPassword,
  getRoles,
} from "../services/user.service";

// ==========================================
// COMMON SUCCESS RESPONSE
// ==========================================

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

// ==========================================
// AUTHENTICATED USER ID
// ==========================================

function getActorId(req: Request): string {
  if (!req.user?.userId) {
    throw new UserError(401, "Authentication required");
  }

  return req.user.userId;
}

// ==========================================
// COMMON ERROR HANDLER
// ==========================================

function handleError(
  res: Response,
  error: unknown
) {
  if (error instanceof ZodError) {
    return res.status(400).json({
      success: false,
      message: "Validation failed",
      errors: error.issues,
    });
  }

  if (error instanceof UserError) {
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
        message: "Username, email or another unique value already exists",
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
        message: "User or related record not found",
      });
    }

    if (error.code === "P2034") {
      return res.status(409).json({
        success: false,
        message: "Concurrent update detected. Please retry.",
      });
    }
  }

  console.error(
    "User management error:",
    error instanceof Error ? error.name : "Unknown error"
  );

  return res.status(500).json({
    success: false,
    message: "Internal server error",
  });
}

// ==========================================
// 1. GET ALL USERS
// ==========================================

export async function getUsersController(
  req: Request,
  res: Response
) {
  try {
    const schoolId = getSchoolId(req);

    const filters = userQuerySchema.parse(req.query);

    const users = await getUsers(schoolId, filters);

    return sendSuccess(
      res,
      200,
      "Users retrieved successfully",
      users
    );
  } catch (error) {
    return handleError(res, error);
  }
}

// ==========================================
// 2. GET USER BY ID
// ==========================================

export async function getUserByIdController(
  req: Request,
  res: Response
) {
  try {
    const schoolId = getSchoolId(req);

    const userId = userIdSchema.parse(req.params.id);

    const user = await getUserById(
      schoolId,
      userId
    );

    return sendSuccess(
      res,
      200,
      "User retrieved successfully",
      user
    );
  } catch (error) {
    return handleError(res, error);
  }
}

// ==========================================
// 3. CREATE USER
// ==========================================

export async function createUserController(
  req: Request,
  res: Response
) {
  try {
    const schoolId = getSchoolId(req);

    const data = createUserSchema.parse(req.body);

    const user = await createUser(schoolId, data);

    return sendSuccess(
      res,
      201,
      "User created successfully",
      user
    );
  } catch (error) {
    return handleError(res, error);
  }
}

// ==========================================
// 4. UPDATE USER
// ==========================================

export async function updateUserController(
  req: Request,
  res: Response
) {
  try {
    const schoolId = getSchoolId(req);

    const userId = userIdSchema.parse(req.params.id);

    const data = updateUserSchema.parse(req.body);

    const user = await updateUser(
      schoolId,
      userId,
      data
    );

    return sendSuccess(
      res,
      200,
      "User updated successfully",
      user
    );
  } catch (error) {
    return handleError(res, error);
  }
}

// ==========================================
// 5. UPDATE USER STATUS
// ==========================================

export async function updateUserStatusController(
  req: Request,
  res: Response
) {
  try {
    const schoolId = getSchoolId(req);

    const actorId = getActorId(req);

    const userId = userIdSchema.parse(req.params.id);

    const data = updateUserStatusSchema.parse(req.body);

    const user = await updateUserStatus(
      schoolId,
      actorId,
      userId,
      data.status
    );

    return sendSuccess(
      res,
      200,
      "User status updated successfully",
      user
    );
  } catch (error) {
    return handleError(res, error);
  }
}

// ==========================================
// 6. UPDATE USER ROLES
// ==========================================

export async function updateUserRolesController(
  req: Request,
  res: Response
) {
  try {
    const schoolId = getSchoolId(req);

    const actorId = getActorId(req);

    const userId = userIdSchema.parse(req.params.id);

    const data = updateUserRolesSchema.parse(req.body);

    const user = await updateUserRoles(
      schoolId,
      actorId,
      userId,
      data.role_ids
    );

    return sendSuccess(
      res,
      200,
      "User roles updated successfully",
      user
    );
  } catch (error) {
    return handleError(res, error);
  }
}

// ==========================================
// 7. RESET PASSWORD
// ==========================================

export async function resetUserPasswordController(
  req: Request,
  res: Response
) {
  try {
    const schoolId = getSchoolId(req);

    const actorId = getActorId(req);

    const userId = userIdSchema.parse(req.params.id);

    const data = resetUserPasswordSchema.parse(req.body);

    await resetUserPassword(
      schoolId,
      actorId,
      userId,
      data.password
    );

    return sendSuccess(
      res,
      200,
      "Password reset successfully. Existing sessions revoked."
    );
  } catch (error) {
    return handleError(res, error);
  }
}

// ==========================================
// 8. GET ALL ROLES
// ==========================================

export async function getRolesController(
  req: Request,
  res: Response
) {
  try {
    const schoolId = getSchoolId(req);

    const roles = await getRoles(schoolId);

    return sendSuccess(
      res,
      200,
      "Roles retrieved successfully",
      roles
    );
  } catch (error) {
    return handleError(res, error);
  }
}