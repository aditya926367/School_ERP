import { logoutSuperAdmin } from "../../../../../api/super-admin/auth.api";
// src/layouts/superAdminHeader.tsx

import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Menu,
  ChevronDown,
  CircleUserRound,
  ShieldCheck,
  LogOut,
} from "lucide-react";

type Props = {
  onMenuClick?: () => void;
  sidebarOpen?: boolean;
};

export default function SuperAdminHeader({
  onMenuClick,
  sidebarOpen,
}: Props) {
  const navigate = useNavigate();

  const [openMenu, setOpenMenu] = useState(false);

  // Super Admin Logout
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

  return (
    <>
      {/* Close dropdown when clicking outside */}
      {openMenu && (
        <div
          className="fixed inset-0 z-[40]"
          onClick={() => setOpenMenu(false)}
        />
      )}

      {/* Super Admin Header */}
      <header className="fixed left-0 right-0 top-0 z-[50] h-[72px] border-b border-gray-200 bg-white">

        <div className="flex h-full items-center justify-between gap-2 px-3 sm:px-5 lg:pr-8">

          {/* LEFT SIDE */}
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">

            {/* Mobile Sidebar Toggle */}
            <button
              type="button"
              onClick={onMenuClick}
              className="shrink-0 rounded-lg p-2 text-[#2a2a63] hover:bg-gray-100"
              aria-label="Toggle sidebar" aria-expanded={sidebarOpen} aria-controls="super-admin-sidebar"
            >
              <Menu size={24} />
            </button>

            {/* Company Logo */}
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[#27348b]/10">

              <ShieldCheck
                size={27}
                className="text-[#27348b]"
              />

            </div>

            {/* Company Branding */}
            <div className="min-w-0 leading-tight">

              <h1 className="truncate text-[14px] font-semibold tracking-wide text-[#27348b] sm:text-[18px]">
                ADEE TECH CONSULTANCY LLP
              </h1>

              <p className="hidden text-[11px] tracking-wider text-gray-500 sm:block">
                ERP MANAGEMENT PORTAL
              </p>

            </div>

          </div>

          {/* RIGHT SIDE */}
          <div className="flex shrink-0 items-center gap-3">

            {/* Super Admin Profile */}
            <div className="relative">

              <button
                type="button"
                onClick={() => setOpenMenu((prev) => !prev)}
                className="flex items-center gap-2 rounded-lg p-2 text-[15px] font-bold text-[#2a2a63] transition hover:bg-gray-50"
                aria-label="Super Admin menu"
                aria-expanded={openMenu}
              >

                <CircleUserRound size={25} />

                <span className="hidden sm:inline">
                  Super Admin
                </span>

                <ChevronDown
                  size={16}
                  className={`transition-transform ${
                    openMenu ? "rotate-180" : ""
                  }`}
                />

              </button>

              {/* Profile Dropdown */}
              {openMenu && (
                <div className="absolute right-0 top-full z-[60] mt-2 w-[220px] rounded-lg border border-gray-200 bg-white shadow-lg">

                  {/* Profile Information */}
                  <div className="border-b border-gray-200 px-4 py-3">

                    <p className="text-sm font-semibold text-[#27348b]">
                      Super Admin
                    </p>

                    <p className="mt-1 text-xs text-gray-500">
                      Platform Administrator
                    </p>

                  </div>

                  {/* Logout */}
                  <button
                    type="button"
                    onClick={logout}
                    className="flex w-full items-center gap-3 px-4 py-3 text-left text-sm font-medium text-red-600 transition hover:bg-red-50"
                  >
                    <LogOut size={17} />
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