import type {
  Request,
  Response,
  NextFunction,
  RequestHandler,
} from "express";
import {
  getSchoolId,
} from "../../../utils/tenant";
import {
  handleAcademicError,
} from "../../../utils/academic-response";
import {
  getSchoolFeatureAccess,
  isSchoolFeatureEnabled,
} from "../services/feature.service";
import {
  featureCodeSchema,
} from "../validations/feature.validation";
// ==========================================
// 1. FEATURE ACCESS DENIED RESPONSE
// ==========================================
function denyFeatureAccess(
  res: Response,
  featureCodes: readonly string[],
  mode: "ALL" | "ANY"
): void {
  res.setHeader("Cache-Control", "no-store");
  res.status(403).json({
    success: false,
    code: "FEATURE_DISABLED",
    message:
      "This feature is not available for your school",
    data: {
      required_features: featureCodes,
      access_mode: mode,
    },
  });
}
// ==========================================
// 2. VALIDATE FEATURE CONFIGURATION
// ==========================================
// Validate developer-provided feature codes
// when the middleware is initialized.
function validateFeatureCodes(
  featureCodes: readonly string[]
): string[] {
  if (featureCodes.length === 0) {
    throw new Error(
      "At least one feature code is required"
    );
  }
  const validated = featureCodes.map(code =>
    featureCodeSchema.parse(code)
  );
  return [...new Set(validated)];
}
// ==========================================
// 3. REQUIRE SINGLE FEATURE
// ==========================================
export function requireFeature(
  featureCode: string
): RequestHandler {
  const [code] =
    validateFeatureCodes([featureCode]);
  return async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      // Must be called after school
      // authentication middleware.
      const schoolId = getSchoolId(req);
      const enabled =
        await isSchoolFeatureEnabled(
          schoolId,
          code!
        );
      if (!enabled) {
        denyFeatureAccess(
          res,
          [code!],
          "ALL"
        );
        return;
      }
    } catch (error) {
      handleAcademicError(res, error);
      return;
    }
    next();
  };
}
// ==========================================
// 4. REQUIRE ALL FEATURES
// ==========================================
// Example:
// requireAllFeatures(
//   "ATTENDANCE",
//   "ATTENDANCE_REPORTS"
// )
export function requireAllFeatures(
  ...featureCodes: string[]
): RequestHandler {
  const codes =
    validateFeatureCodes(featureCodes);
  return async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const schoolId = getSchoolId(req);
      const access =
        await getSchoolFeatureAccess(
          schoolId
        );
      const allowed = codes.every(
        code => access[code] === true
      );
      if (!allowed) {
        denyFeatureAccess(
          res,
          codes,
          "ALL"
        );
        return;
      }
    } catch (error) {
      handleAcademicError(res, error);
      return;
    }
    next();
  };
}
// ==========================================
// 5. REQUIRE ANY FEATURE
// ==========================================
// Use only where access to any one feature
// is sufficient for the complete endpoint.
//
// Mixed data responses still require
// feature-aware service-level filtering.
export function requireAnyFeature(
  ...featureCodes: string[]
): RequestHandler {
  const codes =
    validateFeatureCodes(featureCodes);
  return async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const schoolId = getSchoolId(req);
      const access =
        await getSchoolFeatureAccess(
          schoolId
        );
      const allowed = codes.some(
        code => access[code] === true
      );
      if (!allowed) {
        denyFeatureAccess(
          res,
          codes,
          "ANY"
        );
        return;
      }
    } catch (error) {
      handleAcademicError(res, error);
      return;
    }
    next();
  };
}