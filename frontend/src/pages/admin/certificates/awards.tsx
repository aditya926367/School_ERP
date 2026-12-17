// Admin > Certificates > Awards (/api/admin/awards).
// Awards start as drafts, are published to the student and parent portals, and can be archived.

import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Plus, Search, Trophy, Medal, Send, Archive, Pencil, X, Save, FileText } from "lucide-react";
import DotsLoader from "../../../components/common/DotsLoader";
import Pagination from "../../../components/common/Pagination";
import {
  ACHIEVEMENT_LEVELS,
  AWARD_CATEGORIES,
  archiveAward,
  createAward,
  getAwards,
  publishAward,
  updateAward,
} from "../../../../api/admin/awardApi";
import type { AchievementLevel, Award, AwardCategory, AwardList, AwardStatus } from "../../../../api/admin/awardApi";
import type { StudentRecord } from "../../../../api/admin/studentApi";
import { StudentPicker } from "../../../components/admin/certificates/shared";
import { errorText, formatDate, inputClass } from "../../../components/admin/certificates/utils";
import { statCardClass, statChip } from "../../../components/admin/statCardStyles";
import { StatGlow } from "../../../components/admin/StatGlow";

const statusStyle: Record<string, string> = {
  draft: "bg-slate-100 text-slate-700",
  published: "bg-emerald-50 text-emerald-700",
  archived: "bg-zinc-100 text-zinc-500",
};

const label = (list: { value: string; label: string }[], value: string) => list.find((i) => i.value === value)?.label ?? value;

function todayIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export default function Awards() {
  const [data, setData] = useState<AwardList | null>(null);
  const [loadedKey, setLoadedKey] = useState("");
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [category, setCategory] = useState<"" | AwardCategory>("");
  const [status, setStatus] = useState<"" | AwardStatus>("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const [editing, setEditing] = useState<Award | "new" | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const reload = useCallback(() => setReloadKey((k) => k + 1), []);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);

  // Loading until the answer for these exact filters arrives
  const requestKey = JSON.stringify([debounced, category, status, page, pageSize, reloadKey]);
  const loading = loadedKey !== requestKey;

  useEffect(() => {
    let cancelled = false;
    getAwards({ search: debounced || undefined, category: category || undefined, status: status || undefined, page, limit: pageSize })
      .then((d) => {
        if (!cancelled) {
          setData(d);
          setError("");
        }
      })
      .catch((err) => !cancelled && setError(errorText(err, "Could not load awards")))
      .finally(() => !cancelled && setLoadedKey(requestKey));
    return () => {
      cancelled = true;
    };
  }, [debounced, category, status, page, pageSize, reloadKey, requestKey]);

  async function act(award: Award, action: "publish" | "archive") {
    if (action === "archive" && !window.confirm(`Archive "${award.title}"? It will be hidden from the student and parent portals.`)) return;
    setBusyId(award.id);
    setError("");
    try {
      if (action === "publish") await publishAward(award.id);
      else await archiveAward(award.id);
      reload();
    } catch (err) {
      setError(errorText(err, `Could not ${action} the award`));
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
          <h1 className="text-2xl font-bold bg-gradient-to-r from-indigo-700 via-violet-600 to-fuchsia-600 bg-clip-text text-transparent">Awards & Achievements</h1>
          <p className="mt-1 text-sm text-slate-500">Record student achievements and publish them to the student and parent portals.</p>
        </div>
        <button type="button" onClick={() => setEditing("new")} className="inline-flex items-center gap-2 self-start rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 shadow-md shadow-indigo-500/20 px-4 py-2.5 text-sm font-medium text-white">
          <Plus size={16} /> New award
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Tile label="Total awards" value={summary?.total ?? 0} note={`${summary?.draft_count ?? 0} drafts`} icon={<Trophy size={20} />} tone="bg-amber-50 text-amber-700" />
        <Tile label="Published" value={summary?.published_count ?? 0} note={`${summary?.archived_count ?? 0} archived`} icon={<Send size={20} />} tone="bg-emerald-50 text-emerald-700" />
        <Tile label="Academic" value={summary?.academic_count ?? 0} note="Category" icon={<FileText size={20} />} tone="bg-indigo-50 text-indigo-700" />
        <Tile label="Sports & cultural" value={(summary?.sports_count ?? 0) + (summary?.cultural_count ?? 0)} note="Categories" icon={<Medal size={20} />} tone="bg-violet-50 text-violet-700" />
      </div>

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="grid grid-cols-1 gap-3 border-b border-slate-200 p-4 sm:grid-cols-[2fr_1fr_1fr_auto]">
          <label className="relative">
            <Search size={16} className="absolute left-3 top-3 text-slate-400" />
            <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search title, student or admission no." className={`${inputClass} pl-9`} />
          </label>
          <select value={category} onChange={(e) => { setCategory(e.target.value as "" | AwardCategory); setPage(1); }} className={inputClass}>
            <option value="">All categories</option>
            {AWARD_CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>{c.label}</option>
            ))}
          </select>
          <select value={status} onChange={(e) => { setStatus(e.target.value as "" | AwardStatus); setPage(1); }} className={inputClass}>
            <option value="">All statuses</option>
            <option value="draft">Draft</option>
            <option value="published">Published</option>
            <option value="archived">Archived</option>
          </select>
          <div className="flex items-center">{loading && <DotsLoader size="sm" />}</div>
        </div>

        {error && <p role="alert" className="m-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}

        <div className="overflow-x-auto">
          <table className="w-full min-w-[960px] text-left text-sm">
            <thead className="bg-gray-50 text-xs uppercase text-gray-500">
              <tr>
                <th className="px-4 py-3 font-semibold">Award</th>
                <th className="px-4 py-3 font-semibold">Student</th>
                <th className="px-4 py-3 font-semibold">Category / Level</th>
                <th className="px-4 py-3 font-semibold">Date</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {records.map((a) => (
                <tr key={a.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-900">{a.title}</p>
                    {(a.position || a.organized_by) && (
                      <p className="text-xs text-slate-500">{[a.position, a.organized_by].filter(Boolean).join(" · ")}</p>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <p className="capitalize text-slate-800">{a.student_name}</p>
                    <p className="text-xs text-slate-500">
                      {[a.admission_no, a.class_name && `${a.class_name}${a.section_name ? ` ${a.section_name}` : ""}`].filter(Boolean).join(" · ")}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {label(AWARD_CATEGORIES, a.category)}
                    <span className="block text-xs text-slate-400">{label(ACHIEVEMENT_LEVELS, a.achievement_level)}</span>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{formatDate(a.award_date)}</td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${statusStyle[a.status] ?? ""}`}>{a.status}</span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1">
                      {a.status === "draft" && (
                        <>
                          <SmallButton onClick={() => setEditing(a)} icon={<Pencil size={14} />}>Edit</SmallButton>
                          <SmallButton onClick={() => act(a, "publish")} disabled={busyId === a.id} icon={<Send size={14} />} primary>Publish</SmallButton>
                        </>
                      )}
                      {a.status === "published" && (
                        <SmallButton onClick={() => act(a, "archive")} disabled={busyId === a.id} icon={<Archive size={14} />}>Archive</SmallButton>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {!loading && records.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-sm text-slate-500">No awards match these filters.</td>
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
          itemLabel="awards"
        />
      </section>

      {editing && (
        <AwardForm
          award={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            reload();
          }}
        />
      )}
    </div>
  );
}

function AwardForm({ award, onClose, onSaved }: { award: Award | null; onClose: () => void; onSaved: () => void }) {
  const [student, setStudent] = useState<StudentRecord | null>(null);
  const [form, setForm] = useState({
    title: award?.title ?? "",
    category: (award?.category as AwardCategory) ?? "academic",
    achievement_level: (award?.achievement_level as AchievementLevel) ?? "school",
    award_date: award?.award_date?.slice(0, 10) ?? todayIso(),
    position: award?.position ?? "",
    organized_by: award?.organized_by ?? "",
    description: award?.description ?? "",
  });
  const [saving, setSaving] = useState<"" | "draft" | "publish">("");
  const [error, setError] = useState("");

  async function save(e: FormEvent | null, publish: boolean) {
    e?.preventDefault();
    if (!award && !student) return setError("Choose a student.");
    if (!award && !student?.enrollment?.academic_year_id) return setError("This student is not enrolled in a class this year.");
    const fields = {
      title: form.title.trim(),
      category: form.category,
      achievement_level: form.achievement_level,
      award_date: form.award_date,
      position: form.position.trim() || null,
      organized_by: form.organized_by.trim() || null,
      description: form.description.trim() || null,
    };
    setSaving(publish ? "publish" : "draft");
    setError("");
    try {
      const saved = award
        ? await updateAward(award.id, fields)
        : await createAward({ ...fields, student_id: student!.id, academic_year_id: student!.enrollment!.academic_year_id });
      if (publish) await publishAward(saved.id);
      onSaved();
    } catch (err) {
      setError(errorText(err, "Could not save the award"));
    } finally {
      setSaving("");
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <form onSubmit={(e) => save(e, false)} className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-white shadow-xl">
        <div className="flex items-start justify-between border-b border-slate-200 p-5">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">{award ? "Edit award" : "New award"}</h2>
            <p className="mt-1 text-sm text-slate-500">{award ? `${award.student_name}` : "Save as a draft or publish straight away."}</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-2 hover:bg-slate-100" aria-label="Close"><X size={18} /></button>
        </div>
        <div className="grid gap-4 p-5 sm:grid-cols-2">
          {!award && (
            <div className="text-sm font-medium text-slate-700 sm:col-span-2">
              Student *
              <div className="mt-1"><StudentPicker value={student} onChange={setStudent} /></div>
            </div>
          )}
          <label className="text-sm font-medium text-slate-700 sm:col-span-2">
            Title *
            <input required minLength={3} maxLength={200} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className={`${inputClass} mt-1`} placeholder="e.g. First place, Inter-school Science Quiz" />
          </label>
          <label className="text-sm font-medium text-slate-700">
            Category *
            <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as AwardCategory })} className={`${inputClass} mt-1`}>
              {AWARD_CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>{c.label}</option>
              ))}
            </select>
          </label>
          <label className="text-sm font-medium text-slate-700">
            Level *
            <select value={form.achievement_level} onChange={(e) => setForm({ ...form, achievement_level: e.target.value as AchievementLevel })} className={`${inputClass} mt-1`}>
              {ACHIEVEMENT_LEVELS.map((l) => (
                <option key={l.value} value={l.value}>{l.label}</option>
              ))}
            </select>
          </label>
          <label className="text-sm font-medium text-slate-700">
            Date *
            <input required type="date" value={form.award_date} onChange={(e) => setForm({ ...form, award_date: e.target.value })} className={`${inputClass} mt-1`} />
          </label>
          <label className="text-sm font-medium text-slate-700">
            Position
            <input maxLength={60} value={form.position} onChange={(e) => setForm({ ...form, position: e.target.value })} className={`${inputClass} mt-1`} placeholder="e.g. 1st, Gold, Runner-up" />
          </label>
          <label className="text-sm font-medium text-slate-700 sm:col-span-2">
            Organised by
            <input maxLength={180} value={form.organized_by} onChange={(e) => setForm({ ...form, organized_by: e.target.value })} className={`${inputClass} mt-1`} />
          </label>
          <label className="text-sm font-medium text-slate-700 sm:col-span-2">
            Description
            <textarea rows={3} maxLength={5000} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className={`${inputClass} mt-1`} />
          </label>
          {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700 sm:col-span-2">{error}</p>}
        </div>
        <div className="flex justify-end gap-2 border-t border-slate-100 bg-slate-50 p-4">
          <button type="button" onClick={onClose} className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700">Cancel</button>
          <button type="submit" disabled={saving !== ""} className="inline-flex items-center gap-2 rounded-lg border border-indigo-500/30 bg-white px-4 py-2 text-sm font-medium text-indigo-700 disabled:opacity-60">
            <Save size={16} /> {saving === "draft" ? "Saving…" : "Save draft"}
          </button>
          <button
            type="button"
            disabled={saving !== ""}
            onClick={(e) => {
              const formEl = (e.currentTarget as HTMLButtonElement).form;
              if (formEl && !formEl.reportValidity()) return;
              void save(null, true);
            }}
            className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 shadow-md shadow-indigo-500/20 px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
          >
            <Send size={16} /> {saving === "publish" ? "Publishing…" : "Publish"}
          </button>
        </div>
      </form>
    </div>
  );
}

function SmallButton({ children, icon, onClick, disabled, primary }: { children: ReactNode; icon: ReactNode; onClick: () => void; disabled?: boolean; primary?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold disabled:opacity-50 ${
        primary ? "bg-gradient-to-r from-indigo-600 to-violet-600 shadow-md shadow-indigo-500/20 text-white" : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
      }`}
    >
      {icon}
      {children}
    </button>
  );
}

function Tile({ label, value, note, icon, tone }: { label: string; value: number; note: string; icon: ReactNode; tone: string }) {
  return (
    <div className={statCardClass}>
      <StatGlow tone={tone} />
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-slate-500">{label}</p>
        <span className={`${statChip(tone)} p-2.5`}>{icon}</span>
      </div>
      <p className="mt-3 text-2xl font-bold text-slate-900">{value}</p>
      <p className="mt-1 text-xs text-slate-500">{note}</p>
    </div>
  );
}
