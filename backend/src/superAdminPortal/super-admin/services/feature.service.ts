import { Prisma } from "@prisma/client";
import prisma from "../../../lib/prisma";
import { StudentError } from "../../../services/student.service";
import {
  requireActiveSuperAdmin,
} from "./auth.service";
import type {
  SuperAdminActor,
} from "./auth.service";
import type {
  FeatureListQueryInput,
  SchoolFeatureQueryInput,
  UpdateSchoolFeatureInput,
  BulkUpdateSchoolFeaturesInput,
} from "../validations/feature.validation";
// ==========================================
// 1. TYPES
// ==========================================
interface ProductFeature {
  id: string;
  feature_code: string;
  feature_name: string;
  description: string | null;
  category: string;
  is_core: boolean;
  default_enabled: boolean;
  is_available: boolean;
  display_order: number;
}
interface SchoolFeature {
  school_id: string;
  feature_id: string;
  feature_code: string;
  feature_name: string;
  category: string;
  is_core: boolean;
  is_available: boolean;
  default_enabled: boolean;
  school_override: boolean | null;
  is_enabled: boolean;
  reason: string | null;
  display_order: number;
}
type Transaction = Prisma.TransactionClient;
// Safety gate.
// Do not enable disabling until all relevant ERP
// routes, reports and dependent workflows are protected.
const FEATURE_DISABLING_READY: boolean = false;
// ==========================================
// 2. VERIFY SCHOOL
// ==========================================
async function requireSchool(
  tx: Transaction,
  schoolId: string,
  lock = false
): Promise<void> {
  const schools = await tx.$queryRaw<
    { id: string }[]
  >(Prisma.sql`
    SELECT id
    FROM school_erp.schools
    WHERE id = ${schoolId}::uuid
    ${lock ? Prisma.sql`FOR UPDATE` : Prisma.empty}
  `);
  if (!schools.length) {
    throw new StudentError(
      404,
      "School not found"
    );
  }
}
// ==========================================
// 3. VERIFY FEATURE
// ==========================================
async function requireFeature(
  tx: Transaction,
  featureCode: string
): Promise<ProductFeature> {
  const features = await tx.$queryRaw<
    ProductFeature[]
  >(Prisma.sql`
    SELECT
      id,
      feature_code,
      feature_name,
      description,
      category,
      is_core,
      default_enabled,
      is_available,
      display_order
    FROM school_erp.product_features
    WHERE feature_code = ${featureCode}
    FOR SHARE
  `);
  if (!features.length) {
    throw new StudentError(
      404,
      "Feature not found"
    );
  }
  return features[0]!;
}
// ==========================================
// 4. BUSINESS RULES
// ==========================================
function validateFeatureChange(
  feature: ProductFeature,
  enabled: boolean
): void {
  if (feature.is_core && !enabled) {
    throw new StudentError(
      409,
      "Core features cannot be disabled"
    );
  }
  if (!feature.is_available && enabled) {
    throw new StudentError(
      409,
      "This feature is not available"
    );
  }
  if (!enabled && !FEATURE_DISABLING_READY) {
    throw new StudentError(
      409,
      "Feature disabling is not activated yet"
    );
  }
}
// ==========================================
// 5. PLATFORM AUDIT
// ==========================================
async function recordFeatureAudit(
  tx: Transaction,
  actor: SuperAdminActor,
  schoolId: string,
  action: string,
  description: string
): Promise<void> {
  await tx.$executeRaw`
    INSERT INTO school_erp.super_admin_audit_logs (
      super_admin_id,
      school_id,
      action,
      module,
      description
    )
    VALUES (
      ${actor.id}::uuid,
      ${schoolId}::uuid,
      ${action},
      'FEATURE_MANAGEMENT',
      ${description}
    )
  `;
}
// ==========================================
// 6. GET PRODUCT FEATURE CATALOGUE
// ==========================================
export async function getProductFeatures(
  actor: SuperAdminActor,
  query: FeatureListQueryInput
) {
  return prisma.$transaction(async tx => {
    await requireActiveSuperAdmin(tx, actor);
    const conditions: Prisma.Sql[] = [
      Prisma.sql`TRUE`
    ];
    if (query.search) {
      const search = `%${query.search}%`;
      conditions.push(Prisma.sql`
        (
          feature_code ILIKE ${search}
          OR feature_name ILIKE ${search}
        )
      `);
    }
    if (query.category !== undefined) {
      conditions.push(Prisma.sql`
        category = ${query.category}
      `);
    }
    if (query.is_available !== undefined) {
      conditions.push(Prisma.sql`
        is_available = ${query.is_available}
      `);
    }
    if (query.is_core !== undefined) {
      conditions.push(Prisma.sql`
        is_core = ${query.is_core}
      `);
    }
    return tx.$queryRaw<ProductFeature[]>(
      Prisma.sql`
        SELECT
          id,
          feature_code,
          feature_name,
          description,
          category,
          is_core,
          default_enabled,
          is_available,
          display_order
        FROM school_erp.product_features
        WHERE ${Prisma.join(conditions, " AND ")}
        ORDER BY display_order, feature_code
      `
    );
  });
}
// ==========================================
// 7. GET SCHOOL FEATURE CONFIGURATION
// ==========================================
export async function getSchoolFeatures(
  actor: SuperAdminActor,
  schoolId: string,
  query: SchoolFeatureQueryInput
) {
  return prisma.$transaction(async tx => {
    await requireActiveSuperAdmin(tx, actor);
    await requireSchool(tx, schoolId);
    const conditions: Prisma.Sql[] = [
      Prisma.sql`school_id = ${schoolId}::uuid`
    ];
    if (query.search) {
      const search = `%${query.search}%`;
      conditions.push(Prisma.sql`
        (
          feature_code ILIKE ${search}
          OR feature_name ILIKE ${search}
        )
      `);
    }
    if (query.category !== undefined) {
      conditions.push(Prisma.sql`
        category = ${query.category}
      `);
    }
    if (query.is_enabled !== undefined) {
      conditions.push(Prisma.sql`
        is_enabled = ${query.is_enabled}
      `);
    }
    if (query.is_available !== undefined) {
      conditions.push(Prisma.sql`
        is_available = ${query.is_available}
      `);
    }
    return tx.$queryRaw<SchoolFeature[]>(
      Prisma.sql`
        SELECT *
        FROM school_erp.v_school_features
        WHERE ${Prisma.join(conditions, " AND ")}
        ORDER BY display_order, feature_code
      `
    );
  });
}
// ==========================================
// 8. INTERNAL FEATURE ACCESS RESOLUTION
// ==========================================
async function readSchoolFeature(
  tx: Transaction,
  schoolId: string,
  featureCode: string
): Promise<SchoolFeature> {
  const rows = await tx.$queryRaw<
    SchoolFeature[]
  >`
    SELECT *
    FROM school_erp.v_school_features
    WHERE school_id = ${schoolId}::uuid
    AND feature_code = ${featureCode}
  `;
  if (!rows.length) {
    throw new StudentError(
      404,
      "School feature not found"
    );
  }
  return rows[0]!;
}
// ==========================================
// 9. INTERNAL FEATURE UPSERT
// ==========================================
async function saveFeatureOverride(
  tx: Transaction,
  actor: SuperAdminActor,
  schoolId: string,
  feature: ProductFeature,
  input: UpdateSchoolFeatureInput
): Promise<SchoolFeature> {
  validateFeatureChange(
    feature,
    input.is_enabled
  );
  const previous = await readSchoolFeature(
    tx,
    schoolId,
    feature.feature_code
  );
  await tx.$executeRaw`
    INSERT INTO school_erp.school_features (
      school_id,
      feature_id,
      is_enabled,
      reason,
      updated_by_super_admin_id
    )
    VALUES (
      ${schoolId}::uuid,
      ${feature.id}::uuid,
      ${input.is_enabled},
      ${input.reason ?? null},
      ${actor.id}::uuid
    )
    ON CONFLICT (school_id, feature_id)
    DO UPDATE SET
      is_enabled = EXCLUDED.is_enabled,
      reason = EXCLUDED.reason,
      updated_by_super_admin_id =
        EXCLUDED.updated_by_super_admin_id,
      updated_at = NOW()
  `;
  const updated = await readSchoolFeature(
    tx,
    schoolId,
    feature.feature_code
  );
  await recordFeatureAudit(
    tx,
    actor,
    schoolId,
    "UPDATE",
    JSON.stringify({
      feature_code: feature.feature_code,
      previous_enabled: previous.is_enabled,
      previous_override: previous.school_override,
      new_enabled: updated.is_enabled,
      new_override: updated.school_override,
      reason: input.reason ?? null,
    })
  );
  return updated;
}
// ==========================================
// 10. UPDATE INDIVIDUAL FEATURE
// ==========================================
export async function updateSchoolFeature(
  actor: SuperAdminActor,
  schoolId: string,
  featureCode: string,
  input: UpdateSchoolFeatureInput
) {
  return prisma.$transaction(async tx => {
    await requireActiveSuperAdmin(tx, actor);
    await requireSchool(tx, schoolId, true);
    const feature = await requireFeature(
      tx,
      featureCode
    );
    return saveFeatureOverride(
      tx,
      actor,
      schoolId,
      feature,
      input
    );
  });
}
// ==========================================
// 11. BULK UPDATE SCHOOL FEATURES
// ==========================================
export async function bulkUpdateSchoolFeatures(
  actor: SuperAdminActor,
  schoolId: string,
  input: BulkUpdateSchoolFeaturesInput
) {
  return prisma.$transaction(async tx => {
    await requireActiveSuperAdmin(tx, actor);
    await requireSchool(tx, schoolId, true);
    const updated: SchoolFeature[] = [];
    const codes = new Set<string>();
    const features = [...input.features].sort(
      (a, b) =>
        a.feature_code.localeCompare(
          b.feature_code
        )
    );
    for (const item of features) {
      if (codes.has(item.feature_code)) {
        throw new StudentError(
          400,
          "Duplicate feature code"
        );
      }
      codes.add(item.feature_code);
      const feature = await requireFeature(
        tx,
        item.feature_code
      );
      const result = await saveFeatureOverride(
        tx,
        actor,
        schoolId,
        feature,
        item
      );
      updated.push(result);
    }
    return {
      school_id: schoolId,
      updated_count: updated.length,
      features: updated,
    };
  }, {
    maxWait: 5000,
    timeout: 30000,
  });
}
// ==========================================
// 12. RESET FEATURE TO PRODUCT DEFAULT
// ==========================================
export async function resetSchoolFeature(
  actor: SuperAdminActor,
  schoolId: string,
  featureCode: string
) {
  return prisma.$transaction(async tx => {
    await requireActiveSuperAdmin(tx, actor);
    await requireSchool(tx, schoolId, true);
    const feature = await requireFeature(
      tx,
      featureCode
    );
    const previous = await readSchoolFeature(
      tx,
      schoolId,
      featureCode
    );
    const defaultAccess =
      feature.is_available &&
      (
        feature.is_core ||
        feature.default_enabled
      );
    if (
      previous.is_enabled &&
      !defaultAccess &&
      !FEATURE_DISABLING_READY
    ) {
      throw new StudentError(
        409,
        "Reset would disable an active feature"
      );
    }
    await tx.$executeRaw`
      DELETE FROM school_erp.school_features
      WHERE school_id = ${schoolId}::uuid
      AND feature_id = ${feature.id}::uuid
    `;
    const updated = await readSchoolFeature(
      tx,
      schoolId,
      featureCode
    );
    await recordFeatureAudit(
      tx,
      actor,
      schoolId,
      "RESET",
      JSON.stringify({
        feature_code: featureCode,
        previous_enabled: previous.is_enabled,
        previous_override: previous.school_override,
        new_enabled: updated.is_enabled,
        new_override: updated.school_override,
      })
    );
    return updated;
  });
}
// ==========================================
// 13. GET EFFECTIVE SCHOOL FEATURE ACCESS
// ==========================================
// Internal helper.
// The caller must obtain schoolId from verified
// school authentication, never from an untrusted body.
export async function getSchoolFeatureAccess(
  schoolId: string
): Promise<Record<string, boolean>> {
  const rows = await prisma.$queryRaw<
    {
      feature_code: string;
      is_enabled: boolean;
    }[]
  >`
    SELECT
      feature_code,
      is_enabled
    FROM school_erp.v_school_features
    WHERE school_id = ${schoolId}::uuid
  `;
  const features: Record<string, boolean> = {};
  for (const row of rows) {
    features[row.feature_code] = row.is_enabled;
  }
  return features;
}
// ==========================================
// 14. CHECK INDIVIDUAL FEATURE ACCESS
// ==========================================
// Unknown features deny access.
// Database errors propagate to the caller;
// they must never become an automatic allow.
export async function isSchoolFeatureEnabled(
  schoolId: string,
  featureCode: string
): Promise<boolean> {
  const rows = await prisma.$queryRaw<
    { is_enabled: boolean }[]
  >`
    SELECT is_enabled
    FROM school_erp.v_school_features
    WHERE school_id = ${schoolId}::uuid
    AND feature_code = ${featureCode}
  `;
  return rows[0]?.is_enabled === true;
}