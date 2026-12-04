const BASE = "/api/super-admin/school-admins";
export const SCHOOL_ADMIN_API = {
  LIST: {
    method: "GET",
    path: BASE,
  },
  CREATE: {
    method: "POST",
    path: BASE,
  },
  GET_BY_ID: {
    method: "GET",
    path: `${BASE}/:id`,
  },
  UPDATE: {
    method: "PATCH",
    path: `${BASE}/:id`,
  },
  UPDATE_STATUS: {
    method: "PATCH",
    path: `${BASE}/:id/status`,
  },
  RESET_PASSWORD: {
    method: "POST",
    path: `${BASE}/:id/reset-password`,
  },
  REVOKE_SESSIONS: {
    method: "POST",
    path: `${BASE}/:id/revoke-sessions`,
  },
} as const;