import { Router } from "express";

import {
  getUsersController,
  getUserByIdController,
  createUserController,
  updateUserController,
  updateUserStatusController,
  updateUserRolesController,
  resetUserPasswordController,
  getRolesController,
} from "../../controllers/user.controller";

const router = Router();

// Role Management
router.get(
  "/roles",
  getRolesController
);

// User Management
router.get(
  "/users",
  getUsersController
);

router.get(
  "/users/:id",
  getUserByIdController
);

router.post(
  "/users",
  createUserController
);

router.patch(
  "/users/:id",
  updateUserController
);

// Account Status
router.patch(
  "/users/:id/status",
  updateUserStatusController
);

// Role Assignment
router.patch(
  "/users/:id/roles",
  updateUserRolesController
);

// Reset Password
router.patch(
  "/users/:id/reset-password",
  resetUserPasswordController
);

export default router;