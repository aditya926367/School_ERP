// src/pages/common/changePassword.tsx
// Any signed-in user changes their own password (POST /api/auth/account/password).
// The server checks the current password; other devices are signed out,
// this one stays signed in.
import { useState } from "react";
import { Link } from "react-router-dom";
import { changeMyPassword, MIN_PASSWORD_LENGTH } from "../../../api/accountApi";
import { useMyAccount } from "./useMyAccount";
import { AccountHeader } from "./AccountHeader";

const labelStyle =
  "mb-2 block text-[13px] font-semibold uppercase tracking-wide text-gray-500";

const inputStyle =
  "h-[46px] w-full rounded-xl border border-gray-300 bg-white px-4 pr-16 text-[15px] text-gray-900 outline-none focus:border-[#27348b] focus:ring-2 focus:ring-[#27348b]/15";

function PasswordField({
  id,
  label,
  value,
  onChange,
  autoComplete,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: string;
}) {
  const [show, setShow] = useState(false);

  return (
    <div>
      <label htmlFor={id} className={labelStyle}>{label}</label>
      <div className="relative">
        <input
          id={id}
          type={show ? "text" : "password"}
          value={value}
          autoComplete={autoComplete}
          onChange={(e) => onChange(e.target.value)}
          className={inputStyle}
        />
        <button
          type="button"
          onClick={() => setShow(!show)}
          aria-label={show ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          className="absolute right-4 top-1/2 -translate-y-1/2 text-[13px] font-semibold text-[#27348b]"
        >
          {show ? "Hide" : "Show"}
        </button>
      </div>
    </div>
  );
}

const byteLength = (text: string) => new TextEncoder().encode(text).length;

export default function ChangePassword() {
  const account = useMyAccount();

  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [saving, setSaving] = useState(false);

  // Same rules as the server
  const rules = [
    { text: `At least ${MIN_PASSWORD_LENGTH} characters`, ok: next.length >= MIN_PASSWORD_LENGTH && byteLength(next) <= 72 },
    { text: "Different from current password", ok: next.length > 0 && next !== current },
    { text: "Both new passwords match", ok: confirm.length > 0 && next === confirm },
  ];

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setSuccess("");

    if (!current || !next || !confirm) {
      setError("Please fill in all fields.");
      return;
    }
    if (byteLength(next) > 72) {
      setError("New password is too long.");
      return;
    }
    if (next.length < MIN_PASSWORD_LENGTH) {
      setError(`New password must contain at least ${MIN_PASSWORD_LENGTH} characters.`);
      return;
    }
    if (next !== confirm) {
      setError("New password and confirm password do not match.");
      return;
    }
    if (next === current) {
      setError("New password must be different from the current one.");
      return;
    }

    setError("");
    setSaving(true);
    try {
      const result = await changeMyPassword(current, next);
      const others = result.other_sessions_signed_out;
      setSuccess(
        others > 0
          ? `Password changed. You were signed out on ${others} other device${others === 1 ? "" : "s"}.`
          : "Password changed successfully."
      );
      setCurrent("");
      setNext("");
      setConfirm("");
      account.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not change the password.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-xl">
      <h1 className="text-[32px] font-bold leading-tight text-gray-900">
        Change Password
      </h1>
      <p className="mb-6 mt-1 text-[17px] text-gray-500">
        Keep your account secure with a strong password
      </p>

      <AccountHeader account={account} />

      <form onSubmit={submit} className="rounded-2xl bg-white p-6 shadow-sm">
        <h2 className="mb-5 text-[20px] font-bold text-gray-900">Update Password</h2>

        <div className="space-y-5">
          {error && (
            <div role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-[14px] font-medium text-red-700">
              {error}
            </div>
          )}
          {success && (
            <div role="status" className="rounded-xl bg-green-50 px-4 py-3 text-[14px] font-medium text-green-700">
              {success}
            </div>
          )}

          <PasswordField
            id="current-password"
            label="Current Password"
            value={current}
            onChange={setCurrent}
            autoComplete="current-password"
          />
          <PasswordField
            id="new-password"
            label="New Password"
            value={next}
            onChange={setNext}
            autoComplete="new-password"
          />

          <div className="flex flex-wrap gap-2">
            {rules.map((r) => (
              <span
                key={r.text}
                className={`rounded-full px-3 py-1 text-[13px] font-medium ${
                  r.ok
                    ? "bg-[#27348b] text-white"
                    : "border border-gray-200 bg-white text-gray-500"
                }`}
              >
                {r.text}
              </span>
            ))}
          </div>

          <PasswordField
            id="confirm-password"
            label="Confirm New Password"
            value={confirm}
            onChange={setConfirm}
            autoComplete="new-password"
          />

          <p className="text-[13px] text-gray-500">
            After the change you stay signed in here; any other device where you are signed in will be signed out.
          </p>

          <button
            type="submit"
            disabled={saving}
            className="h-[46px] w-full rounded-xl bg-[#27348b] text-[15px] font-semibold text-white hover:bg-[#1f2a73] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving ? "Updating…" : "Update Password"}
          </button>

          <p className="text-center text-[13px]">
            <Link to="/myProfile" className="font-semibold text-[#27348b] hover:underline">Back to My Profile</Link>
          </p>
        </div>
      </form>
    </div>
  );
}
