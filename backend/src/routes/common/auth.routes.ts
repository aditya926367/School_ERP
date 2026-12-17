import { getMySchoolFeaturesController } from "../../superAdminPortal/super-admin/controllers/feature.controller";
import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import {
  loginController,
  meController,
  refreshController,
  logoutController,
} from "../../controllers/auth.controller";

import { authenticate } from "../../middleware/auth";
import {
  changeMyPasswordController,
  getMyAccountController,
  signOutOtherSessionsController,
  updateMyAccountController,
  updateMyPreferencesController,
} from "../../controllers/account.controller";


const router = Router();

// Protect against repeated login attempts
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many login attempts. Please try again later.",
  },
});

router.post("/login", loginLimiter, loginController);
router.get("/me", authenticate, meController);
router.post("/refresh", refreshController);
router.post("/logout", logoutController);

// The signed-in user's own account (every role): My Profile, Change
// Password and Settings in the header menu.
const passwordChangeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many password change attempts. Please try again later.",
  },
});

router.get("/account", authenticate, getMyAccountController);
router.patch("/account", authenticate, updateMyAccountController);
router.post("/account/password", passwordChangeLimiter, authenticate, changeMyPasswordController);
router.put("/account/preferences", authenticate, updateMyPreferencesController);
router.post("/account/sessions/revoke-others", authenticate, signOutOtherSessionsController);

// Authenticated school's effective features.
router.get(
  "/features",
  authenticate,
  getMySchoolFeaturesController
);
export default router;