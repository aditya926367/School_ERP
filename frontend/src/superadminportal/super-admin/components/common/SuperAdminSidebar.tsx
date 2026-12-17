import { logoutSuperAdmin } from "../../../../../api/super-admin/auth.api";
import { useState } from "react";
import {
  NavLink,
  useLocation,
  useNavigate,
} from "react-router-dom";
import {
  LayoutDashboard,
  ChevronDown,
  ChevronRight,
  LogOut,
} from "lucide-react";
import {
  navigationGroups,
  SUPER_ADMIN_BASE,
} from "../../constants/navigation";
interface SuperAdminSidebarProps {
  open: boolean;
  onNavigate: () => void;
}
const dashboardPath = `${SUPER_ADMIN_BASE}/dashboard`;
const menuGroups = navigationGroups.filter(
  group => group.label !== "Workspace"
);
export default function SuperAdminSidebar({
  open,
  onNavigate,
}: SuperAdminSidebarProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const [openGroups, setOpenGroups] = useState<
    Record<string, boolean>
  >(() =>
    Object.fromEntries(
      menuGroups.map(group => [group.label, true])
    )
  );
  function toggleGroup(label: string) {
    setOpenGroups(previous => ({
      ...previous,
      [label]: !previous[label],
    }));
  }
  async function logout() {
    try {
      await logoutSuperAdmin();
      navigate("/super-admin/login", {
        replace: true,
      });
    } catch {
      window.alert(
        "Logout failed. Please try again."
      );
    }
  }
  const dashboardActive =
    location.pathname === dashboardPath ||
    location.pathname === SUPER_ADMIN_BASE;
  return (
    <aside
      id="super-admin-sidebar"
      aria-label="Super Admin sidebar"
      aria-hidden={!open}
      inert={!open}
      className={`
        fixed left-0 top-[72px] bottom-0 z-40
        flex w-[270px] max-w-[85vw] flex-col
        bg-[#27348b] text-white shadow-xl
        transition-transform duration-300
        print:hidden
        ${open
          ? "translate-x-0"
          : "-translate-x-full"}
      `}
    >
      {/* Profile card */}
      <div className="flex items-center gap-2
        border-b border-white/10 px-4 py-5">
        <div className="flex-1 rounded-xl
          bg-white/10 p-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0
              items-center justify-center rounded-full
              bg-white font-bold text-[#27348b]">
              SA
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">
                Super Admin
              </p>
              <p className="text-xs text-blue-200">
                Platform Administrator
              </p>
            </div>
          </div>
        </div>
      </div>
      {/* Navigation */}
      <nav className="mt-5 flex-1
        overflow-y-auto px-3 pb-5">
        {/* Dashboard */}
        <NavLink
          to={dashboardPath}
          end
          onClick={onNavigate}
          className={`
            mb-4 flex items-center gap-3
            rounded-xl px-3 py-3
            text-sm font-medium transition
            ${dashboardActive
              ? "bg-white text-[#27348b] shadow-sm"
              : "text-blue-100 hover:bg-white/10 hover:text-white"}
          `}
        >
          <LayoutDashboard
            size={19}
            className="shrink-0"
          />
          <span>Dashboard</span>
        </NavLink>
        {/* Expandable navigation groups */}
        {menuGroups.map((group, index) => {
          const isOpen = openGroups[group.label];
          const groupId = `super-admin-menu-${index}`;
          return (
            <div key={group.label} className="mb-4">
              <button
                type="button"
                onClick={() => toggleGroup(group.label)}
                aria-expanded={isOpen}
                aria-controls={groupId}
                className="mb-1 flex w-full items-center
                  justify-between gap-2 px-3 py-2
                  text-left text-[11px] font-semibold
                  uppercase tracking-wider text-blue-300"
              >
                <span>{group.label}</span>
                {isOpen ? (
                  <ChevronDown
                    size={14}
                    className="shrink-0"
                  />
                ) : (
                  <ChevronRight
                    size={14}
                    className="shrink-0"
                  />
                )}
              </button>
              <div
                id={groupId}
                hidden={!isOpen}
                className="space-y-1"
              >
                {group.items.map(item => {
                  const Icon = item.icon;
                  const schoolsPath =
                    `${SUPER_ADMIN_BASE}/schools`;
                  const schoolDetailActive =
                    item.path === schoolsPath &&
                    location.pathname.startsWith(
                      `${schoolsPath}/`
                    ) &&
                    location.pathname !==
                      `${schoolsPath}/create`;
                  return (
                    <NavLink
                      key={item.path}
                      to={item.path}
                      end={item.end ?? false}
                      onClick={onNavigate}
                      className={({ isActive }) => `
                        flex items-center gap-3
                        rounded-lg px-3 py-2.5
                        text-sm transition
                        ${isActive || schoolDetailActive
                          ? "bg-white/15 font-medium text-white"
                          : "text-blue-100 hover:bg-white/10 hover:text-white"}
                      `}
                    >
                      <Icon
                        size={18}
                        className="shrink-0"
                        aria-hidden="true"
                      />
                      <span className="truncate">
                        {item.label}
                      </span>
                    </NavLink>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>
      {/* Logout */}
      <div className="border-t border-white/10 p-3">
        <button
          type="button"
          onClick={logout}
          className="flex w-full items-center gap-3
            rounded-lg px-3 py-2.5 text-sm
            text-blue-100 transition
            hover:bg-red-500/20 hover:text-white"
        >
          <LogOut size={18} />
          <span>Logout</span>
        </button>
      </div>
    </aside>
  );
}