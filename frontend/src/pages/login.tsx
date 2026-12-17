import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";
import { useNavigate } from "react-router-dom";
import {
  schoolLogin,
  getLastSchoolCode,
  getSchoolProfile,
  pickPrimaryRole,
  schoolLogout,
  DASHBOARD_ROUTES,
} from "../utils/schoolAuth";
import type { UserRole } from "../utils/currentUser";
import DotsLoader from "../components/common/DotsLoader";


const BRAND = "#0f766e"; // teal-700

/* ---------- Left side showcase (pure HTML/CSS, no images) ---------- */
function FeatureChip({ icon, label }: { icon: string; label: string }) {
  return (
    <div className="flex items-center gap-2 rounded-lg bg-white/10 px-3 py-2 text-[12px] text-teal-50 ring-1 ring-white/15 backdrop-blur-sm">
      <span className="text-[15px]" aria-hidden>{icon}</span>
      {label}
    </div>
  );
}

/* ---------- Animated school scene (inline SVG) ---------- */
const sceneCss = `
  .scn * { transform-box: fill-box; }
  .scn-bob1 { animation: scn-bob 2.6s ease-in-out infinite; }
  .scn-bob2 { animation: scn-bob 2.6s ease-in-out infinite 1.3s; }
  .scn-wave { transform-origin: 50% 100%; animation: scn-wave 1.2s ease-in-out infinite; }
  .scn-flag { transform-origin: 0% 50%; animation: scn-flag 1.6s ease-in-out infinite; }
  .scn-sun  { transform-origin: 50% 50%; animation: scn-sun 4s ease-in-out infinite; }
  .scn-cloud1 { animation: scn-drift 14s ease-in-out infinite alternate; }
  .scn-cloud2 { animation: scn-drift 18s ease-in-out infinite alternate-reverse; }
  .scn-blink { transform-origin: 50% 50%; animation: scn-blink 4s infinite; }
  @keyframes scn-bob   { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-5px) } }
  @keyframes scn-wave  { 0%,100% { transform: rotate(-12deg) } 50% { transform: rotate(20deg) } }
  @keyframes scn-flag  { 0%,100% { transform: skewY(0deg) scaleX(1) } 50% { transform: skewY(8deg) scaleX(.85) } }
  @keyframes scn-sun   { 0%,100% { transform: scale(1) } 50% { transform: scale(1.1) } }
  @keyframes scn-drift { from { transform: translateX(-25px) } to { transform: translateX(35px) } }
  @keyframes scn-blink { 0%,92%,100% { transform: scaleY(1) } 96% { transform: scaleY(.1) } }
  @media (prefers-reduced-motion: reduce) { .scn * { animation: none !important; } }
`;

function SchoolScene() {
  return (
    <div className="overflow-hidden rounded-3xl bg-gradient-to-b from-sky-100 to-teal-50 shadow-2xl shadow-black/30 ring-4 ring-white/20">
      <style>{sceneCss}</style>
      <svg viewBox="0 0 440 260" className="scn block h-auto w-full" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Boy and girl students in front of the school">
        {/* sun */}
        <circle className="scn-sun" cx="385" cy="48" r="18" fill="#fcd34d" />
        <circle cx="385" cy="48" r="26" fill="#fcd34d" opacity="0.25" />

        {/* clouds */}
        <g className="scn-cloud1" fill="#fff" opacity="0.95">
          <ellipse cx="70" cy="52" rx="24" ry="9" />
          <ellipse cx="84" cy="45" rx="14" ry="10" />
          <ellipse cx="62" cy="47" rx="10" ry="8" />
        </g>
        <g className="scn-cloud2" fill="#fff" opacity="0.85">
          <ellipse cx="290" cy="34" rx="20" ry="7" />
          <ellipse cx="300" cy="28" rx="11" ry="8" />
        </g>

        {/* ground */}
        <path d="M0 214 Q120 196 220 206 T440 204 V260 H0Z" fill="#6ee7b7" />
        <path d="M0 232 Q140 218 260 228 T440 226 V260 H0Z" fill="#34d399" />
        {/* path to door */}
        <path d="M205 216 L235 216 L262 260 L178 260Z" fill="#fde68a" opacity="0.8" />

        {/* trees */}
        <rect x="101" y="180" width="7" height="34" rx="2" fill="#7c4a2d" />
        <circle cx="104" cy="170" r="19" fill="#22c55e" />
        <circle cx="94" cy="178" r="11" fill="#16a34a" />
        <rect x="332" y="180" width="7" height="34" rx="2" fill="#7c4a2d" />
        <circle cx="335" cy="170" r="19" fill="#22c55e" />
        <circle cx="346" cy="178" r="11" fill="#16a34a" />

        {/* school building */}
        <line x1="220" y1="62" x2="220" y2="26" stroke="#475569" strokeWidth="2" />
        <path className="scn-flag" d="M221 27 L246 33 L221 40Z" fill="#f59e0b" />
        <rect x="140" y="110" width="160" height="106" rx="3" fill="#fff7ed" />
        <rect x="140" y="110" width="160" height="8" fill="#fed7aa" />
        <polygon points="128,113 220,62 312,113" fill="#ef6c4a" />
        <polygon points="146,108 220,70 294,108" fill="#f58a6c" />
        <circle cx="220" cy="94" r="11" fill="#fff" stroke={BRAND} strokeWidth="2.5" />
        <line x1="220" y1="94" x2="220" y2="87" stroke="#334155" strokeWidth="1.6" strokeLinecap="round" />
        <line x1="220" y1="94" x2="225" y2="96" stroke="#334155" strokeWidth="1.6" strokeLinecap="round" />

        {/* windows */}
        {[155, 180, 245, 270].map((x) =>
          [128, 165].map((y) => (
            <g key={`${x}-${y}`}>
              <rect x={x} y={y} width="17" height="19" rx="2" fill="#99f6e4" stroke="#fff" strokeWidth="2" />
              <line x1={x + 8.5} y1={y} x2={x + 8.5} y2={y + 19} stroke="#fff" strokeWidth="1.5" />
            </g>
          )),
        )}

        {/* sign + door */}
        <rect x="197" y="123" width="46" height="14" rx="3" fill={BRAND} />
        <text x="220" y="133" textAnchor="middle" fontSize="8" fontWeight="700" fill="#fff" fontFamily="sans-serif" letterSpacing="1">
          SCHOOL
        </text>
        <path d="M206 216 V170 a14 14 0 0 1 28 0 V216Z" fill={BRAND} />
        <circle cx="228" cy="194" r="1.8" fill="#fcd34d" />
        <rect x="196" y="214" width="48" height="5" rx="1.5" fill="#d6d3d1" />

        {/* ===== boy ===== */}
        <g className="scn-bob1">
          <rect x="40" y="168" width="11" height="24" rx="3" fill="#f59e0b" />
          <rect x="52" y="196" width="7" height="27" rx="2" fill="#1e3a8a" />
          <rect x="62" y="196" width="7" height="27" rx="2" fill="#1e3a8a" />
          <ellipse cx="55" cy="224" rx="6" ry="2.8" fill="#1f2937" />
          <ellipse cx="66" cy="224" rx="6" ry="2.8" fill="#1f2937" />
          <rect x="47" y="164" width="27" height="36" rx="7" fill="#3b82f6" />
          <rect x="45" y="168" width="6" height="25" rx="3" fill="#3b82f6" />
          <circle cx="48" cy="195" r="3.5" fill="#f2c9a5" />
          <g className="scn-wave">
            <rect x="69" y="144" width="6" height="26" rx="3" fill="#3b82f6" />
            <circle cx="72" cy="142" r="4" fill="#f2c9a5" />
          </g>
          <circle cx="60" cy="151" r="12.5" fill="#f2c9a5" />
          <path d="M47.5 150 C47 134 73 134 72.5 150 C67 143 56 142 47.5 150Z" fill="#2b2d4a" />
          <g className="scn-blink">
            <circle cx="55.5" cy="153" r="1.4" fill="#1f2937" />
            <circle cx="64.5" cy="153" r="1.4" fill="#1f2937" />
          </g>
          <path d="M56 158 q4 3.5 8 0" stroke="#9a3412" strokeWidth="1.4" fill="none" strokeLinecap="round" />
        </g>

        {/* ===== girl ===== */}
        <g className="scn-bob2">
          <rect x="366" y="146" width="28" height="30" rx="11" fill="#3b2314" />
          <rect x="374" y="200" width="5" height="23" rx="2" fill="#f2c9a5" />
          <rect x="382" y="200" width="5" height="23" rx="2" fill="#f2c9a5" />
          <ellipse cx="376" cy="224" rx="5.5" ry="2.6" fill="#be185d" />
          <ellipse cx="386" cy="224" rx="5.5" ry="2.6" fill="#be185d" />
          <path d="M370 166 h21 l9 37 h-39z" fill="#ec4899" />
          <rect x="365" y="169" width="5" height="19" rx="2.5" fill="#f2c9a5" />
          <rect x="391" y="169" width="5" height="19" rx="2.5" fill="#f2c9a5" />
          <rect x="369" y="180" width="23" height="6" rx="1" fill="#22d3ee" />
          <rect x="370" y="185" width="21" height="7" rx="1" fill="#fde047" />
          <circle cx="380" cy="153" r="12.5" fill="#f2c9a5" />
          <path d="M367.5 152 C367 136 393 136 392.5 152 C386 146 374 146 367.5 152Z" fill="#3b2314" />
          <circle cx="391" cy="142" r="4" fill="#f59e0b" />
          <circle cx="397" cy="142" r="3" fill="#f59e0b" />
          <g className="scn-blink">
            <circle cx="375.5" cy="155" r="1.4" fill="#1f2937" />
            <circle cx="384.5" cy="155" r="1.4" fill="#1f2937" />
          </g>
          <circle cx="372" cy="159" r="2" fill="#fda4af" opacity="0.7" />
          <circle cx="388" cy="159" r="2" fill="#fda4af" opacity="0.7" />
          <path d="M376.5 160 q3.5 3 7 0" stroke="#9a3412" strokeWidth="1.4" fill="none" strokeLinecap="round" />
        </g>
      </svg>
    </div>
  );
}

function Showcase() {
  return (
    <div className="relative h-full w-full overflow-hidden rounded-[32px] shadow-xl bg-gradient-to-br from-[#042f2e] via-[#0f5e57] to-[#14b8a6]">
      {/* soft glow shapes */}
      <div className="absolute -top-24 -left-24 h-80 w-80 rounded-full bg-teal-300/20 blur-3xl" />
      <div className="absolute -bottom-24 -right-16 h-96 w-96 rounded-full bg-amber-300/20 blur-3xl" />
      {/* subtle diagonal lines */}
      <div
        className="absolute inset-0 opacity-[0.07]"
        style={{
          backgroundImage:
            "repeating-linear-gradient(135deg, #fff 0px, #fff 1px, transparent 1px, transparent 22px)",
        }}
      />

      <div className="relative flex h-full flex-col justify-between px-[9%] py-[8%]">
        {/* headline */}
        <div>
          <span className="inline-block rounded-full bg-amber-400/90 px-3 py-1 text-[10.5px] font-bold uppercase tracking-[0.15em] text-[#042f2e]">
            Smart Campus
          </span>
          <h2 className="mt-4 max-w-[420px] text-[30px] font-extrabold leading-tight text-white">
            Run your entire school from one simple dashboard.
          </h2>
          <p className="mt-3 max-w-[400px] text-[13px] leading-relaxed text-teal-100/90">
            Admissions, attendance, exams, fees and payroll — connected, secure and always up to date.
          </p>
        </div>

        {/* animated school scene */}
        <div className="my-7 max-w-[460px]">
          <SchoolScene />
        </div>

        {/* feature chips */}
        <div className="grid max-w-[440px] grid-cols-2 gap-2.5">
          <FeatureChip icon="🗓️" label="Attendance & Timetable" />
          <FeatureChip icon="📝" label="Exams & Report Cards" />
          <FeatureChip icon="💳" label="Fees & Payroll" />
          <FeatureChip icon="💬" label="Parent Communication" />
        </div>
      </div>
    </div>
  );
}

/* ---------- School emblem (approximation) ---------- */
function Emblem() {
  return (
   
      <div className="w-9 h-10 border border-gray-300 rounded flex items-center justify-center">
      <span className="text-[8px] text-gray-500 text-center">
        SCHOOL LOGO
      </span>
    </div>
  );
}

/* ---------- Page ---------- */
export default function AdminLogin() {
  const [schoolCode, setSchoolCode] = useState(getLastSchoolCode);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  // Already logged in (e.g. admin) in this browser? Show who, with "Go to dashboard"
  // and "Log out", but keep the form so another user (e.g. a teacher) can sign in.
  const [current, setCurrent] = useState<{ name: string; role: UserRole } | null>(null);

  useEffect(() => {
    if (!localStorage.getItem("token")) return;

    const controller = new AbortController();
    getSchoolProfile(controller.signal)
      .then((user) => {
        const role = pickPrimaryRole(user.roles);
        if (role) setCurrent({ name: user.fullName || user.username, role });
      })
      .catch(() => {
        // Not logged in (or server down): just show the login form.
      });

    return () => controller.abort();
  }, []);

  async function logoutCurrent() {
    await schoolLogout();
    setCurrent(null);
  }

  // Login with the credentials created by the super admin (users table).
  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");

    if (!schoolCode.trim() || !username.trim() || !password) {
      setError("Please enter school code, username and password.");
      return;
    }

    setLoading(true);
    try {
      // Signing in as someone else: end the current session first
      if (current) await schoolLogout();
      const { role } = await schoolLogin(schoolCode, username, password);
      navigate(DASHBOARD_ROUTES[role], { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed.");
    } finally {
      setLoading(false);
    }
  };


  const inputCls =
    "w-full h-[26px] box-content py-[5px] px-3 text-[13px] text-slate-700 placeholder-slate-400 " +
    "bg-white border border-[#0f766e] rounded-[3px] outline-none " +
    "focus:ring-2 focus:ring-[#99f6e4]";

  return (
    <div
      className="relative min-h-screen w-full overflow-hidden bg-white"
      style={{ fontFamily: "'Open Sans', system-ui, sans-serif" }}
    >
      {/* ===== LEFT PANEL (hidden on small screens) ===== */}
      <div className="hidden lg:block absolute inset-y-4 left-4 w-[calc(50%-2rem)]">
        <Showcase />
      </div>

      {/* ===== RIGHT PANEL ===== */}
      <div className="relative min-h-screen lg:ml-[50%] lg:w-[50%] flex items-center justify-center px-6 py-10">
        <div className="w-full max-w-[290px]">
          {/* school logo */}
          <div className="flex items-center justify-center gap-2">
            <Emblem />
            <div className="leading-tight">
              <div className="text-[17px] font-semibold tracking-wide text-[#3d5a26]">
                YOUR SCHOOL NAME
              </div>
              <div className="text-[10.5px] tracking-[0.12em] text-[#3d5a26] text-center">
               YOUR SCHOOL ADDRESS
              </div>
            </div>
          </div>

          <h1 className="mt-5 text-center text-[19px] font-bold text-[#0f766e]">
            Welcome school erp
          </h1>

          {current && (
            <div className="mt-4 rounded-[3px] border border-teal-200 bg-teal-50 px-3 py-2 text-[12px] text-[#0f766e]">
              <p>
                You are logged in as <span className="font-semibold capitalize">{current.name}</span> ({current.role}).
                Sign in below to switch user.
              </p>
              <div className="mt-2 flex gap-3">
                <button
                  type="button"
                  onClick={() => navigate(DASHBOARD_ROUTES[current.role], { replace: true })}
                  className="font-semibold underline"
                >
                  Go to dashboard
                </button>
                <button type="button" onClick={() => void logoutCurrent()} className="font-semibold underline">
                  Log out
                </button>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6">
            <label htmlFor="schoolCode" className="block mb-1 text-[11px] font-bold text-[#0f766e]">
              School code
            </label>
            <input
              id="schoolCode"
              type="text"
              placeholder="Enter School Code (e.g. SC001)"
              autoComplete="organization"
              value={schoolCode}
              onChange={(e) => setSchoolCode(e.target.value)}
              className={inputCls}
            />

            <label htmlFor="username" className="block mt-3 mb-1 text-[11px] font-bold text-[#0f766e]">
              Username
            </label>
            <input
              id="username"
              type="text"
              placeholder="Enter Username"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className={inputCls}
            />

            <label htmlFor="password" className="block mt-3 mb-1 text-[11px] font-bold text-[#0f766e]">
              Password
            </label>
            <div className="relative">
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                placeholder="Enter Password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={`${inputCls} pr-10`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                aria-pressed={showPassword}
                title={showPassword ? "Hide password" : "Show password"}
                className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 hover:text-[#0f766e] focus:outline-none focus-visible:text-[#0f766e]"
              >
                {showPassword ? (
                  /* eye-off */
                  <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                    <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                    <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
                    <line x1="1" y1="1" x2="23" y2="23" />
                  </svg>
                ) : (
                  /* eye */
                  <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                )}
              </button>
            </div>

            {/* <label htmlFor="year" className="block mt-3 mb-1 text-[11px] font-bold text-[#0f766e]">
              Financial Year
            </label> */}
            {/* <div className="relative">
              <select
                id="year"
                value={year}
                onChange={(e) => setYear(e.target.value)}
                className={`${inputCls} appearance-none h-[26px] pr-8 bg-[#f4f7fe] border-[#0f766e]`}
              >
                <option>2026</option>
                <option>2025</option>
                <option>2024</option>
              </select>
              <svg
                className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 w-3 h-3 text-slate-500"
                viewBox="0 0 12 12"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
              >
                <path d="M2 4l4 4 4-4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div> */}
            {error && (
  <p className="mt-3 text-sm text-red-600">
    {error}
  </p>
)}

            <button
              type="submit"
              disabled={loading}
              className="mt-5 w-full h-[36px] rounded-[3px] bg-[#0f766e] text-white text-[13px] font-semibold hover:bg-[#115e59] transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {loading ? <DotsLoader size="sm" tone="inherit" label="Logging in..." /> : "Login"}
            </button>
          </form>

          <div className="mt-5 text-center">
            <Link to="/forgotPassword" className="text-[11.5px] text-[#0f766e] hover:underline" >
             Forgot password?
            </Link>
         
          </div>

          <div className="mt-5 text-center text-[10.5px] text-slate-600">
            © 2026 All rights reserved . Powered by
            <div className="mt-1 text-[17px] font-bold tracking-tight text-[#0f766e] lowercase">
              Aditech
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}