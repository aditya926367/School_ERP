import { useState } from "react";
import { ShieldCheck } from "lucide-react";

export default function SuperAdminLogin() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");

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
          onSubmit={(e) => e.preventDefault()}
        >
          <div>
            <label className="block font-medium text-[#27348B] mb-2">
              User ID / Email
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

          <button
            type="submit"
            className="w-full bg-[#27348B] text-white rounded-md py-3 font-semibold hover:bg-blue-900 transition"
          >
            Login
          </button>
        </form>

        <p className="text-center text-sm text-gray-500 mt-8">
          Authorized company personnel only
        </p>

      </div>
    </div>
  );
}