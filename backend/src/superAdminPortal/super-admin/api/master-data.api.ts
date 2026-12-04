const BASE = "/api/super-admin/master-data";
export const MASTER_DATA_API = {
  LIST: {
    method: "GET",
    path: BASE,
  },
  GET_BY_CODE: {
    method: "GET",
    path: `${BASE}/:code`,
  },
} as const;