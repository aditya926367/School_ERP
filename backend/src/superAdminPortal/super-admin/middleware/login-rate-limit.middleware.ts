import { rateLimit } from "express-rate-limit";
export const superAdminLoginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  handler: (_req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.status(429).json({
      success: false,
      code: "TOO_MANY_LOGIN_ATTEMPTS",
      message:
        "Too many login attempts. Please try again after 15 minutes.",
    });
  },
});