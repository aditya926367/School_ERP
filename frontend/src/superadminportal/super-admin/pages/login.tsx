import type { FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { loginSuperAdmin } from "../../../../api/super-admin/auth.api";
import { useState } from "react";
import { ShieldCheck } from "lucide-react";
import DotsLoader from "../../../components/common/DotsLoader";

export default function SuperAdminLogin() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();
  async function handleLogin(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();
    if (loading) return;
    setLoading(true);
    setError("");
    try {
      await loginSuperAdmin(username, password);
      setPassword("");
      navigate("/super-admin/dashboard", {
        replace: true,
      });
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Unable to sign in"
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-100">
      <div className="w-full max-w-md bg-white rounded-xl shadow-lg p-8">

        <div className="flex flex-col items-center mb-8">
          <ShieldCheck size={48} className="text-[#27348B]" />

          <h1 className="text-2xl font-bold text-[#27348B] mt-4">
            ADEE TECH CONSULTANCY
          </h1>

          <p className="text-gray-500 mt-2">
            Super Admin Portal
          </p>
        </div>

        <form
          className="space-y-5"
          onSubmit={handleLogin}
        >
          <div>
            <label className="block font-medium text-[#27348B] mb-2">
              User ID / Username
            </label>

            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Enter User ID"
              className="w-full border rounded-md px-4 py-3"
              autoComplete="username"
              required
            />
          </div>

          <div>
            <label className="block font-medium text-[#27348B] mb-2">
              Password
            </label>

            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter Password"
              className="w-full border rounded-md px-4 py-3"
              autoComplete="current-password"
              required
            />
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-md bg-red-50 p-3 text-sm text-red-600"
            >
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-[#27348B] text-white rounded-md py-3 font-semibold hover:bg-blue-900 transition"
          >
            {loading ? <DotsLoader size="sm" tone="inherit" label="Signing in..." /> : "Login"}
          </button>
        </form>

        <p className="text-center text-sm text-gray-500 mt-8">
          Authorized company personnel only
        </p>

      </div>
    </div>
  );
}