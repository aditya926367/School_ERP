// Auto logout after inactivity, using the time the user chose in Settings
// (saved on the server: user_preferences.session_timeout_mins). Activity in
// any open tab of the app counts, shared through a BroadcastChannel (nothing
// is written to browser storage).
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ACCOUNT_PREFERENCES_CHANGED, getMyAccount } from "../../api/common/accountApi";
import { schoolLogout, SCHOOL_SESSION_CHANGED } from "./schoolAuth";

const CHECK_EVERY_MS = 15_000;
const ACTIVITY_EVENTS = ["pointerdown", "keydown", "wheel", "touchstart", "mousemove", "scroll"] as const;

export function useIdleLogout() {
  const navigate = useNavigate();
  const [timeoutMins, setTimeoutMins] = useState<number | null>(null);
  const lastActivity = useRef(0);

  // Load the setting, and again when it is changed in Settings or the user changes
  useEffect(() => {
    let controller = new AbortController();
    const load = () => {
      controller.abort();
      controller = new AbortController();
      const { signal } = controller;
      getMyAccount(signal).then(
        (account) => { if (!signal.aborted) setTimeoutMins(account.preferences.session_timeout_mins); },
        () => { /* keep the current setting */ },
      );
    };
    load();
    window.addEventListener(ACCOUNT_PREFERENCES_CHANGED, load);
    window.addEventListener(SCHOOL_SESSION_CHANGED, load);
    return () => {
      controller.abort();
      window.removeEventListener(ACCOUNT_PREFERENCES_CHANGED, load);
      window.removeEventListener(SCHOOL_SESSION_CHANGED, load);
    };
  }, []);

  useEffect(() => {
    if (!timeoutMins) return;
    const limit = timeoutMins * 60_000;
    lastActivity.current = Date.now();

    const channel = typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel("erp-activity");
    let lastBroadcast = 0;

    const onActivity = () => {
      const now = Date.now();
      lastActivity.current = now;
      // Tell other tabs, at most every few seconds
      if (channel && now - lastBroadcast > 5_000) {
        lastBroadcast = now;
        channel.postMessage(now);
      }
    };
    if (channel) {
      channel.onmessage = (event) => {
        if (typeof event.data === "number") lastActivity.current = Math.max(lastActivity.current, event.data);
      };
    }

    ACTIVITY_EVENTS.forEach((name) => window.addEventListener(name, onActivity, { passive: true }));

    let loggingOut = false;
    const timer = window.setInterval(() => {
      if (loggingOut || Date.now() - lastActivity.current < limit) return;
      loggingOut = true;
      void schoolLogout().finally(() => navigate("/", { replace: true }));
    }, CHECK_EVERY_MS);

    return () => {
      window.clearInterval(timer);
      ACTIVITY_EVENTS.forEach((name) => window.removeEventListener(name, onActivity));
      channel?.close();
    };
  }, [timeoutMins, navigate]);
}
