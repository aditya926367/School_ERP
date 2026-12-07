// src/layouts/SchoolSessionGuard.tsx
// Protects every school dashboard route (admin, teacher, student, ...).
// Same behaviour as the super admin session: the session is checked with the
// server on load, when the window gets focus, and every minute. When it is
// expired or revoked the user is sent back to the login page.

import { useEffect, useState } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import {
  getSchoolProfile,
  SchoolAuthError,
  SCHOOL_SESSION_EXPIRED,
} from "../utils/schoolAuth";

type Status = "loading" | "authenticated" | "unauthorized" | "error";

export default function SchoolSessionGuard() {
  const location = useLocation();
  const [status, setStatus] = useState<Status>("loading");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    let checking = false;
    let expired = false;

    function invalidateSession() {
      expired = true;
      if (active) setStatus("unauthorized");
    }

    async function verifySession() {
      if (!active || checking || expired) return;
      checking = true;

      try {
        await getSchoolProfile(controller.signal);
        if (active && !expired) setStatus("authenticated");
      } catch (error) {
        if (!active || expired) return;

        if (error instanceof SchoolAuthError && error.status === 401) {
          invalidateSession();
        } else if (!(error instanceof DOMException && error.name === "AbortError")) {
          // Keep the user on the page if they were already in; only block first load.
          setStatus((prev) => (prev === "authenticated" ? prev : "error"));
        }
      } finally {
        checking = false;
      }
    }

    window.addEventListener(SCHOOL_SESSION_EXPIRED, invalidateSession);
    window.addEventListener("focus", verifySession);
    const timer = window.setInterval(verifySession, 60000);

    void verifySession();

    return () => {
      active = false;
      controller.abort();
      window.clearInterval(timer);
      window.removeEventListener(SCHOOL_SESSION_EXPIRED, invalidateSession);
      window.removeEventListener("focus", verifySession);
    };
  }, [attempt]);

  if (status === "unauthorized") {
    return <Navigate to="/" replace state={{ from: location.pathname }} />;
  }

  if (status === "loading") {
    return (
      <div role="status" className="flex min-h-screen items-center justify-center text-gray-500">
        Verifying session...
      </div>
    );
  }

  if (status === "error") {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4">
        <p role="alert">Unable to verify your session.</p>
        <button
          type="button"
          onClick={() => {
            setStatus("loading");
            setAttempt((value) => value + 1);
          }}
          className="rounded-lg bg-[#27348b] px-5 py-2 text-white"
        >
          Retry
        </button>
      </div>
    );
  }

  return <Outlet />;
}
