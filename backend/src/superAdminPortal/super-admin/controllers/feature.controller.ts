import type { Request, Response } from "express";
import {
  sendSuccess,
  handleAcademicError,
} from "../../../utils/academic-response";
import {
  getSchoolId,
} from "../../../utils/tenant";
import {
  getSuperAdminActor,
} from "../middleware/auth.middleware";
import {
  featureSchoolIdSchema,
  schoolFeatureParamsSchema,
  featureListQuerySchema,
  schoolFeatureQuerySchema,
  updateSchoolFeatureSchema,
  bulkUpdateSchoolFeaturesSchema,
  resetSchoolFeatureSchema,
} from "../validations/feature.validation";
import * as featureService from "../services/feature.service";
// ==========================================
// 1. GET PRODUCT FEATURE CATALOGUE
// ==========================================
export async function getProductFeaturesController(
  req: Request,
  res: Response
) {
  try {
    const actor = getSuperAdminActor(res);
    const query = featureListQuerySchema.parse(
      req.query
    );
    const data =
      await featureService.getProductFeatures(
        actor,
        query
      );
    return sendSuccess(
      res,
      200,
      "Product features retrieved successfully",
      data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}
// ==========================================
// 2. GET SCHOOL FEATURES
// ==========================================
export async function getSchoolFeaturesController(
  req: Request,
  res: Response
) {
  try {
    const actor = getSuperAdminActor(res);
    const { id } = featureSchoolIdSchema.parse(
      req.params
    );
    const query = schoolFeatureQuerySchema.parse(
      req.query
    );
    const data =
      await featureService.getSchoolFeatures(
        actor,
        id,
        query
      );
    return sendSuccess(
      res,
      200,
      "School features retrieved successfully",
      data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}
// ==========================================
// 3. UPDATE INDIVIDUAL SCHOOL FEATURE
// ==========================================
export async function updateSchoolFeatureController(
  req: Request,
  res: Response
) {
  try {
    const actor = getSuperAdminActor(res);
    const { id, code } =
      schoolFeatureParamsSchema.parse(
        req.params
      );
    const input =
      updateSchoolFeatureSchema.parse(
        req.body
      );
    const data =
      await featureService.updateSchoolFeature(
        actor,
        id,
        code,
        input
      );
    return sendSuccess(
      res,
      200,
      "School feature updated successfully",
      data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}
// ==========================================
// 4. BULK UPDATE SCHOOL FEATURES
// ==========================================
export async function bulkUpdateSchoolFeaturesController(
  req: Request,
  res: Response
) {
  try {
    const actor = getSuperAdminActor(res);
    const { id } = featureSchoolIdSchema.parse(
      req.params
    );
    const input =
      bulkUpdateSchoolFeaturesSchema.parse(
        req.body
      );
    const data =
      await featureService.bulkUpdateSchoolFeatures(
        actor,
        id,
        input
      );
    return sendSuccess(
      res,
      200,
      "School features updated successfully",
      data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}
// ==========================================
// 5. RESET SCHOOL FEATURE TO DEFAULT
// ==========================================
export async function resetSchoolFeatureController(
  req: Request,
  res: Response
) {
  try {
    const actor = getSuperAdminActor(res);
    const { id, code } =
      resetSchoolFeatureSchema.parse(
        req.params
      );
    const data =
      await featureService.resetSchoolFeature(
        actor,
        id,
        code
      );
    return sendSuccess(
      res,
      200,
      "School feature reset successfully",
      data
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}
// ==========================================
// 6. GET AUTHENTICATED SCHOOL FEATURE ACCESS
// ==========================================
// This controller must only be registered
// behind existing school authentication.
//
// schoolId must come from the authenticated
// session, not the request body or query.
export async function getMySchoolFeaturesController(
  req: Request,
  res: Response
) {
  try {
    const schoolId = getSchoolId(req);
    const features =
      await featureService.getSchoolFeatureAccess(
        schoolId
      );
    return sendSuccess(
      res,
      200,
      "School feature access retrieved successfully",
      {
        school_id: schoolId,
        features,
      }
    );
  } catch (error) {
    return handleAcademicError(res, error);
  }
}