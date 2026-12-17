// src/pages/common/settings.tsx
// The signed-in user's own settings, for every role. Everything here is
// saved on the server (GET/PUT /api/auth/account...) and actually applied:
// auto logout runs in the dashboard layout (useIdleLogout).
import { useState } from "react";
import { Link } from "react-router-dom";
import {
  formatDateTime,
  signOutOtherDevices,
  updateMyPreferences,
  SESSION_TIMEOUT_CHOICES,
} from "../../../api/common/accountApi";
import { AccountHeader } from "./AccountHeader";
import { useMyAccount } from "./useMyAccount";

const labelStyle =
  "mb-2 block text-[13px] font-semibold uppercase tracking-wide text-gray-500";

const selectStyle =
  "h-[46px] w-full rounded-xl border border-gray-300 bg-white px-4 text-[15px] text-gray-900 outline-none focus:border-[#27348b] focus:ring-2 focus:ring-[#27348b]/15";

const primaryBtn =
  "h-[44px] rounded-xl bg-[#27348b] px-6 text-[15px] font-semibold text-white hover:bg-[#1f2a73] disabled:cursor-not-allowed disabled:opacity-50";

const secondaryBtn =
  "h-[44px] rounded-xl border border-gray-300 bg-white px-6 text-[15px] font-semibold text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50";

function Card({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <section className="mb-6 rounded-2xl bg-white p-6 shadow-sm">
      <h2 className="text-[20px] font-bold text-gray-900">{title}</h2>
      {subtitle && <p className="mt-1 text-[15px] text-gray-500">{subtitle}</p>}
      <div className="mt-5">{children}</div>
    </section>
  );
}

function Message({ kind, text }: { kind: "ok" | "error"; text: string }) {
  if (!text) return null;
  return (
    <p
      role={kind === "error" ? "alert" : "status"}
      className={`mt-4 rounded-xl px-4 py-3 text-[14px] font-medium ${kind === "error" ? "bg-red-50 text-red-700" : "bg-green-50 text-green-700"}`}
    >
      {text}
    </p>
  );
}

const timeoutLabel = (minutes: number) => (minutes < 60 ? `${minutes} minutes` : `${minutes / 60} hour${minutes === 60 ? "" : "s"}`);

export default function Settings() {
  const account = useMyAccount();
  const user = account.data;

  // "" = never
  const savedTimeout = user?.preferences.session_timeout_mins == null ? "" : String(user.preferences.session_timeout_mins);
  const [timeout, setTimeoutValue] = useState<string | null>(null);
  const shownTimeout = timeout ?? savedTimeout;
  const [savingTimeout, setSavingTimeout] = useState(false);
  const [timeoutMsg, setTimeoutMsg] = useState<{ kind: "ok" | "error"; text: string }>({ kind: "ok", text: "" });

  const [signingOut, setSigningOut] = useState(false);
  const [sessionMsg, setSessionMsg] = useState<{ kind: "ok" | "error"; text: string }>({ kind: "ok", text: "" });

  async function saveTimeout() {
    setSavingTimeout(true);
    setTimeoutMsg({ kind: "ok", text: "" });
    try {
      await updateMyPreferences(shownTimeout === "" ? null : Number(shownTimeout));
      setTimeoutValue(null);
      setTimeoutMsg({ kind: "ok", text: "Auto logout saved." });
      account.reload();
    } catch (err) {
      setTimeoutMsg({ kind: "error", text: err instanceof Error ? err.message : "Could not save the setting." });
    } finally {
      setSavingTimeout(false);
    }
  }

  async function signOutOthers() {
    if (!window.confirm("Sign out of every other device where you are signed in? This device stays signed in.")) return;
    setSigningOut(true);
    setSessionMsg({ kind: "ok", text: "" });
    try {
      const { signed_out } = await signOutOtherDevices();
      setSessionMsg({
        kind: "ok",
        text: signed_out > 0 ? `Signed out of ${signed_out} other device${signed_out === 1 ? "" : "s"}.` : "No other devices were signed in.",
      });
      account.reload();
    } catch (err) {
      setSessionMsg({ kind: "error", text: err instanceof Error ? err.message : "Could not sign out other devices." });
    } finally {
      setSigningOut(false);
    }
  }

  const otherDevices = user ? Math.max(user.active_sessions - 1, 0) : 0;

  return (
    <div className="max-w-3xl">
      <h1 className="text-[32px] font-bold leading-tight text-gray-900">Settings</h1>
      <p className="mb-6 mt-1 text-[17px] text-gray-500">Security and sign-in settings for your account</p>

      <AccountHeader account={account} />

      {user && (
        <>
          <Card title="Password" subtitle="Change your password whenever you want">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="text-[15px] text-gray-700">
                Last changed:{" "}
                <span className="font-semibold text-gray-900">
                  {user.password_changed_at ? formatDateTime(user.password_changed_at) : "Not changed since the account was created"}
                </span>
              </div>
              <Link to="/myProChangePassword" className={`${primaryBtn} inline-flex items-center`}>
                Change Password
              </Link>
            </div>
          </Card>

          <Card title="Auto Logout" subtitle="Sign out automatically when you are inactive in every open tab">
            <div className="flex flex-wrap items-end gap-3">
              <div className="min-w-[220px] flex-1">
                <label htmlFor="auto-logout" className={labelStyle}>Sign me out after</label>
                <select
                  id="auto-logout"
                  value={shownTimeout}
                  onChange={(e) => setTimeoutValue(e.target.value)}
                  className={selectStyle}
                >
                  <option value="">Never</option>
                  {SESSION_TIMEOUT_CHOICES.map((minutes) => (
                    <option key={minutes} value={String(minutes)}>{timeoutLabel(minutes)} of inactivity</option>
                  ))}
                </select>
              </div>
              <button type="button" onClick={() => setTimeoutValue(null)} disabled={shownTimeout === savedTimeout} className={secondaryBtn}>
                Reset
              </button>
              <button type="button" onClick={saveTimeout} disabled={savingTimeout || shownTimeout === savedTimeout} className={primaryBtn}>
                {savingTimeout ? "Saving…" : "Save"}
              </button>
            </div>
            <Message {...timeoutMsg} />
          </Card>

          <Card title="Signed-in Devices" subtitle="Browsers and devices where your account is signed in">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="text-[15px] text-gray-700">
                <div>
                  Active sign-ins: <span className="font-semibold text-gray-900">{user.active_sessions}</span>
                  {" "}(this device{otherDevices > 0 ? ` + ${otherDevices} other${otherDevices === 1 ? "" : "s"}` : " only"})
                </div>
                <div className="mt-1 text-[14px] text-gray-500">Last sign-in: {formatDateTime(user.last_login_at)}</div>
              </div>
              <button type="button" onClick={signOutOthers} disabled={signingOut || otherDevices === 0} className={secondaryBtn}>
                {signingOut ? "Signing out…" : "Sign out other devices"}
              </button>
            </div>
            <Message {...sessionMsg} />
          </Card>
        </>
      )}
    </div>
  );
}
