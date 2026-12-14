// Shown instead of a page the signed-in role may not open (no admin or other
// role's layout is mounted behind it).
import { ShieldAlert } from "lucide-react";
import { Link } from "react-router-dom";

export default function AccessDenied({ homePath }: { homePath: string }) {
  return (
    <div role="alert" className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <ShieldAlert className="mx-auto mb-3 text-[#27348b]" size={36} />
        <p className="text-sm font-semibold text-slate-500">403</p>
        <h1 className="mt-1 text-xl font-bold text-slate-900">You do not have access to this page</h1>
        <p className="mt-2 text-sm text-slate-500">
          This page belongs to another role. Use your own dashboard instead.
        </p>
        <Link
          to={homePath}
          replace
          className="mt-6 inline-flex rounded-lg bg-[#27348b] px-5 py-2 text-sm font-semibold text-white hover:bg-[#1f2a73]"
        >
          Go to my dashboard
        </Link>
      </div>
    </div>
  );
}
