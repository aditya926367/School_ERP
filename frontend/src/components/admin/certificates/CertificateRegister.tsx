// Every issued certificate: search, view, print, lock drafts and revoke.
// mode="lock" opens on drafts (the Lock / Unlock page); certificates cannot be unlocked once locked.

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, Search, Lock, Ban, Printer, Eye, X, FileCheck2, FilePen, FileX2, Files } from "lucide-react";
import DotsLoader from "../../common/DotsLoader";
import Pagination from "../../common/Pagination";
import { CERTIFICATE_TYPES, getCertificates, lockCertificate, revokeCertificate } from "../../../../api/admin/certificateApi";
import type { CertificateList, CertificateStatus, CertificateType, IssuedCertificate } from "../../../../api/admin/certificateApi";
import { errorText, formatDate, inputClass, printCertificate } from "./utils";

const statusStyle: Record<string, string> = {
  draft: "bg-amber-50 text-amber-700",
  issued: "bg-emerald-50 text-emerald-700",
  revoked: "bg-red-50 text-red-700",
};

export default function CertificateRegister({ mode = "manage" }: { mode?: "manage" | "lock" }) {
  const navigate = useNavigate();
  const [data, setData] = useState<CertificateList | null>(null);
  const [loadedKey, setLoadedKey] = useState("");
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [status, setStatus] = useState<"" | CertificateStatus>(mode === "lock" ? "draft" : "");
  const [type, setType] = useState<"" | CertificateType>("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const [viewing, setViewing] = useState<IssuedCertificate | null>(null);
  const [revoking, setRevoking] = useState<IssuedCertificate | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const reload = useCallback(() => setReloadKey((k) => k + 1), []);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);

  // Loading until the answer for these exact filters arrives
  const requestKey = JSON.stringify([debounced, status, type, page, pageSize, reloadKey]);
  const loading = loadedKey !== requestKey;

  useEffect(() => {
    let cancelled = false;
    getCertificates({ search: debounced || undefined, status: status || undefined, certificate_type: type || undefined, page, limit: pageSize })
      .then((d) => {
        if (!cancelled) {
          setData(d);
          setError("");
        }
      })
      .catch((err) => !cancelled && setError(errorText(err, "Could not load certificates")))
      .finally(() => !cancelled && setLoadedKey(requestKey));
    return () => {
      cancelled = true;
    };
  }, [debounced, status, type, page, pageSize, reloadKey, requestKey]);

  async function lock(cert: IssuedCertificate) {
    if (!window.confirm(`Lock certificate ${cert.certificate_no}? It becomes final and cannot be unlocked.`)) return;
    setBusyId(cert.id);
    setError("");
    try {
      await lockCertificate(cert.id);
      setViewing(null);
      reload();
    } catch (err) {
      setError(errorText(err, "Could not lock the certificate"));
    } finally {
      setBusyId(null);
    }
  }

  const summary = data?.summary;
  const records = data?.records ?? [];
  const totalPages = Math.max(1, data?.pagination.totalPages ?? 1);

  return (
    <div className="min-h-screen space-y-6 bg-slate-50 p-4 sm:p-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
        <div>
          <h1 className="text-2xl font-bold bg-gradient-to-r from-indigo-700 via-violet-600 to-fuchsia-600 bg-clip-text text-transparent">{mode === "lock" ? "Lock Certificates" : "Manage Certificates"}</h1>
          <p className="mt-1 text-sm text-slate-500">
            {mode === "lock"
              ? "Lock draft certificates to make them final. Locked certificates cannot be unlocked; revoke one if it was issued by mistake."
              : "Every certificate issued to students, with its status."}
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate("/individualCertificate")}
          className="inline-flex items-center gap-2 self-start rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 shadow-md shadow-indigo-500/20 px-4 py-2.5 text-sm font-medium text-white"
        >
          <Plus size={16} /> Issue certificate
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Tile label="Total" value={summary?.total ?? 0} icon={<Files size={20} />} tone="bg-indigo-50 text-indigo-700" />
        <Tile label="Drafts (unlocked)" value={summary?.draft_count ?? 0} icon={<FilePen size={20} />} tone="bg-amber-50 text-amber-700" />
        <Tile label="Issued (locked)" value={summary?.issued_count ?? 0} icon={<FileCheck2 size={20} />} tone="bg-emerald-50 text-emerald-700" />
        <Tile label="Revoked" value={summary?.revoked_count ?? 0} icon={<FileX2 size={20} />} tone="bg-red-50 text-red-700" />
      </div>

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="grid grid-cols-1 gap-3 border-b border-slate-200 p-4 sm:grid-cols-[2fr_1fr_1fr_auto]">
          <label className="relative">
            <Search size={16} className="absolute left-3 top-3 text-slate-400" />
            <input
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              placeholder="Search student or certificate no."
              className={`${inputClass} pl-9`}
            />
          </label>
          <select value={status} onChange={(e) => { setStatus(e.target.value as "" | CertificateStatus); setPage(1); }} className={inputClass}>
            <option value="">All statuses</option>
            <option value="draft">Draft</option>
            <option value="issued">Issued (locked)</option>
            <option value="revoked">Revoked</option>
          </select>
          <select value={type} onChange={(e) => { setType(e.target.value as "" | CertificateType); setPage(1); }} className={inputClass}>
            <option value="">All types</option>
            {CERTIFICATE_TYPES.map((t) => (
              <option key={t.value} value={t.value}>{t.label}</option>
            ))}
          </select>
          <div className="flex items-center">{loading && <DotsLoader size="sm" />}</div>
        </div>

        {error && <p role="alert" className="m-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}

        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="bg-gray-50 text-xs uppercase text-gray-500">
              <tr>
                <th className="px-4 py-3 font-semibold">Certificate</th>
                <th className="px-4 py-3 font-semibold">Student</th>
                <th className="px-4 py-3 font-semibold">Type</th>
                <th className="px-4 py-3 font-semibold">Issued</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {records.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-900">{c.display_title}</p>
                    <p className="font-mono text-xs text-slate-500">{c.certificate_no}</p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="capitalize text-slate-800">{c.student_name}</p>
                    <p className="text-xs text-slate-500">{c.admission_no}</p>
                  </td>
                  <td className="px-4 py-3 capitalize text-slate-600">{c.display_type}</td>
                  <td className="px-4 py-3 text-slate-600">
                    {formatDate(c.issue_date)}
                    {c.issued_by_name && <span className="block text-xs text-slate-400">by {c.issued_by_name}</span>}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${statusStyle[c.status] ?? ""}`}>{c.status}</span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1">
                      <IconButton title="View" onClick={() => setViewing(c)}><Eye size={16} /></IconButton>
                      <IconButton title="Print" onClick={() => printCertificate(c)} disabled={c.status === "revoked"}><Printer size={16} /></IconButton>
                      {c.status === "draft" && (
                        <IconButton title="Lock (make final)" onClick={() => lock(c)} disabled={busyId === c.id}><Lock size={16} /></IconButton>
                      )}
                      {c.status !== "revoked" && (
                        <IconButton title="Revoke" onClick={() => setRevoking(c)} danger><Ban size={16} /></IconButton>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {!loading && records.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-sm text-slate-500">No certificates match these filters.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <Pagination
          currentPage={Math.min(page, totalPages)}
          totalPages={totalPages}
          totalItems={data?.pagination.total ?? 0}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={(size) => { setPageSize(size); setPage(1); }}
          pageSizes={[10, 20, 50]}
          itemLabel="certificates"
        />
      </section>

      {viewing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onMouseDown={(e) => e.target === e.currentTarget && setViewing(null)}>
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-white shadow-xl">
            <div className="flex items-start justify-between border-b border-slate-200 p-5">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">{viewing.display_title}</h2>
                <p className="mt-1 text-sm text-slate-500">{viewing.certificate_no} · {viewing.student_name}</p>
              </div>
              <button type="button" onClick={() => setViewing(null)} className="rounded-lg p-2 hover:bg-slate-100" aria-label="Close"><X size={18} /></button>
            </div>
            <div className="space-y-4 p-5">
              <p className="whitespace-pre-line rounded-lg border border-slate-200 p-4 font-serif text-sm leading-7 text-slate-800">{viewing.rendered_body}</p>
              {viewing.remarks && <p className="text-sm text-slate-600"><strong>Remarks:</strong> {viewing.remarks}</p>}
              {viewing.revoked_at && (
                <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
                  Revoked on {formatDate(viewing.revoked_at)}{viewing.revocation_reason ? `: ${viewing.revocation_reason}` : ""}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {revoking && (
        <RevokeDialog
          cert={revoking}
          onClose={() => setRevoking(null)}
          onDone={() => {
            setRevoking(null);
            reload();
          }}
        />
      )}
    </div>
  );
}

function RevokeDialog({ cert, onClose, onDone }: { cert: IssuedCertificate; onClose: () => void; onDone: () => void }) {
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function submit() {
    if (reason.trim().length < 5) return setError("Give a reason of at least 5 characters.");
    setSaving(true);
    setError("");
    try {
      await revokeCertificate(cert.id, reason.trim());
      onDone();
    } catch (err) {
      setError(errorText(err, "Could not revoke the certificate"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-md rounded-xl bg-white shadow-xl">
        <div className="border-b border-slate-200 p-5">
          <h2 className="text-lg font-semibold text-slate-900">Revoke certificate</h2>
          <p className="mt-1 text-sm text-slate-500">{cert.certificate_no} · {cert.student_name}</p>
        </div>
        <div className="space-y-3 p-5">
          <label className="block text-sm font-medium text-slate-700">
            Reason *
            <textarea autoFocus rows={3} maxLength={2000} value={reason} onChange={(e) => setReason(e.target.value)} className={`${inputClass} mt-1`} />
          </label>
          {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        </div>
        <div className="flex justify-end gap-2 border-t border-slate-100 bg-slate-50 p-4">
          <button type="button" onClick={onClose} className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700">Cancel</button>
          <button type="button" onClick={submit} disabled={saving} className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-60">
            {saving ? "Revoking…" : "Revoke"}
          </button>
        </div>
      </div>
    </div>
  );
}

function IconButton({ title, onClick, disabled, danger, children }: { title: string; onClick: () => void; disabled?: boolean; danger?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      disabled={disabled}
      className={`rounded-lg p-2 text-slate-500 disabled:opacity-30 ${danger ? "hover:bg-red-50 hover:text-red-600" : "hover:bg-indigo-50 hover:text-indigo-700"}`}
    >
      {children}
    </button>
  );
}

function Tile({ label, value, icon, tone }: { label: string; value: number; icon: ReactNode; tone: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-slate-500">{label}</p>
        <span className={`rounded-lg p-2.5 ${tone}`}>{icon}</span>
      </div>
      <p className="mt-3 text-2xl font-bold text-slate-900">{value}</p>
    </div>
  );
}
