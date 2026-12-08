// src/utils/currentUser.ts
// One place that knows who is logged in and what role they have.
// MyProfile, ChangePassword and Settings all read from here.

export type UserRole =
  | "admin"
  | "teacher"
  | "student"
  | "parent"
  | "library"
  | "certificate"
  | "accountant";

type RoleDefaults = {
  name: string;
  title: string;
  email: string;
  phone: string;
  extraLabel: string; // one extra read-only detail that fits the role
  extraValue: string;
};

// Default details per role (this is the fake data, change it freely)
const roleDefaults: Record<UserRole, RoleDefaults> = {
  admin: {
    name: "",
    title: "Administrator",
    email: "",
    phone: "",
    extraLabel: "Access Level",
    extraValue: "",
  },
  teacher: {
    name: "",
    title: "Teacher",
    email: "",
    phone: "",
    extraLabel: "Department",
    extraValue: "",
  },
  student: {
    name: "",
    title: "Student",
    email: "",
    phone: "",
    extraLabel: "Class",
    extraValue: "",
  },
  parent: {
    name: "",
    title: "Parent",
    email: "",
    phone: "",
    extraLabel: "Child",
    extraValue: "",
  },
  library: {
    name: "",
    title: "Library Management",
    email: "",
    phone: "",
    extraLabel: "Section",
    extraValue: "",
  },
  certificate: {
    name: "",
    title: "Certificate Management",
    email: "",
    phone: "",
    extraLabel: "Section",
    extraValue: "",
  },
  accountant: {
  name: "",
  title: "Fees Management",
  email: "",
  phone: "",
  extraLabel: "Section",
  extraValue: "",
},
};

// Same sources the header uses: "logged_in_user" (JSON) first, then "role"
export function getUserRole(): UserRole {
  let role = "";
  try {
    const user = JSON.parse(localStorage.getItem("logged_in_user") || "{}");
    role = user.role || "";
  } catch {
    // broken JSON: ignore and use the next source
  }
  if (!role) role = localStorage.getItem("role") || "";

  return role in roleDefaults ? (role as UserRole) : "admin";
}

export function getCurrentUser() {
  const role = getUserRole();
  const defaults = roleDefaults[role];

  // If login saved real name / email / phone, those win over the defaults
  let saved: { name?: string; email?: string; phone?: string } = {};
  try {
    saved = JSON.parse(localStorage.getItem("logged_in_user") || "{}");
  } catch {
    // ignore
  }

  return {
    role,
    // name: saved.name || localStorage.getItem("username") || defaults.name,
        name: saved.name || defaults.name,
    title: defaults.title,
    email: saved.email || defaults.email,
    phone: saved.phone || defaults.phone,
    campus: "",
    extraLabel: defaults.extraLabel,
    extraValue: defaults.extraValue,
  };
}

// Small helpers to remember each role's edits (profile / settings) after refresh
export function loadSaved<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? { ...fallback, ...JSON.parse(raw) } : fallback;
  } catch {
    return fallback;
  }
}

export function saveValue(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // storage full or blocked: ignore
  }
}