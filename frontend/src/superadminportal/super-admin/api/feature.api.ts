import { superAdminRequest } from "./auth.api";

export interface SchoolFeatureApiRecord {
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

export interface FeatureUpdateItem {
  feature_code: string;
  is_enabled: boolean;
  reason?: string;
}

export interface BulkFeatureUpdateResponse {
  school_id: string;
  updated_count: number;
  features: SchoolFeatureApiRecord[];
}

const schoolFeaturesPath = (schoolId: string) =>
  `/schools/${encodeURIComponent(schoolId)}/features`;

// Effective feature configuration of one school
export function getSchoolFeatures(
  schoolId: string,
  signal?: AbortSignal
) {
  return superAdminRequest<SchoolFeatureApiRecord[]>(
    schoolFeaturesPath(schoolId),
    signal ? { signal } : {}
  );
}

// Save several feature changes in one transaction
export function bulkUpdateSchoolFeatures(
  schoolId: string,
  features: FeatureUpdateItem[]
) {
  return superAdminRequest<BulkFeatureUpdateResponse>(
    `${schoolFeaturesPath(schoolId)}/bulk`,
    {
      method: "PATCH",
      body: JSON.stringify({ features }),
    }
  );
}

// Remove the school override (back to product default)
export function resetSchoolFeature(
  schoolId: string,
  featureCode: string
) {
  return superAdminRequest<SchoolFeatureApiRecord>(
    `${schoolFeaturesPath(schoolId)}/${encodeURIComponent(featureCode)}`,
    { method: "DELETE" }
  );
}

// Product default access for a feature
export function defaultFeatureAccess(
  feature: Pick<SchoolFeatureApiRecord, "is_available" | "is_core" | "default_enabled">
) {
  return feature.is_available && (feature.is_core || feature.default_enabled);
}
