import { Navigate } from "react-router-dom";
import {
  getSuperAdminProfile,
  SuperAdminApiError,
  SUPER_ADMIN_SESSION_EXPIRED,
} from "../api/auth.api";
import { Suspense as SASuspense } from "react";
import { useEffect, useState } from "react";
import { Outlet } from "react-router-dom";
import SuperAdminSidebar from "../components/common/SuperAdminSidebar";
import SuperAdminHeader from "../components/common/SuperAdminHeader";
function SuperAdminLayoutContent() {
  // Desktop: open by default.
  // Mobile: closed by default.
  const [sidebarOpen, setSidebarOpen] = useState(
    () => window.innerWidth >= 1024
  );
  function toggleSidebar() {
    setSidebarOpen(previous => !previous);
  }
  function closeOnMobile() {
    if (window.innerWidth < 1024) {
      setSidebarOpen(false);
    }
  }
  useEffect(() => {
    const mediaQuery = window.matchMedia(
      "(min-width: 1024px)"
    );
    function handleChange(event: MediaQueryListEvent) {
      setSidebarOpen(event.matches);
    }
    mediaQuery.addEventListener(
      "change",
      handleChange
    );
    return () => {
      mediaQuery.removeEventListener(
        "change",
        handleChange
      );
    };
  }, []);
  useEffect(() => {
    function handleEscape(event: KeyboardEvent) {
      if (
        event.key === "Escape" &&
        window.innerWidth < 1024
      ) {
        setSidebarOpen(false);
      }
    }
    document.addEventListener(
      "keydown",
      handleEscape
    );
    return () => {
      document.removeEventListener(
        "keydown",
        handleEscape
      );
    };
  }, []);
  return (
    <div className="min-h-screen bg-slate-50
      text-slate-800 print:min-h-0 print:bg-white">
      {/* Fixed header */}
      <div className="print:hidden">
        <SuperAdminHeader
          onMenuClick={toggleSidebar}
          sidebarOpen={sidebarOpen}
        />
      </div>
      {/* Mobile overlay */}
      {sidebarOpen && (
        <button
          type="button"
          aria-label="Close sidebar"
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-30
            bg-black/40 lg:hidden print:hidden"
        />
      )}
      {/* Sidebar */}
      <SuperAdminSidebar
        open={sidebarOpen}
        onNavigate={closeOnMobile}
      />
      {/* Main content */}
      <main
        id="super-admin-content"
        className={`
          min-h-screen pt-[72px]
          transition-all duration-300
          print:ml-0 print:min-h-0 print:pt-0
          ${sidebarOpen
            ? "lg:ml-[270px]"
            : "lg:ml-0"}
        `}
      >
        <div className="min-h-[calc(100vh-72px)]
          bg-gray-100 p-5 lg:p-8
          print:min-h-0 print:bg-white print:p-0">
          <div className="mx-auto max-w-[1500px]">
            <SASuspense
  fallback={
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-[280px] items-center justify-center"
    >
      <div className="flex flex-col items-center gap-3">
        <div
          className="h-8 w-8 animate-spin rounded-full
            border-4 border-gray-200 border-t-[#27348b]"
        />
        <p className="text-sm text-gray-500">
          Loading page...
        </p>
      </div>
    </div>
  }
>
  <Outlet />
</SASuspense>
          </div>
        </div>
      </main>
    </div>
  );
}
export default function SuperAdminLayout() {
  const [status, setStatus] = useState<
    "loading" | "authenticated" | "unauthorized" | "error"
  >("loading");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    let checking = false;
    let expired = false;
    function invalidateSession() {
      expired = true;
      if (active) {
        setStatus("unauthorized");
      }
    }
    async function verifySession() {
      if (!active || checking || expired) return;
      checking = true;
      try {
        await getSuperAdminProfile(controller.signal);
        if (active && !expired) {
          setStatus("authenticated");
        }
      } catch (error) {
        if (!active || expired) return;
        if (
          error instanceof SuperAdminApiError &&
          error.status === 401
        ) {
          invalidateSession();
        } else {
          setStatus("error");
        }
      } finally {
        checking = false;
      }
    }
    window.addEventListener(
      SUPER_ADMIN_SESSION_EXPIRED,
      invalidateSession
    );
    window.addEventListener(
      "focus",
      verifySession
    );
    const timer = window.setInterval(
      verifySession,
      60000
    );
    void verifySession();
    return () => {
      active = false;
      controller.abort();
      window.clearInterval(timer);
      window.removeEventListener(
        SUPER_ADMIN_SESSION_EXPIRED,
        invalidateSession
      );
      window.removeEventListener(
        "focus",
        verifySession
      );
    };
  }, [attempt]);
  if (status === "unauthorized") {
    return (
      <Navigate
        to="/super-admin/login"
        replace
      />
    );
  }
  if (status === "loading") {
    return (
      <div
        role="status"
        className="flex min-h-screen items-center justify-center text-gray-500"
      >
        Verifying session...
      </div>
    );
  }
  if (status === "error") {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4">
        <p role="alert">
          Unable to verify your session.
        </p>
        <button
          type="button"
          onClick={() => {
            setStatus("loading");
            setAttempt(value => value + 1);
          }}
          className="rounded-lg bg-[#27348b] px-5 py-2 text-white"
        >
          Retry
        </button>
      </div>
    );
  }
  return <SuperAdminLayoutContent />;
}