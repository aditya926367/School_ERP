const BASE = "/api/super-admin";
export const SUPER_ADMIN_API = {
  AUTH: {
    LOGIN: {
      method: "POST",
      path: `${BASE}/login`,
    },
    LOGOUT: {
      method: "POST",
      path: `${BASE}/logout`,
    },
    PROFILE: {
      method: "GET",
      path: `${BASE}/profile`,
    },
  },
  DASHBOARD: {
    GET: {
      method: "GET",
      path: `${BASE}/dashboard`,
    },
  },
  ORGANIZATIONS: {
    LIST: {
      method: "GET",
      path: `${BASE}/organizations`,
    },
    CREATE: {
      method: "POST",
      path: `${BASE}/organizations`,
    },
    GET_BY_ID: {
      method: "GET",
      path: `${BASE}/organizations/:id`,
    },
    UPDATE: {
      method: "PATCH",
      path: `${BASE}/organizations/:id`,
    },
    UPDATE_STATUS: {
      method: "PATCH",
      path: `${BASE}/organizations/:id/status`,
    },
  },
  SCHOOLS: {
    LIST: {
      method: "GET",
      path: `${BASE}/schools`,
    },
    CREATE: {
      method: "POST",
      path: `${BASE}/schools`,
    },
    GET_BY_ID: {
      method: "GET",
      path: `${BASE}/schools/:id`,
    },
    UPDATE: {
      method: "PATCH",
      path: `${BASE}/schools/:id`,
    },
    UPDATE_STATUS: {
      method: "PATCH",
      path: `${BASE}/schools/:id/status`,
    },
  },
  AUDIT_LOGS: {
    LIST: {
      method: "GET",
      path: `${BASE}/audit-logs`,
    },
  },
} as const;