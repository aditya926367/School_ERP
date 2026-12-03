import { z } from "zod";
// ==========================================
// 1. SCHOOL ID VALIDATION
// ==========================================
export const featureSchoolIdSchema = z.object({
  id: z.uuid(),
}).strict();
// ==========================================
// 2. FEATURE CODE VALIDATION
// ==========================================
export const featureCodeSchema = z
  .string()
  .trim()
  .min(1)
  .max(80)
  .regex(
    /^[A-Z][A-Z0-9_]*$/,
    "Invalid feature code"
  );
// ==========================================
// 3. SCHOOL AND FEATURE PARAMETERS
// ==========================================
export const schoolFeatureParamsSchema = z.object({
  id: z.uuid(),
  code: featureCodeSchema,
}).strict();
// ==========================================
// 4. FEATURE MASTER LIST FILTERS
// ==========================================
export const featureListQuerySchema = z.object({
  search: z.string()
    .trim()
    .max(150)
    .optional(),
  category: z.string()
    .trim()
    .min(1)
    .max(80)
    .optional(),
  is_available: z
    .enum(["true", "false"])
    .transform(value => value === "true")
    .optional(),
  is_core: z
    .enum(["true", "false"])
    .transform(value => value === "true")
    .optional(),
}).strict();
// ==========================================
// 5. SCHOOL FEATURE LIST FILTERS
// ==========================================
export const schoolFeatureQuerySchema = z.object({
  search: z.string()
    .trim()
    .max(150)
    .optional(),
  category: z.string()
    .trim()
    .min(1)
    .max(80)
    .optional(),
  is_enabled: z
    .enum(["true", "false"])
    .transform(value => value === "true")
    .optional(),
  is_available: z
    .enum(["true", "false"])
    .transform(value => value === "true")
    .optional(),
}).strict();
// ==========================================
// 6. FEATURE ENABLE / DISABLE
// ==========================================
const featureReasonSchema = z.string()
  .trim()
  .min(1)
  .max(500);
export const updateSchoolFeatureSchema = z.object({
  is_enabled: z.boolean(),
  reason: featureReasonSchema.optional(),
}).strict().superRefine((data, ctx) => {
  if (!data.is_enabled && !data.reason) {
    ctx.addIssue({
      code: "custom",
      path: ["reason"],
      message: "Reason is required when disabling a feature",
    });
  }
});
// ==========================================
// 7. BULK FEATURE UPDATE
// ==========================================
export const bulkFeatureItemSchema = z.object({
  feature_code: featureCodeSchema,
  is_enabled: z.boolean(),
  reason: featureReasonSchema.optional(),
}).strict().superRefine((data, ctx) => {
  if (!data.is_enabled && !data.reason) {
    ctx.addIssue({
      code: "custom",
      path: ["reason"],
      message: "Reason is required when disabling a feature",
    });
  }
});
export const bulkUpdateSchoolFeaturesSchema = z.object({
  features: z.array(bulkFeatureItemSchema)
    .min(1)
    .max(100),
}).strict().superRefine((data, ctx) => {
  const codes = new Set<string>();
  data.features.forEach((feature, index) => {
    if (codes.has(feature.feature_code)) {
      ctx.addIssue({
        code: "custom",
        path: ["features", index, "feature_code"],
        message: "Duplicate feature code",
      });
    }
    codes.add(feature.feature_code);
  });
});
// ==========================================
// 8. RESET FEATURE TO DEFAULT
// ==========================================
export const resetSchoolFeatureSchema =
  schoolFeatureParamsSchema;
// ==========================================
// 9. FEATURE SETTINGS VALIDATION
// ==========================================
// Structural validation only.
// Feature-specific setting schemas must be
// enforced by the service before saving.
export const updateFeatureSettingsSchema = z.object({
  settings: z.record(
    z.string().min(1).max(100),
    z.json()
  ),
  expected_version: z.number()
    .int()
    .nonnegative(),
}).strict().superRefine((data, ctx) => {
  if (
    Buffer.byteLength(
      JSON.stringify(data.settings),
      "utf8"
    ) > 16384
  ) {
    ctx.addIssue({
      code: "custom",
      path: ["settings"],
      message: "Feature settings exceed 16 KB",
    });
  }
});
// ==========================================
// 10. TYPESCRIPT TYPES
// ==========================================
export type FeatureSchoolIdInput =
  z.infer<typeof featureSchoolIdSchema>;
export type SchoolFeatureParamsInput =
  z.infer<typeof schoolFeatureParamsSchema>;
export type FeatureListQueryInput =
  z.infer<typeof featureListQuerySchema>;
export type SchoolFeatureQueryInput =
  z.infer<typeof schoolFeatureQuerySchema>;
export type UpdateSchoolFeatureInput =
  z.infer<typeof updateSchoolFeatureSchema>;
export type BulkUpdateSchoolFeaturesInput =
  z.infer<typeof bulkUpdateSchoolFeaturesSchema>;
export type UpdateFeatureSettingsInput =
  z.infer<typeof updateFeatureSettingsSchema>;