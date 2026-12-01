export const ADMIN_API = {
  SCHOOL_PROFILE: {
    GET: {
      method: "GET",
      path: "/api/admin/school-profile",
    },

    UPDATE: {
      method: "PATCH",
      path: "/api/admin/school-profile",
    },
  },
} as const;