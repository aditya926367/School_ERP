import type {
  ProductFeature,
} from "../types/feature.types";

export const productFeatures: ProductFeature[] = [];
export const featureCategories = Array.from(
  new Set(
    productFeatures.map(feature => feature.category)
  )
);