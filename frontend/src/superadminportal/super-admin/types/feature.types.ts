export type FeatureType =
  | "core"
  | "optional"
  | "future";
export interface ProductFeature {
  code: string;
  name: string;
  category: string;
  type: FeatureType;
  isCore: boolean;
  isAvailable: boolean;
  defaultEnabled: boolean;
}
export type FeatureOverrides =
  Record<string, boolean>;
export interface SchoolFeatureConfiguration {
  schoolId: string;
  overrides: FeatureOverrides;
  updatedAt: string;
}