import { productFeatures } from "../data/features.data";
import { getPreviewSchools } from "./schoolPreviewStore";
import type {
  ProductFeature,
  FeatureOverrides,
  SchoolFeatureConfiguration,
} from "../types/feature.types";
const STORAGE_KEY =
  "erp_super_admin_features_preview_v1";
type ConfigurationMap =
  Record<string, SchoolFeatureConfiguration>;
function sanitizeOverrides(
  value: unknown
): FeatureOverrides {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value)
  ) {
    return {};
  }
  const source =
    value as Record<string, unknown>;
  return Object.fromEntries(
    productFeatures
      .filter(feature =>
        feature.isAvailable &&
        !feature.isCore &&
        typeof source[feature.code] === "boolean"
      )
      .map(feature => [
        feature.code,
        source[feature.code] as boolean,
      ])
  );
}
function readConfigurations(): ConfigurationMap {
  try {
    const stored =
      sessionStorage.getItem(STORAGE_KEY);
    if (!stored) return {};
    const parsed: unknown = JSON.parse(stored);
    if (
      parsed &&
      typeof parsed === "object" &&
      !Array.isArray(parsed)
    ) {
      return parsed as ConfigurationMap;
    }
  } catch {
    // Use defaults when preview storage is invalid.
  }
  return {};
}
export function getFeatureOverrides(
  schoolId: string
): FeatureOverrides {
  return sanitizeOverrides(
    readConfigurations()[schoolId]?.overrides
  );
}
export function isPreviewFeatureEnabled(
  feature: ProductFeature,
  overrides: FeatureOverrides
): boolean {
  if (!feature.isAvailable) return false;
  if (feature.isCore) return true;
  return overrides[feature.code] ??
    feature.defaultEnabled;
}
export function saveFeatureOverrides(
  schoolId: string,
  overrides: FeatureOverrides
): void {
  if (!getPreviewSchools().some(
    school => school.id === schoolId
  )) {
    throw new Error("School record not found.");
  }
  const records = readConfigurations();
  const clean = sanitizeOverrides(overrides);
  const normalized = Object.fromEntries(
    productFeatures
      .filter(feature =>
        feature.isAvailable &&
        !feature.isCore &&
        typeof clean[feature.code] === "boolean" &&
        clean[feature.code] !== feature.defaultEnabled
      )
      .map(feature => [
        feature.code,
        clean[feature.code],
      ])
  );
  records[schoolId] = {
    schoolId,
    overrides: normalized,
    updatedAt: new Date().toISOString(),
  };
  sessionStorage.setItem(
    STORAGE_KEY,
    JSON.stringify(records)
  );
}