// src/utils/currentUser.ts
// Dashboard roles. The signed-in user's details are loaded from the server
// (GET /api/auth/account, see api/accountApi.ts), never kept in the browser.

export type UserRole =
  | "admin"
  | "teacher"
  | "student"
  | "parent"
  | "library"
  | "certificate"
  | "accountant";
