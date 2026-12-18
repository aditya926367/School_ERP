// Which signed-in school roles may open each page (checked before any
// layout is drawn, using the roles the server returned for this session).
// This only stops the wrong screens from opening; the backend still checks
// every request. Paths are compared in lower case (the router does too).
//
// Backend role codes: admin, teacher, student, parent, librarian, accountant.
// A user with several roles may open a page if any of their roles is listed.

import { DASHBOARD_ROUTES, pickPrimaryRole } from "./schoolAuth";

type Rule = { roles: readonly string[] | "any"; exact?: string[]; prefix?: string[] };

const ADMIN = ["admin"] as const;
// Same roles as the backend /api/library router
const LIBRARY = ["admin", "librarian"] as const;
// Same roles as the backend /api/accountant router
const FINANCE = ["admin", "accountant"] as const;

const RULES: Rule[] = [
  { roles: ADMIN, exact: ["/admindashboard"], prefix: ["/admin/"] },
  { roles: ["teacher"], exact: ["/teacherdashboard"], prefix: ["/teacher/"] },
  { roles: ["student"], exact: ["/studentdashboard"], prefix: ["/student/"] },
  { roles: ["parent"], exact: ["/parentdashboard"], prefix: ["/parent/"] },
  {
    roles: LIBRARY,
    exact: [
      "/librarydashboard", "/bookmaster", "/members", "/librarymembers", "/issuebooks",
      "/fines", "/authorlist", "/categorymaster", "/importbookmaster", "/changebookstatus",
      "/barcodegenerator", "/stockverification", "/orderbooks", "/libraryreports", "/librarysetup",
      // Messages (backend /api/library/messages)
      "/library/messages",
    ],
  },
  {
    roles: FINANCE,
    exact: [
      "/accountantdashboard", "/feestructure", "/feecollection", "/receipts", "/pendingdues",
      "/financereports", "/feelogs", "/studentfeebill", "/feechallan", "/reconciliation",
      "/misstatus", "/monthlyprojection", "/daybookreport", "/expensemanagement",
      // Transport (backend /api/accountant/transport)
      "/transport",
      // Payroll
      "/salarystructure", "/monthlypayroll", "/salarypayments", "/payslips",
      // Messages (backend /api/accountant/messages)
      "/accountant/messages",
    ],
    // Transport sections: /transport/overview, /transport/routes ...
    prefix: ["/transport/"],
  },
  {
    roles: ADMIN,
    exact: [
      // Certificates & awards
      "/certificatedashboard", "/createcertificate", "/managecertificates", "/bulkcertificate",
      "/individualcertificate", "/awards", "/transfercertificate", "/charactercertificate",
      "/lockunlockcertificate",
      // School communication (admin pages; teachers use /teacher/...)
      "/announcements", "/notices", "/messages",
      // Staff management
      "/addteachers",
    ],
  },
  // Every signed-in school user
  { roles: "any", exact: ["/myprofile", "/myprochangepassword", "/settings"] },
];

function normalise(pathname: string) {
  const lower = pathname.toLowerCase();
  return lower.length > 1 ? lower.replace(/\/+$/, "") : lower;
}

// undefined = the page is not listed here (treated as not allowed)
function ruleFor(pathname: string): Rule | undefined {
  const path = normalise(pathname);
  return RULES.find(
    (rule) =>
      rule.exact?.includes(path) ||
      rule.prefix?.some((prefix) => path.startsWith(prefix))
  );
}

export function isRouteListed(pathname: string) {
  return ruleFor(pathname) !== undefined;
}

export function canOpenRoute(pathname: string, roles: string[]) {
  const rule = ruleFor(pathname);
  if (!rule) return false;
  const mine = roles.map((role) => role.toLowerCase());
  if (rule.roles === "any") return mine.length > 0;
  return rule.roles.some((role) => mine.includes(role));
}

// Where to send the user instead: their own dashboard
export function landingPathFor(roles: string[]) {
  const primary = pickPrimaryRole(roles);
  return primary ? DASHBOARD_ROUTES[primary] : "/";
}
