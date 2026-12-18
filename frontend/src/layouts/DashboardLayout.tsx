import SubNav from "./SubNav";
import { transportMenu } from "../pages/transport/tabs";


import { useEffect, useMemo, useState } from "react";
import type { ElementType } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import MainHeader from "./mainHeader";
import SuperAdminHeader from "./superAdminHeader";
import { schoolLogout } from "../utils/schoolAuth";
import { Tag,
  ShoppingCart,
  Upload,
  RefreshCw,

  LayoutDashboard,
  School,
  GraduationCap,
  Users,
  UserRound,
  CalendarDays,
  BookOpen,
  ClipboardCheck,
  WalletCards,
  Award,
  Megaphone,
  BarChart3,
  Settings,
  ShieldCheck,
  Bell,
  ChevronDown,
  ChevronRight,
  LogOut,
  FileText,
  BookMarked,
  Clock3,
  Receipt,
  CircleDollarSign,
  MessageSquare,
  ClipboardList,
  CalendarCheck,
  NotebookTabs,
  Pencil,
  IdCard,
} from "lucide-react";

type UserRole =
  | "admin"
  | "teacher"
  | "student"
  | "parent"
  | "library"
  | "accountant"
  |"super-admin";

type MenuItem = {
  label: string;
  path: string;
  icon: ElementType;
};

type MenuGroup = {
  title: string;
  items: MenuItem[];
};

const roleMenus: Record<UserRole, MenuGroup[]> = {

"super-admin": [
  {
    title: "Client Management",
    items: [
      {
        label: "Organizations",
        path: "/super-admin/organizations",
        icon: Users,
      },
      {
        label: "Schools",
        path: "/super-admin/schools",
        icon: School,
      },
      {
        label: "Create School",
        path: "/super-admin/schools/create",
        icon: School,
      },
      {
        label: "School Admins",
        path: "/super-admin/school-admins",
        icon: ShieldCheck,
      },
    ],
  },

  {
    title: "Subscription Management",
    items: [
      {
        label: "Subscription Plans",
        path: "/super-admin/subscription-plans",
        icon: ClipboardList,
      },
      {
        label: "Subscriptions",
        path: "/super-admin/subscriptions",
        icon: ClipboardCheck,
      },
      {
        label: "Payments",
        path: "/super-admin/payments",
        icon: WalletCards,
      },
      {
        label: "Renewals",
        path: "/super-admin/renewals",
        icon: RefreshCw,
      },
    ],
  },

  {
    title: "Reports & Support",
    items: [
      {
        label: "Reports",
        path: "/super-admin/reports",
        icon: BarChart3,
      },
      {
        label: "Support",
        path: "/super-admin/support",
        icon: MessageSquare,
      },
    ],
  },

  {
    title: "Administration",
    items: [
      {
        label: "Audit Logs",
        path: "/super-admin/audit-logs",
        icon: FileText,
      },
      {
        label: "Settings",
        path: "/super-admin/settings",
        icon: Settings,
      },
    ],
  },
],
  admin: [
    {
      title: "School Management",
      items: [
        { label: "School Profile", path: "/admin/school-profile", icon: School },
        { label: "Academic Years", path: "/admin/academic-years", icon: CalendarDays },
        { label: "Classes & Sections", path: "/admin/classes-sections", icon: GraduationCap },
        { label: "Subjects", path: "/admin/subjects", icon: BookOpen },
        { label: "Calendar", path: "/admin/holidays-calendar", icon: CalendarCheck },
      ],
    },
    {
      title: "Academics",
      items: [
        { label: "Class-Subject-Teacher", path: "/admin/class-subject-teacher", icon: Users },
        { label: "Add Teacher", path: "/addTeachers", icon: GraduationCap },
        { label: "Add Staff", path: "/admin/add-staff", icon: IdCard },
        { label: "Timetable", path: "/admin/timetable", icon: Clock3 },
        { label: "Exams", path: "/admin/exams", icon: ClipboardList },
        { label: "Marks & Grades", path: "/admin/marks-grades", icon: NotebookTabs },
        { label: "Results", path: "/admin/results", icon: FileText },
        { label: "Academic Reports", path: "/admin/academic-reports", icon: BarChart3 },
      ],
    },
    {
      title: "Students",
      items: [
        { label: "Admissions", path: "/admin/admissions", icon: UserRound },
        { label: "Students", path: "/admin/students", icon: Users },
        { label: "Parents", path: "/admin/parents", icon: UserRound },
        { label: "Documents", path: "/admin/student-documents", icon: FileText },
      ],
    },
    {
      title: "Attendance",
      items: [
        { label: "Student Attendance", path: "/admin/student-attendance", icon: ClipboardCheck },
        { label: "Staff Attendance", path: "/admin/staff-attendance", icon: CalendarCheck },
        { label: "Attendance Reports", path: "/admin/attendance-reports", icon: BarChart3 },
      ],
    },
    {
      title: "Fees & Finance",
      items: [
        { label: "Fee Structure", path: "/feeStructure", icon: WalletCards },
        { label: "Fee Collection", path: "/feeCollection", icon: CircleDollarSign },
        { label: "Receipts", path: "/receipts", icon: Receipt },
        { label: "Pending Dues", path: "/pendingdues", icon: WalletCards },
        { label: "Daybook Report", path: "/daybookReport", icon: BookMarked },
        { label: "Finance Reports", path: "/financeReports", icon: BarChart3 },
        // The admin approves the expenses the accountant submits
        { label: "Expense Management", path: "/expenseManagement", icon: Receipt },
        // Only the admin can set salaries and approve the payroll the accountant submits
        { label: "Salary Structure", path: "/salaryStructure", icon: WalletCards },
        { label: "Monthly Payroll", path: "/monthlyPayroll", icon: CalendarDays },
      ],
    },
    {
      // Buses, daily running + fuel, bus expenses (bus-wise per day / month),
      // bus routes and which student travels on which bus
      title: "Transport",
      items: transportMenu,
    },
    {
      title: "Certificates & Awards",
      items: [
        { label: "Certificate Dashboard", path: "/certificateDashboard", icon: LayoutDashboard },
        { label: "Create Certificate", path: "/createCertificate", icon: Award },
        { label: "Manage Certificates", path: "/manageCertificates", icon: FileText },
        { label: "Bulk Certificate", path: "/bulkCertificate", icon: ClipboardList },
        { label: "Individual Certificate", path: "/individualCertificate", icon: UserRound },
        { label: "Awards", path: "/awards", icon: Award },
        { label: "Transfer Certificate", path: "/transferCertificate", icon: FileText },
        { label: "Character Certificate", path: "/characterCertificate", icon: ShieldCheck },
        { label: "Lock/Unlock Certificate", path: "/lockUnlockCertificate", icon: Settings },
      ],
    },
    {
      title: "Communication",
      items: [
        { label: "Announcements", path: "/announcements", icon: Megaphone },
        { label: "Notices", path: "/notices", icon: FileText },
        { label: "Messages", path: "/messages", icon: MessageSquare },
      ],
    },
    {
      title: "Administration",
      items: [
        { label: "Users", path: "/admin/users", icon: Users },
        { label: "Roles & Permissions", path: "/admin/roles-permissions", icon: ShieldCheck },
        { label: "Notification Templates", path: "/admin/notifications", icon: Bell },
        { label: "System Settings", path: "/admin/systemSetting", icon: Settings },
        { label: "Audit Log", path: "/admin/audit-log", icon: ClipboardList },
      ],
    },
  ],

  // certificate: [
  //   {
  //     title: "Certificate Management",
  //     items: [
  //       { label: "Create Certificate", path: "/createCertificate", icon: Award },
  //       { label: "Manage Certificates", path: "/manageCertificates", icon: FileText },
  //       { label: "Bulk Certificate", path: "/bulkCertificate", icon: ClipboardList },
  //       { label: "Individual Certificate", path: "/individualCertificate", icon: UserRound },
  //       { label: "Awards", path: "/awards", icon: Award },
  //       { label: "Transfer Certificate", path: "/transferCertificate", icon: FileText },
  //       { label: "Character Certificate", path: "/characterCertificate", icon: ShieldCheck },
  //       { label: "Lock/Unlock Certificate", path: "/lockUnlockCertificate", icon: Settings },
  //     ],
  //   },
  // ],

  teacher: [
    {
      title: "My Teaching",
      items: [
        { label: "My Classes", path: "/teacher/classes", icon: GraduationCap },
        { label: "My Students", path: "/teacher/students", icon: Users },
        { label: "Timetable", path: "/teacher/timetable", icon: Clock3 },
      ],
    },
    {
      title: "Attendance",
      items: [
        { label: "Mark Attendance", path: "/teacher/mark-attendance", icon: ClipboardCheck },
        { label: "Attendance History", path: "/teacher/attendance-history", icon: CalendarCheck },
      ],
    },
    {
      title: "Academics",
      items: [
        { label: "Homework", path: "/teacher/homework", icon: BookOpen },
        { label: "Enter Marks", path: "/teacher/enter-marks", icon: NotebookTabs },
        { label: "Results", path: "/teacher/results", icon: FileText },
      ],
    },
    {
      title: "Communication",
      items: [
        { label: "Announcements", path: "/teacher/announcements", icon: Megaphone },
        { label: "Messages", path: "/teacher/messages", icon: MessageSquare },
      ],
    },
  ],

  student: [
    {
      title: "My Academics",
      items: [
        { label: "My Classes", path: "/student/classes", icon: GraduationCap },
        { label: "My Timetable", path: "/student/timetable", icon: Clock3 },
        { label: "My Homework", path: "/student/homework", icon: BookOpen },
      ],
    },
    {
      title: "Attendance",
      items: [
        { label: "My Attendance", path: "/student/attendance", icon: ClipboardCheck },
      ],
    },
    {
      title: "Exams & Results",
      items: [
        { label: "Exams", path: "/student/exams", icon: ClipboardList },
        { label: "My Results", path: "/student/results", icon: FileText },
      ],
    },
    {
      title: "Fees & Library",
      items: [
        { label: "Fee Details", path: "/student/fee-details", icon: WalletCards },
        { label: "Payment History", path: "/student/payment-history", icon: Receipt },
        { label: "My Library", path: "/student/library", icon: BookOpen },
      ],
    },
    {
      title: "Communication",
      items: [
        { label: "Announcements", path: "/student/announcements", icon: Megaphone },
        { label: "Messages", path: "/student/MyMessages", icon: MessageSquare },
      ],
    },
  ],

  parent: [
    {
      title: "My Children",
      items: [{ label: "Children", path: "/parent/children", icon: Users }],
    },
    {
      title: "Academics",
      items: [
        { label: "Timetable", path: "/parent/timetable", icon: Clock3 },
        { label: "Homework", path: "/parent/homework", icon: BookOpen },
        { label: "Results", path: "/parent/results", icon: FileText },
      ],
    },
    {
      title: "Attendance",
      items: [
        { label: "Attendance", path: "/parent/attendance", icon: ClipboardCheck },
      ],
    },
    {
      title: "Fees & Payments",
      items: [
        { label: "Fee Details", path: "/parent/fee-details", icon: WalletCards },
        { label: "Payment History", path: "/parent/payment-history", icon: Receipt },
      ],
    },
    {
      title: "Communication",
      items: [
        { label: "Announcements", path: "/parent/announcements", icon: Megaphone },
        { label: "Messages", path: "/parent/messages", icon: MessageSquare },
      ],
    },
  ],

  library: [
    {
      title: "Library Management",
      items: [
        { label: "Library Setup", path: "/librarySetup", icon: Pencil },
        { label: "Category Master", path: "/categoryMaster", icon: NotebookTabs },
        { label: "Issue and Return", path: "/issueBooks", icon: BookMarked },
        { label: "Library Members", path: "/members", icon: IdCard },
        { label: "Fines", path: "/fines", icon: WalletCards },
        { label: "Stock Verification", path: "/stockVerification", icon: ClipboardCheck },
        { label: "Reports", path: "/libraryReports", icon: BarChart3 },
      ],
    },
    {
      title: "Books",
      items: [
        { label: "Book Master", path: "/bookMaster", icon: BookOpen },
        { label: "Order Book", path: "/orderBooks", icon: ShoppingCart },
        { label: "Import BookMaster", path: "/importBookMaster", icon: Upload },
        { label: "Change Book Status", path: "/changeBookStatus", icon: RefreshCw },
        { label: "Book Labels", path: "/barcodeGenerator", icon: Tag },
        { label: "Author List", path: "/authorList", icon: Users },
      ],
    },
    {
      title: "Communication",
      items: [
        { label: "Messages", path: "/library/messages", icon: MessageSquare },
      ],
    },
  ],

  accountant: [
    {
      title: "Fees Management",
      items: [
        { label: "Fee Structure", path: "/feeStructure", icon: ClipboardList },
        { label: "Fee Collection", path: "/feeCollection", icon: CircleDollarSign },
        { label: "Receipts", path: "/receipts", icon: Receipt },
        { label: "Pending Dues", path: "/pendingdues", icon: Clock3 },
        { label: "Student Fee-Bill", path: "/studentFeeBill", icon: FileText },
        { label: "Fee Challan", path: "/feeChallan", icon: Receipt },
      ],
    },
    {
      title: "Reports",
      items: [
        { label: "Daybook Report", path: "/daybookReport", icon: BookMarked },
        { label: "Finance Reports", path: "/financeReports", icon: BarChart3 },
        { label: "Expense Management", path: "/expenseManagement", icon: Receipt },
        { label: "MIS Status", path: "/misStatus", icon: BarChart3 },
        { label: "Monthly Projection", path: "/monthlyProjection", icon: CalendarDays },
        { label: "Reconciliation", path: "/reconciliation", icon: ClipboardCheck },
        { label: "Fee Logs", path: "/feeLogs", icon: ClipboardList },
      ],
    },
    {
      title: "Transport",
      // Bus daily km + fuel, bus expenses with receipts, bus-wise report, routes (view)
      items: transportMenu,
    },
    {
      title: "Payroll",
      items: [
        { label: "Salary Structure", path: "/salaryStructure", icon: WalletCards },
        { label: "Monthly Payroll", path: "/monthlyPayroll", icon: CalendarDays },
        { label: "Salary Payments", path: "/salaryPayments", icon: CircleDollarSign },
        { label: "Payslips", path: "/payslips", icon: Receipt },
      ],
    },
    {
      title: "Communication",
      items: [
        { label: "Messages", path: "/accountant/messages", icon: MessageSquare },
      ],
    },
  ],


};

const roleInfo: Record<UserRole, { name: string; title: string; initials: string }> = {
  "super-admin": {
    name: "Super Admin",
    title: "Platform Administrator",
    initials: "SA",
  },
  admin: { name: "Admin", title: "Administrator", initials: "A" },
  accountant: { name: "Accountant", title: "Fees Management", initials: "AC" },
  teacher: { name: "Teacher", title: "Teacher", initials: "T" },
  student: { name: "Student", title: "Student", initials: "S" },
  parent: { name: "Parent", title: "Parent", initials: "P" },
  library: { name: "Librarian", title: "Library Management", initials: "L" },

};

const dashboardPaths: Record<UserRole, string> = {
  admin: "/admindashboard",
  teacher: "/teacherdashboard",
  student: "/studentdashboard",
  parent: "/parentdashboard",
  library: "/librarydashboard",

  accountant: "/accountantDashboard",
   "super-admin": "/super-admin/dashboard",
};

const certificatePaths = [
  "/certificateDashboard",
  "/createCertificate",
  "/manageCertificates",
  "/bulkCertificate",
  "/individualCertificate",
  "/awards",
  "/transferCertificate",
  "/characterCertificate",
  "/lockUnlockCertificate",
];

const libraryPaths = [
  "/libraryDashboard",
  "/librarydashboard",
  "/books",
  "/librarySetup",
  "/stockVerification",
  "/issueReturn",
  "/libraryReports",
  "/authorList",
  "/categoryMaster",
  "/importBookMaster",
  "/changeBookStatus",
  "/barcodeGenerator",
  "/acquireBook",
  // Library pages opened from the Library menu.
  "/members",
  "/fines",
  "/bookMaster",
  "/issueBooks",
  "/orderBooks",
  "/OrderBooks",
];

// Pages that only the accountant uses (the admin menu does not have these).
// Written in lower case because the path is compared in lower case.
// Fee Collection, Receipts etc. are NOT here because the admin opens them too.
const accountantPaths = [
  "/accountantdashboard",
  "/studentfeebill",
  "/feechallan",
  "/reconciliation",
  "/misstatus",
  "/monthlyprojection",
  "/feelogs",
  "/salarystructure",
  "/monthlypayroll",
  "/salarypayments",
  "/payslips",
];

export default function DashboardLayout() {
  const location = useLocation();
  const navigate = useNavigate();

  // Open by default on desktop, closed on mobile
  const [sidebarOpen, setSidebarOpen] = useState(
    () => window.innerWidth >= 1024
  );

  const toggleSidebar = () => setSidebarOpen((prev) => !prev);

  // Only auto-close after clicking a link on mobile
  const closeOnMobile = () => {
    if (window.innerWidth < 1024) setSidebarOpen(false);
  };

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");

    const handleChange = (e: MediaQueryListEvent) => {
      // desktop -> open, mobile -> closed
      setSidebarOpen(e.matches);
    };

    mq.addEventListener("change", handleChange);
    return () => mq.removeEventListener("change", handleChange);
  }, []);

  const storedRole = localStorage.getItem("role") as UserRole | null;

  const currentRole: UserRole = (() => {
  const path = location.pathname;
  const lowerPath = path.toLowerCase();
  if (
  lowerPath === "/super-admin" ||
  lowerPath.startsWith("/super-admin/")
) {
  return "super-admin";
}

  // An admin opening an accountant page keeps the admin menu
  if (storedRole === "accountant" || (storedRole !== "admin" && accountantPaths.includes(lowerPath))) {
    return "accountant";
  }

  if (path === "/studentdashboard" || path.startsWith("/student/")) {
    return "student";
  }

  if (path === "/teacherdashboard" || path.startsWith("/teacher/")) {
    return "teacher";
  }

  if (path === "/parentdashboard" || path.startsWith("/parent/")) {
    return "parent";
  }

  if (path === "/admindashboard" || path.startsWith("/admin/")) {
    return "admin";
  }

  // All certificate pages use the Admin sidebar.
  if (certificatePaths.includes(path)) {
    return "admin";
  }

  if (libraryPaths.includes(path) || path.startsWith("/library/")) {
    return "library";
  }

  return storedRole && roleMenus[storedRole] ? storedRole : "admin";
})();


// Colourful theme: signed-in admin on admin pages (library pages resolve to
// the "library" view above, so they keep their own look)
const adminTheme = currentRole === "admin" && storedRole === "admin";

  const currentMenuGroups = roleMenus[currentRole] ?? roleMenus.admin;
  const [menuChoice, setMenuChoice] = useState<{ key: string; title: string | null }>();
  const pageKey = currentRole + ":" + location.key;
  const currentPath = location.pathname.toLowerCase().replace(/\/$/, "");
  const activeGroup = currentMenuGroups.find(group =>
    group.items.some(item => item.path.toLowerCase() === currentPath)
  );
  const erp = adminTheme || currentRole === "accountant";
  const currentItem = activeGroup?.items.find(item => item.path.toLowerCase() === currentPath);
  const finance = erp && (currentPath === "/accountantdashboard" ||
    roleMenus.accountant.some(group => ["Fees Management", "Reports"].includes(group.title)
      && group.items.some(item => item.path.toLowerCase() === currentPath)));
  const openGroup = menuChoice?.key === pageKey ? menuChoice.title : activeGroup?.title;

  // Real name of the logged-in user (saved at login); the role's title stays
  const user = useMemo(() => {
    const base = roleInfo[currentRole];
    let name: string;
    try {
      name = String(JSON.parse(localStorage.getItem("logged_in_user") || "{}").name ?? "").trim();
    } catch {
      name = "";
    }
    if (!name) return base;
    const initials = name
      .split(/\s+/)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .slice(0, 2)
      .join("");
    return { ...base, name, initials: initials || base.initials };
  }, [currentRole]);

  const toggleGroup = (title: string) => {
    setMenuChoice({ key: pageKey, title: openGroup === title ? null : title });
  };

  // const handleLogout = () => {
  //   localStorage.removeItem("role");
  //   localStorage.removeItem("username");
  //   localStorage.removeItem("token");
  //   navigate("/");
  // };

  const handleLogout = async () => {
  await schoolLogout();

  navigate(
    currentRole === "super-admin"
      ? "/super-admin/login"
      : "/",
    { replace: true }
  );
};

  // Compare in lower case so /accountantDashboard and /accountantdashboard both match
  const isDashboardActive =
    location.pathname.toLowerCase() === dashboardPaths[currentRole].toLowerCase();

  return (
    <div
      data-erp={erp || undefined}
      data-palette={erp ? "indigo" : undefined}
      data-overview={adminTheme && isDashboardActive ? "school" : undefined}
      className="min-h-screen bg-slate-50 text-slate-800 print:min-h-0 print:bg-white"
    >
      {/* Header - hamburger toggles the sidebar (open <-> close) */}
      <div className="print:hidden">

  {currentRole === "super-admin" ? (

    <SuperAdminHeader onMenuClick={toggleSidebar} />

  ) : (

    <MainHeader onMenuClick={toggleSidebar} expanded={erp ? sidebarOpen : undefined} item={erp ? currentItem : undefined} />

  )}

</div>
      {/* Mobile overlay: tap outside to close */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 lg:hidden print:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`
          fixed left-0 top-[72px] bottom-0 z-40 flex w-[270px] flex-col print:hidden
          bg-[#27348b] text-white shadow-xl
          transition-transform duration-300
          ${sidebarOpen ? "translate-x-0" : "-translate-x-full"}
        `}
      >
        {/* Profile card */}
        <div className="flex items-center gap-2 border-b border-white/10 px-4 py-5">
          <div className="flex-1 rounded-xl bg-white/10 p-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white font-bold text-[#27348b]">
                {user.initials}
              </div>

              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{user.name}</p>
                <p className="text-xs text-blue-200">{user.title}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Navigation */}
        <nav className="mt-5 min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-5">
          {/* Dashboard */}
          <NavLink
            to={dashboardPaths[currentRole]}
            onClick={closeOnMobile}
            className={`
              mb-4 flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium
              transition
              ${
                isDashboardActive
                  ? "bg-white text-[#27348b] shadow-sm"
                  : "text-blue-100 hover:bg-white/10 hover:text-white"
              }
            `}
          >
            <LayoutDashboard size={19} />
            <span>Dashboard</span>
          </NavLink>

          {currentMenuGroups.map((group) => {
            const GroupIcon = group.items[0]?.icon ?? LayoutDashboard;
            const isOpen = openGroup === group.title;

            return (
              <div key={group.title} className="mb-4">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  data-active={group === activeGroup || undefined}
                  data-no-hover={erp || undefined}
                  onClick={() => toggleGroup(group.title)}
                  className="mb-1 flex w-full items-center justify-between px-3 py-2 text-[11px] font-semibold uppercase tracking-wider text-blue-300"
                >
                  <span className="flex items-center gap-2">{erp && <GroupIcon size={16} />}{group.title}</span>

                  {isOpen ? (
                    <ChevronDown size={14} />
                  ) : (
                    <ChevronRight size={14} />
                  )}
                </button>

                {isOpen && (
                  <div className="space-y-1">
                    {group.items.map((item) => {
                      const Icon = item.icon;

                      return (
                        <NavLink
                          key={item.path}
                          to={item.path}
                            end={
    currentRole === "super-admin" &&
    item.path === "/super-admin/schools"
  }
                          onClick={closeOnMobile}
                          className={({ isActive }) => `
                            flex items-center gap-3 rounded-lg px-3 py-2.5
                            text-sm transition
                            ${
                              isActive
                                ? "bg-white/15 text-white font-medium"
                                : "text-blue-100 hover:bg-white/10 hover:text-white"
                            }
                          `}
                        >
                          <Icon size={18} />
                          <span className="truncate">{item.label}</span>
                        </NavLink>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        {/* Bottom */}
        <div className="border-t border-white/10 p-3">
          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-blue-100 transition hover:bg-red-500/20 hover:text-white"
          >
            <LogOut size={18} />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* MAIN CONTENT */}
      <main
        data-finance={finance || undefined}
        className={`min-h-screen pt-[72px] transition-all duration-300 print:ml-0 print:min-h-0 print:pt-0 ${
          sidebarOpen ? (erp ? "lg:ml-[232px]" : "lg:ml-[270px]") : "lg:ml-0"
        }`}
      >
        {erp && activeGroup && <SubNav {...activeGroup} />}
        <div
          // Admin pages get colourful cards and buttons (admin: classes, see
          // index.css); library pages and every other role keep their own look.
          data-theme={adminTheme ? "admin" : undefined}
          className="min-h-[calc(100vh-72px)] bg-gray-100 p-5 lg:px-[clamp(16px,1.5vw,24px)] lg:pt-3 lg:pb-6 print:min-h-0 print:bg-white print:p-0"
        >
          <div className="dashboard-content mx-auto max-w-[1500px]">
            <Outlet />
          </div>
        </div>
      </main>
    </div>
  );
}
