// src/config/api.ts
// One place for the backend address. Set VITE_API_BASE_URL in .env
// (for example https://erp.example.com/api). Without it, development uses
// the local backend and production builds use /api on the same host.

const trimSlash = (value: string) => value.replace(/\/+$/, "");

export const API_BASE_URL = trimSlash(
  import.meta.env.VITE_API_BASE_URL ||
    (import.meta.env.DEV ? "http://localhost:5000/api" : "/api")
);

// Super admin portal API. Defaults to <API_BASE_URL>/super-admin.
export const SUPER_ADMIN_API_BASE_URL = trimSlash(
  import.meta.env.VITE_SUPER_ADMIN_API_URL || `${API_BASE_URL}/super-admin`
);
