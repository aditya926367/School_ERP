// Shown for an address that matches no page (instead of a blank screen).
// It mounts no protected layout and loads no data. Signed-in users get a link
// to their own dashboard; everyone else gets the school login.
import { SearchX } from "lucide-react";
import { Link } from "react-router-dom";
import { DASHBOARD_ROUTES, getAccessToken } from "../../utils/schoolAuth";

function homePath(): string {
  const role = localStorage.getItem("role") ?? "";
  const routes = DASHBOARD_ROUTES as Record<string, string>;
  return getAccessToken() && routes[role] ? routes[role] : "/";
}

export default function NotFound() {
  const home = homePath();
  return (
    <div role="alert" className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <SearchX className="mx-auto mb-3 text-[#27348b]" size={36} />
        <p className="text-sm font-semibold text-slate-500">404</p>
        <h1 className="mt-1 text-xl font-bold text-slate-900">Page not found</h1>
        <p className="mt-2 text-sm text-slate-500">This address does not match any page.</p>
        <Link
          to={home}
          replace
          className="mt-6 inline-flex rounded-lg bg-[#27348b] px-5 py-2 text-sm font-semibold text-white hover:bg-[#1f2a73]"
        >
          {home === "/" ? "Go to login" : "Go to my dashboard"}
        </Link>
      </div>
    </div>
  );
}
