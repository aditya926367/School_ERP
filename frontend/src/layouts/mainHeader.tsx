// src/layouts/mainHeader.tsx
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { schoolLogout } from "../utils/schoolAuth";
import { useCampusSelection } from "../utils/campusSelection";
import NotificationBell from "./NotificationBell";
import { useIdleLogout } from "../utils/useIdleLogout";
import {
  fetchSchoolLogo,
  getSchoolHeader,
  SCHOOL_PROFILE_UPDATED,
  type SchoolHeaderData,
} from "../../api/schoolProfileApi";

// School name used until the backend answers (saved at login)
function getLoginSchoolName(): string {
  try {
    return JSON.parse(localStorage.getItem("logged_in_user") || "{}").schoolName || "";
  } catch {
    return "";
  }
}

function formatAddress(school: SchoolHeaderData | null): string {
  if (!school) return "";
  return [school.address, school.city, school.state, school.postal_code]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(", ");
}

// Loads name, address and logo from the School Profile saved by the admin.
// Reloads when the admin saves the profile or changes the logo.
function useSchoolHeader() {
  const [school, setSchool] = useState<SchoolHeaderData | null>(null);
  const [logoUrl, setLogoUrl] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let currentUrl: string | null = null;

    async function load() {
      try {
        const data = await getSchoolHeader();
        if (cancelled) return;
        setSchool(data);

        const file = data.has_logo ? await fetchSchoolLogo() : null;
        // Only an image reply is used as the logo (not an error page).
        const blob = file && file.type.startsWith("image/") ? file : null;
        if (cancelled) return;

        const nextUrl = blob ? URL.createObjectURL(blob) : null;
        if (currentUrl) URL.revokeObjectURL(currentUrl);
        currentUrl = nextUrl;
        setLogoUrl(nextUrl);
      } catch (error) {
        // Keep whatever is shown; the header must never break the page.
        console.error("Could not load school name/logo for the header:", error);
      }
    }

    load();
    window.addEventListener(SCHOOL_PROFILE_UPDATED, load);
    return () => {
      cancelled = true;
      window.removeEventListener(SCHOOL_PROFILE_UPDATED, load);
      if (currentUrl) URL.revokeObjectURL(currentUrl);
    };
  }, []);

  return { school, logoUrl };
}

type Props = {
  // Opens the sidebar on small screens. Optional, so the header also works on its own.
  onMenuClick?: () => void;
};

// ---------- Small icons ----------

function MenuIcon() {
  return (
    <svg
      className="h-6 w-6"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
    >
      <path d="M4 6h16M4 12h16M4 18h16" />
    </svg>
  );
}

function ChevronDown({ open = false }: { open?: boolean }) {
  return (
    <svg
      className={`h-3 w-3 transition-transform ${open ? "rotate-180" : ""}`}
      viewBox="0 0 12 12"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
    >
      <path d="M2 4l4 4 4-4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function GridIcon() {
  return (
    <svg
      className="h-[22px] w-[22px] shrink-0 text-[#8fb4ea]"
      viewBox="0 0 22 22"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.2"
    >
      <rect x="2" y="2" width="18" height="18" rx="3" />
      {[6, 11, 16].map((x) =>
        [6, 11, 16].map((y) => (
          <rect
            key={`${x}-${y}`}
            x={x - 1.2}
            y={y - 1.2}
            width="2.4"
            height="2.4"
            rx="0.4"
            fill="currentColor"
            stroke="none"
          />
        ))
      )}
    </svg>
  );
}

function UserIcon() {
  return (
    <svg
      className="h-[24px] w-[24px] shrink-0 text-[#2a2a63]"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
    >
      <circle cx="12" cy="12" r="10.5" />
      <circle cx="12" cy="9.5" r="3.6" fill="currentColor" stroke="none" />
      <path
        d="M5.2 18.6c1.4-2.6 3.8-3.9 6.8-3.9s5.4 1.3 6.8 3.9"
        fill="currentColor"
        stroke="none"
      />
    </svg>
  );
}

// ---------- Campus dropdown (used in two places, so it is a small component) ----------

// Options are the campuses the server allows for this user. A user with one
// campus sees it selected and locked; a user with none sees that stated.
function CampusSelect({
  campus,
  className = "",
}: {
  campus: ReturnType<typeof useCampusSelection>;
  className?: string;
}) {
  const placeholder = campus.loading
    ? "Loading campuses..."
    : campus.error
      ? "Campuses unavailable"
      : "No campus assigned";

  return (
    <select
      value={campus.selected}
      onChange={(e) => campus.select(e.target.value)}
      disabled={!campus.canSwitch}
      aria-label="Campus"
      title={!campus.loading && campus.campuses.length === 1 ? "Your assigned campus" : undefined}
      className={`h-[34px] rounded-[5px] border border-[#2f4bb3] bg-white px-3 text-[14px] text-[#2a2a63] outline-none disabled:cursor-default disabled:opacity-100 ${className}`}
    >
      {campus.campuses.length === 0 && <option value="">{placeholder}</option>}
      {campus.campuses.map((item) => (
        <option key={item.id} value={item.id}>
          {item.name}
        </option>
      ))}
    </select>
  );
}

// ---------- Role based menu (RBAC) ----------
// Each role only sees the applications listed for it.
const roleBasedApps: Record<string, string[]> = {
  admin: [
    "Student Management",
    "Fee Management",
    "Attendance",
    "Exam & Results",
    "Transport",
    "Library",
  ],
  teacher: ["Student Management", "Attendance", "Exam & Results"],
  // Librarians have no Student Management access; students and teachers
  // are found from Library > Members (restricted library lookup).
  library: ["Library"],
  student: ["Attendance", "Exam & Results", "Library"],
  parent: ["Fee Management", "Attendance", "Exam & Results"],
};

// Reads the role saved at login. Supports both ways your app stores it.
function getUserRole(): string {
  try {
    const user = JSON.parse(localStorage.getItem("logged_in_user") || "{}");
    if (user.role) return user.role;
  } catch {
    // ignore broken JSON and fall through
  }
  return localStorage.getItem("role") || "admin";
}

// Applications that have a page to open. Items without an entry here are
// not wired yet and stay as they were.
const applicationRoutes: Record<string, string> = {
  Library: "/librarydashboard",
};

const adminList = ["My Profile", "Change Password", "Settings"];

// ---------- Header ----------

export default function MainHeader({ onMenuClick }: Props) {
  const navigate = useNavigate();
  // Auto logout after the inactivity time chosen in Settings (school users only)
  useIdleLogout();

  const userRole = getUserRole();

  // Applications menu is built from the user's role. Unknown role falls back to admin.
  const applicationList = roleBasedApps[userRole] || roleBasedApps.admin;

  // Label next to the user icon: "Admin", "Teacher", "Library" ...
  const roleLabel = userRole.charAt(0).toUpperCase() + userRole.slice(1);

  const { school, logoUrl } = useSchoolHeader();
  // A stored logo that the browser cannot show falls back to the placeholder
  // instead of a broken-image icon.
  const [brokenLogoUrl, setBrokenLogoUrl] = useState<string | null>(null);
  const logoBroken = logoUrl !== null && logoUrl === brokenLogoUrl;
  const schoolName = school?.name || getLoginSchoolName() || "School";
  const schoolAddress = formatAddress(school);

  // Campuses come from the server for this user; the choice is remembered
  // per account and checked against the server list on every load. Library
  // users don't see it: books are school-wide and members/circulation follow
  // the campus assigned to the user on the server.
  const campus = useCampusSelection();
  const showCampusSwitcher = userRole !== "library";
  const [openMenu, setOpenMenu] = useState("");

  function toggleMenu(name: string) {
    setOpenMenu(openMenu === name ? "" : name);
  }

  function selectOption(option: string) {
    setOpenMenu("");

    if (option === "My Profile") {
      navigate("/myProfile");
    } else if (option === "Change Password") {
      navigate("/myProChangePassword");
    } else if (option === "Settings") {
      navigate("/settings");
    } else if (applicationRoutes[option]) {
      navigate(applicationRoutes[option]);
    }
  }

  async function logout() {
    setOpenMenu("");
    await schoolLogout();
    navigate("/", { replace: true });
  }

  const itemStyle =
    "block w-full px-4 py-2 text-left text-[13px] text-slate-700 hover:bg-[#f4f7fe] hover:text-[#27348b]";

  return (
    <>
      {/* Invisible screen behind the menus: clicking outside closes the menu */}
      {openMenu !== "" && (
        <div className="fixed inset-0 z-[40]" onClick={() => setOpenMenu("")} />
      )}

      {/* ================= HEADER ================= */}
      {/* Fixed at the top. DashboardLayout keeps its sidebar and content below this 72px. */}
      <header className="fixed left-0 right-0 top-0 z-[50] h-[72px] border-b border-gray-200 bg-white">
        <div className="flex h-full items-center justify-between gap-2 px-3 sm:px-5 lg:pr-8">
          {/* LEFT SIDE */}
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            {/* Hamburger: opens the sidebar, visible only below the lg breakpoint */}
            <button
              onClick={onMenuClick}
              className="shrink-0 rounded-lg p-2 text-[#2a2a63] hover:bg-gray-100 lg:hidden"
              aria-label="Open menu"
            >
              <MenuIcon />
            </button>

            {/* Logo from School Profile; placeholder until one is uploaded */}
            {logoUrl && !logoBroken ? (
              <img
                src={logoUrl}
                onError={() => setBrokenLogoUrl(logoUrl)}
                alt={`${schoolName} logo`}
                className="h-[40px] w-auto max-w-[64px] shrink-0 object-contain sm:h-[44px]"
              />
            ) : (
              <div className="flex h-[40px] w-[32px] shrink-0 items-center justify-center rounded border border-gray-300 sm:h-[44px] sm:w-[34px]">
                <span className="text-[8px] text-gray-500">LOGO</span>
              </div>
            )}

            {/* School name: one line on mobile, address hidden on mobile */}
            <div className="min-w-0 leading-[1.1] text-[#3d5a3d]">
              <div
                className="truncate text-[14px] uppercase tracking-wide sm:text-[18px]"
                title={schoolName}
              >
                {schoolName}
              </div>
              {schoolAddress && (
                <div
                  className="hidden truncate text-center text-[11px] uppercase tracking-[0.1em] sm:block"
                  title={schoolAddress}
                >
                  {schoolAddress}
                </div>
              )}
            </div>
          </div>

          {/* RIGHT SIDE */}
          <div className="flex shrink-0 items-center gap-1 sm:gap-3 lg:gap-5">
            {/* Switch Campus: shown in the header on lg screens and bigger */}
            {showCampusSwitcher && (
              <div className="hidden items-center gap-2 lg:flex">
                <label className="text-[14px] text-[#2a2a63]">Switch Campus:</label>
                <CampusSelect
                  campus={campus}
                  className="w-[180px] xl:w-[200px]"
                />
              </div>
            )}

            {/* NOTIFICATIONS: new messages, fee approvals ... for every role */}
            <NotificationBell
              role={userRole}
              open={openMenu === "notifications"}
              onToggle={() => toggleMenu("notifications")}
              onClose={() => setOpenMenu("")}
            />

            {/* APPLICATIONS */}
            <div className="relative">
              <button
                onClick={() => toggleMenu("applications")}
                className="flex items-center gap-2 rounded-lg p-2 text-[15px] font-bold text-[#2a2a63] hover:bg-gray-50"
                aria-label="Applications"
              >
                <GridIcon />
                {/* Text only from the md breakpoint, icon only on mobile */}
                <span className="hidden md:inline">Applications</span>
                <ChevronDown open={openMenu === "applications"} />
              </button>

              {openMenu === "applications" && (
                <div className="absolute right-0 top-full z-[60] mt-2 w-[200px] rounded-[4px] border border-gray-200 bg-white py-1 shadow-lg">
                  {applicationList.map((item) => (
                    <button
                      key={item}
                      onClick={() => selectOption(item)}
                      className={itemStyle}
                    >
                      {item}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* ADMIN */}
            <div className="relative">
              <button
                onClick={() => toggleMenu("admin")}
                className="flex items-center gap-2 rounded-lg p-2 text-[15px] font-bold text-[#2a2a63] hover:bg-gray-50"
                aria-label={`${roleLabel} menu`}
              >
                <UserIcon />
                <span className="hidden sm:inline">{roleLabel}</span>
                <ChevronDown open={openMenu === "admin"} />
              </button>

              {openMenu === "admin" && (
                <div className="absolute right-0 top-full z-[60] mt-2 w-[220px] rounded-[4px] border border-gray-200 bg-white py-1 shadow-lg">
                  {/* Campus switcher inside this menu: only on screens smaller than lg */}
                  {showCampusSwitcher && (
                    <div className="border-b border-gray-200 px-4 py-2 lg:hidden">
                      <label className="mb-1 block text-[11px] font-semibold uppercase text-gray-500">
                        Campus
                      </label>
                      <CampusSelect campus={campus} className="w-full" />
                    </div>
                  )}

                  {adminList.map((item) => (
                    <button
                      key={item}
                      onClick={() => selectOption(item)}
                      className={itemStyle}
                    >
                      {item}
                    </button>
                  ))}

                  <div className="my-1 border-t border-gray-200" />

                  <button onClick={logout} className={`${itemStyle} text-red-600`}>
                    Logout
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>
    </>
  );
}