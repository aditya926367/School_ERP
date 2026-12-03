// ==========================================
// SUPER ADMIN FEATURE MANAGEMENT API REGISTRY
// ==========================================
const SUPER_ADMIN_BASE = "/api/super-admin";
const AUTH_BASE = "/api/auth";
export const FEATURE_API = {
  // ========================================
  // 1. PRODUCT FEATURE CATALOGUE
  // ========================================
  PRODUCT_FEATURES: {
    LIST: {
      method: "GET",
      path: `${SUPER_ADMIN_BASE}/features`,
      auth: "SUPER_ADMIN",
      description: "Get product feature catalogue",
    },
  },
  // ========================================
  // 2. SCHOOL FEATURE MANAGEMENT
  // ========================================
  SCHOOL_FEATURES: {
    LIST: {
      method: "GET",
      path: `${SUPER_ADMIN_BASE}/schools/:id/features`,
      auth: "SUPER_ADMIN",
      description: "Get school feature configuration",
    },
    UPDATE: {
      method: "PATCH",
      path: `${SUPER_ADMIN_BASE}/schools/:id/features/:code`,
      auth: "SUPER_ADMIN",
      description: "Update individual school feature",
    },
    BULK_UPDATE: {
      method: "PATCH",
      path: `${SUPER_ADMIN_BASE}/schools/:id/features/bulk`,
      auth: "SUPER_ADMIN",
      description: "Update multiple school features",
    },
    RESET: {
      method: "DELETE",
      path: `${SUPER_ADMIN_BASE}/schools/:id/features/:code`,
      auth: "SUPER_ADMIN",
      description: "Restore default feature access",
    },
  },
  // ========================================
  // 3. AUTHENTICATED SCHOOL FEATURE ACCESS
  // ========================================
  SCHOOL_ACCESS: {
    GET: {
      method: "GET",
      path: `${AUTH_BASE}/features`,
      auth: "SCHOOL_USER",
      description: "Get effective authenticated school features",
    },
  },
} as const;
// ==========================================
// FLAT ENDPOINT REGISTRY
// ==========================================
export const FEATURE_ENDPOINTS = [
  FEATURE_API.PRODUCT_FEATURES.LIST,
  FEATURE_API.SCHOOL_FEATURES.LIST,
  FEATURE_API.SCHOOL_FEATURES.BULK_UPDATE,
  FEATURE_API.SCHOOL_FEATURES.UPDATE,
  FEATURE_API.SCHOOL_FEATURES.RESET,
  FEATURE_API.SCHOOL_ACCESS.GET,
] as const;
// ==========================================
// API TYPES
// ==========================================
export type FeatureEndpoint =
  typeof FEATURE_ENDPOINTS[number];
export type FeatureHttpMethod =
  FeatureEndpoint["method"];
export type FeatureAuthType =
  FeatureEndpoint["auth"];