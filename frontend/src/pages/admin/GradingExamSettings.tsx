// Admin > Grading & Exam Settings: grading scales from /api/admin/grading.
// Exams, papers, maximum and passing marks are set on the Exams page.

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, Pencil, X, Save, Trash2, Award, ExternalLink, Power, Sparkles } from "lucide-react";
import DotsLoader from "../../components/common/DotsLoader";
import { listGradingScales, createGradingScale, updateGradingScale, setGradingScaleStatus } from "../../../api/gradingApi";
import type { GradingScaleDetail, GradingScaleInput } from "../../../api/gradingApi";
import { STANDARD_GRADING_SCALE } from "../../../api/examApi";

type ItemRow = { grade: string; min_percentage: string; remarks: string };

const inputClass =
  "w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#27348b] focus:ring-2 focus:ring-[#27348b]/10";

function errorText(err: unknown, fallback: string) {
  return err instanceof Error ? err.message : fallback;
}

// Highest threshold first; each grade runs up to the next grade's minimum
function sortedItems<T extends { min_percentage: number | string }>(items: T[]) {
  return [...items].sort((a, b) => Number(b.min_percentage) - Number(a.min_percentage));
}

function rangeLabel(items: { min_percentage: number | string }[], index: number) {
  const min = Number(items[index].min_percentage);
  const upper = index === 0 ? 100 : Number(items[index - 1].min_percentage) - 0.01;
  return `${min}% – ${Math.round(upper * 100) / 100}%`;
}

function GradingExamSettings() {
  const navigate = useNavigate();
  const [scales, setScales] = useState<GradingScaleDetail[]>([]);
  const [loadedKey, setLoadedKey] = useState("");
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [editing, setEditing] = useState<GradingScaleDetail | "new" | null>(null);

  const reload = useCallback(() => setReloadKey((k) => k + 1), []);

  // Loading until the answer for these exact filters arrives
  const requestKey = JSON.stringify([reloadKey]);
  const loading = loadedKey !== requestKey;

  useEffect(() => {
    let cancelled = false;
    listGradingScales()
      .then((data) => {
        if (!cancelled) {
          setScales(data);
          setError("");
        }
      })
      .catch((err) => !cancelled && setError(errorText(err, "Could not load grading scales")))
      .finally(() => !cancelled && setLoadedKey(requestKey));
    return () => {
      cancelled = true;
    };
  }, [reloadKey, requestKey]);

  async function toggleStatus(scale: GradingScaleDetail) {
    setBusyId(scale.id);
    setError("");
    try {
      await setGradingScaleStatus(scale.id, scale.status === "active" ? "inactive" : "active");
      reload();
    } catch (err) {
      setError(errorText(err, "Could not change the status"));
    } finally {
      setBusyId(null);
    }
  }

  async function addStandard() {
    setBusyId("standard");
    setError("");
    try {
      await createGradingScale(STANDARD_GRADING_SCALE);
      reload();
    } catch (err) {
      setError(errorText(err, "Could not add the standard scale"));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="min-h-screen space-y-6 bg-slate-50 p-4 sm:p-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Grading & Exam Settings</h1>
          <p className="mt-1 text-sm text-gray-500">Grading scales turn percentages into grades on report cards.</p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => navigate("/admin/exams")}
            className="inline-flex items-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            <ExternalLink size={16} /> Exams & marks
          </button>
          <button
            type="button"
            onClick={() => setEditing("new")}
            className="inline-flex items-center gap-2 rounded-lg bg-[#27348b] px-4 py-2.5 text-sm font-medium text-white"
          >
            <Plus size={16} /> New grading scale
          </button>
        </div>
      </div>

      <p className="rounded-lg border border-blue-100 bg-blue-50 p-3 text-sm text-blue-800">
        Exam types, maximum marks and passing marks are set for each exam paper on the <strong>Exams</strong> page. Each exam
        uses one of the active grading scales below.
      </p>

      {error && (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}

      {loading && scales.length === 0 ? (
        <DotsLoader block label="Loading grading scales" />
      ) : scales.length === 0 ? (
        <div className="rounded-xl border border-dashed border-gray-300 bg-white p-10 text-center">
          <Award size={32} className="mx-auto text-gray-300" />
          <p className="mt-3 font-medium text-gray-800">No grading scales yet</p>
          <p className="mt-1 text-sm text-gray-500">Start with the standard A1–E scale or create your own.</p>
          <button
            type="button"
            onClick={addStandard}
            disabled={busyId === "standard"}
            className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#27348b] px-4 py-2.5 text-sm font-medium text-white disabled:opacity-60"
          >
            <Sparkles size={16} /> {busyId === "standard" ? "Adding…" : "Add standard scale"}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {scales.map((scale) => {
            const items = sortedItems(scale.grading_scale_items);
            const active = scale.status === "active";
            return (
              <section key={scale.id} className={`rounded-xl border bg-white shadow-sm ${active ? "border-gray-200" : "border-gray-200 opacity-70"}`}>
                <div className="flex items-start justify-between gap-3 border-b border-gray-100 p-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="font-semibold text-gray-900">{scale.name}</h2>
                      <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${active ? "bg-emerald-50 text-emerald-700" : "bg-gray-100 text-gray-600"}`}>
                        {active ? "Active" : "Inactive"}
                      </span>
                    </div>
                    {scale.description && <p className="mt-1 text-sm text-gray-500">{scale.description}</p>}
                  </div>
                  <div className="flex gap-1">
                    <button type="button" title="Edit" onClick={() => setEditing(scale)} className="rounded-lg p-2 text-gray-500 hover:bg-blue-50 hover:text-blue-700">
                      <Pencil size={16} />
                    </button>
                    <button
                      type="button"
                      title={active ? "Deactivate" : "Activate"}
                      disabled={busyId === scale.id}
                      onClick={() => toggleStatus(scale)}
                      className="rounded-lg p-2 text-gray-500 hover:bg-amber-50 hover:text-amber-700 disabled:opacity-50"
                    >
                      <Power size={16} />
                    </button>
                  </div>
                </div>
                <table className="w-full text-left text-sm">
                  <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                    <tr>
                      <th className="px-4 py-2 font-semibold">Grade</th>
                      <th className="px-4 py-2 font-semibold">Percentage</th>
                      <th className="px-4 py-2 font-semibold">Remarks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {items.map((item, i) => (
                      <tr key={item.id ?? item.grade}>
                        <td className="px-4 py-2 font-semibold text-gray-900">{item.grade}</td>
                        <td className="px-4 py-2 text-gray-600">{rangeLabel(items, i)}</td>
                        <td className="px-4 py-2 text-gray-600">{item.remarks || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            );
          })}
        </div>
      )}

      {editing && (
        <ScaleForm
          scale={editing === "new" ? null : editing}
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

function ScaleForm({ scale, onClose, onSaved }: { scale: GradingScaleDetail | null; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState(scale?.name ?? "");
  const [description, setDescription] = useState(scale?.description ?? "");
  const [items, setItems] = useState<ItemRow[]>(
    scale
      ? sortedItems(scale.grading_scale_items).map((i) => ({ grade: i.grade, min_percentage: String(Number(i.min_percentage)), remarks: i.remarks ?? "" }))
      : [
          { grade: "A", min_percentage: "75", remarks: "" },
          { grade: "B", min_percentage: "50", remarks: "" },
          { grade: "C", min_percentage: "0", remarks: "" },
        ]
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const updateItem = (index: number, patch: Partial<ItemRow>) =>
    setItems((rows) => rows.map((row, i) => (i === index ? { ...row, ...patch } : row)));

  async function submit(e: FormEvent) {
    e.preventDefault();
    const parsed = items.map((row) => ({
      grade: row.grade.trim().toUpperCase(),
      min_percentage: Math.round(Number(row.min_percentage) * 100) / 100,
      remarks: row.remarks.trim() || null,
    }));
    if (parsed.length < 2) return setError("A scale needs at least two grades.");
    if (!parsed.some((p) => p.min_percentage === 0)) return setError("One grade must start at 0%.");
    if (new Set(parsed.map((p) => p.grade)).size !== parsed.length) return setError("Each grade must be different.");
    if (new Set(parsed.map((p) => p.min_percentage)).size !== parsed.length) return setError("Each grade needs a different minimum %.");

    const input: GradingScaleInput = { name: name.trim(), description: description.trim() || null, items: parsed };
    setSaving(true);
    setError("");
    try {
      if (scale) await updateGradingScale(scale.id, input);
      else await createGradingScale(input);
      onSaved();
    } catch (err) {
      setError(errorText(err, "Could not save the grading scale"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <form onSubmit={submit} className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-white shadow-xl">
        <div className="flex items-start justify-between border-b border-gray-200 p-5">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">{scale ? "Edit grading scale" : "New grading scale"}</h2>
            <p className="mt-1 text-sm text-gray-500">Give each grade the minimum percentage it starts at.</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-2 hover:bg-gray-100" aria-label="Close">
            <X size={18} />
          </button>
        </div>
        <div className="space-y-4 p-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-medium text-gray-700">
              Name *
              <input required maxLength={100} value={name} onChange={(e) => setName(e.target.value)} className={`${inputClass} mt-1`} />
            </label>
            <label className="text-sm font-medium text-gray-700">
              Description
              <input maxLength={2000} value={description} onChange={(e) => setDescription(e.target.value)} className={`${inputClass} mt-1`} />
            </label>
          </div>

          <div className="space-y-2">
            <div className="grid grid-cols-[1fr_1fr_2fr_auto] gap-2 text-xs font-semibold uppercase text-gray-500">
              <span>Grade</span>
              <span>Min %</span>
              <span>Remarks</span>
              <span />
            </div>
            {items.map((row, i) => (
              <div key={i} className="grid grid-cols-[1fr_1fr_2fr_auto] gap-2">
                <input required maxLength={10} value={row.grade} onChange={(e) => updateItem(i, { grade: e.target.value })} className={inputClass} placeholder="A1" />
                <input
                  required
                  type="number"
                  min={0}
                  max={100}
                  step={0.01}
                  value={row.min_percentage}
                  onChange={(e) => updateItem(i, { min_percentage: e.target.value })}
                  className={inputClass}
                />
                <input maxLength={200} value={row.remarks} onChange={(e) => updateItem(i, { remarks: e.target.value })} className={inputClass} placeholder="Optional" />
                <button
                  type="button"
                  title="Remove grade"
                  disabled={items.length <= 2}
                  onClick={() => setItems((rows) => rows.filter((_, j) => j !== i))}
                  className="rounded-lg p-2 text-gray-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-30"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
            <button
              type="button"
              disabled={items.length >= 30}
              onClick={() => setItems((rows) => [...rows, { grade: "", min_percentage: "", remarks: "" }])}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-600 hover:underline disabled:opacity-50"
            >
              <Plus size={14} /> Add grade
            </button>
          </div>

          {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        </div>
        <div className="flex justify-end gap-2 border-t border-gray-100 bg-gray-50 p-4">
          <button type="button" onClick={onClose} className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50">
            Cancel
          </button>
          <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-lg bg-[#27348b] px-4 py-2 text-sm font-medium text-white disabled:opacity-60">
            <Save size={16} /> {saving ? "Saving…" : "Save scale"}
          </button>
        </div>
      </form>
    </div>
  );
}

export default GradingExamSettings;
