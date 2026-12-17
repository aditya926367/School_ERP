import { SessionSlot } from "../../components/common/ErpUI";
import { getFinanceUser } from "../../../api/accountant/payrollApi";
import { useAccountantData } from "./useAccountantData";
// Accountant > Fee Structure (backend: /api/accountant/fee-heads, /fee-structures, /fee-options)
// Tables: fee_heads, fee_structures, fee_structure_items.
//   Fee head      -> a kind of fee (Tuition, Transport, Exam...), reused by every class
//   Fee structure -> one class + academic year: a list of fee heads with amounts
// Changing amounts needs the admin (table fee_structure_edit_requests):
//   accountant -> Edit -> "Ask admin" with a reason -> admin approves on this page
//   -> accountant can change the amounts once, within 7 days.
//   Admin changes amounts directly. Bills already issued keep their old amounts.
// There is no delete, only Active/Inactive.

import { useEffect, useMemo, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import {
  Plus,
  Search,
  X,
  Eye,
  WalletCards,
  Users,
  IndianRupee,
  Tags,
  Pencil,
  Power,
  Trash2,
  RefreshCw,
  Lock,
  Clock,
  CheckCircle2,
  Send,
} from "lucide-react";

import DotsLoader from "../../components/common/DotsLoader";
import { AccountantPageLoader } from "./feesShared";
import {
  getFeeOptions,
  getFeeHeads,
  createFeeHead,
  setFeeHeadStatus,
  getFeeStructures,
  createFeeStructure,
  addFeeStructureItems,
  updateFeeStructure,
  setFeeStructureStatus,
  getFeeEditRequests,
  getFeeEditRequestSummary,
  FEE_REQUESTS_CHANGED,
  requestFeeAmountChange,
  cancelFeeEditRequest,
  decideFeeEditRequest,
  updateFeeStructureAmounts,
  FREQUENCY_LABEL,
} from "../../../api/accountant/feeApi";
import type {
  FeeOptions,
  FeeHead,
  FeeStructure as FeeStructureRow,
  FeeFrequency,
  FeeEditRequest,
  EditRequestCounts,
} from "../../../api/accountant/feeApi";


const personName = (p: FeeEditRequest["requested_by"]) => p?.full_name || p?.username || "Unknown";

const shortDateTime = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })
    : "";

const FREQUENCIES = Object.keys(FREQUENCY_LABEL) as FeeFrequency[];

const money = (value: string | number) =>
  `₹${(Number(value) || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

const monthsPerInstallment = {
  monthly: 1,
  quarterly: 3,
  half_yearly: 6,
  yearly: 12,
  one_time: null,
} satisfies Record<FeeFrequency, number | null>;

const billingAmountLabels: Record<FeeFrequency, string> = {
  monthly: "Per month",
  quarterly: "Per quarter",
  half_yearly: "Per half-year",
  yearly: "Per year",
  one_time: "One-time charge",
};

// Admission fee is paid once (same rule as the server's billing: it goes on the first bill only).
// Matches "Admission fee", "ADMISSION", "QA_TEST_ACC_Admission"...
function isAdmissionFee({ fee_heads }: FeeStructureRow["fee_structure_items"][number]) {
  return [fee_heads.name, fee_heads.code].some(value =>
    /admission/i.test(value.replace(/[\s_-]/g, ""))
  );
}

// One class + academic year: its fee structures shown together (normally just one).
type ClassFeeGroup = {
  key: string;
  classes: FeeStructureRow["classes"];
  academic_years: FeeStructureRow["academic_years"];
  structures: FeeStructureRow[];
};

function groupByClass(rows: FeeStructureRow[]): ClassFeeGroup[] {
  const groups = new Map<string, ClassFeeGroup>();
  for (const row of rows) {
    const key = `${row.academic_year_id}:${row.class_id}`;
    const group = groups.get(key) ?? { key, classes: row.classes, academic_years: row.academic_years, structures: [] };
    group.structures.push(row);
    groups.set(key, group);
  }
  return [...groups.values()];
}

// The structures that count for a class: the active ones (all of them if none is active)
function countedStructures(group: ClassFeeGroup) {
  const active = group.structures.filter(s => s.status === "active");
  return active.length ? active : group.structures;
}

// Same layout for every class: what each fee head costs per year, and its monthly average.
// Amounts are stored per instalment, so per year = amount x instalments in a year
// (monthly 12, quarterly 4, half-yearly 2, yearly 1). One-time charges (one-time structures
// and the admission fee) count once in the year and have no monthly average.
function FeeBreakdown({ structures }: { structures: FeeStructureRow[] }) {
  const rows = structures.flatMap(structure => structure.fee_structure_items.map(item => {
    const months = monthsPerInstallment[structure.frequency];
    const oneTime = months === null || isAdmissionFee(item);
    const amount = Number(item.amount) || 0;
    return {
      item,
      frequency: structure.frequency,
      oneTime,
      amount,
      perYear: oneTime ? amount : amount * (12 / months),
    };
  }));
  const toPaise = (value: number) => Math.round(value * 100);
  const sum = (values: number[]) => values.reduce((total, value) => total + toPaise(value), 0) / 100;
  const yearTotal = sum(rows.map(row => row.perYear));
  const recurring = rows.filter(row => !row.oneTime);
  const oneTimeTotal = sum(rows.filter(row => row.oneTime).map(row => row.amount));

  // How it is billed, per frequency: "Billed per month: ₹5,000 × 12 instalments a year"
  const billing = FREQUENCIES.flatMap(frequency => {
    const months = monthsPerInstallment[frequency];
    const ofFrequency = recurring.filter(row => row.frequency === frequency);
    if (!months || !ofFrequency.length) return [];
    const instalments = 12 / months;
    return [`Billed ${billingAmountLabels[frequency].toLowerCase()}: ${money(sum(ofFrequency.map(row => row.amount)))}${instalments > 1 ? ` × ${instalments} instalments a year` : ""}`];
  });
  if (oneTimeTotal > 0) billing.push(`One-time ${money(oneTimeTotal)} on the first bill only`);

  return (
    <div className="space-y-2">
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="w-full text-sm tabular-nums [&_td]:py-3 [&_th]:py-3" aria-label="Fee breakdown">
          <thead className="bg-slate-50 text-slate-600">
            <tr>
              <th scope="col" className="px-3 py-2 text-left font-semibold">Fee head</th>
              <th scope="col" className="whitespace-nowrap px-3 py-2 text-right font-semibold">Per year</th>
              <th scope="col" className="whitespace-nowrap bg-indigo-50 px-3 py-2 text-right font-semibold text-indigo-800">Monthly average</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.length === 0 && <tr><td colSpan={3} className="px-3 text-slate-500">No fee heads</td></tr>}
            {rows.map(({ item, oneTime, perYear }) => (
              <tr key={item.id}>
                <th scope="row" className="px-3 py-2 text-left font-medium text-slate-700">
                  {item.fee_heads.name}
                  {oneTime && <span className="ml-2 inline-block rounded-full bg-amber-50 px-2 py-1 text-xs text-amber-800">One-time</span>}
                  {item.fee_heads.is_optional && <span className="block text-slate-500">Optional</span>}
                </th>
                <td className="whitespace-nowrap px-3 py-2 text-right text-slate-700">{money(perYear)}</td>
                <td className="whitespace-nowrap bg-indigo-50/50 px-3 text-right font-medium text-indigo-800">
                  {oneTime ? "—" : money(perYear / 12)}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot className="bg-slate-900 font-semibold text-white">
            <tr>
              <th scope="row" className="px-3 py-2 text-left">Total</th>
              <td className="whitespace-nowrap px-3 text-right">{money(yearTotal)}</td>
              <td className="whitespace-nowrap bg-indigo-700 px-3 text-right">
                {recurring.length ? money(sum(recurring.map(row => row.perYear)) / 12) : "—"}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
      {billing.length > 0 && <p className="text-xs text-slate-500">{billing.join(" · ")}</p>}
    </div>
  );
}

const errorText = (err: unknown, fallback: string) =>
  err instanceof Error && err.message ? err.message : fallback;

const inputCls =
  "w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100";

type ItemRow = { fee_head_id: string; amount: string };

const emptyAddForm = {
  academic_year_id: "",
  class_id: "",
  name: "",
  frequency: "monthly" as FeeFrequency,
  due_day: "10",
  description: "",
  items: [{ fee_head_id: "", amount: "" }] as ItemRow[],
};

export default function FeeStructure() {
  // ---------- Data from the backend ----------
  const [options, setOptions] = useState<FeeOptions | null>(null);
  const [heads, setHeads] = useState<FeeHead[]>([]);
  const [structures, setStructures] = useState<FeeStructureRow[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loadedKey, setLoadedKey] = useState(""); // filters of the list on screen
  const [loadError, setLoadError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const reload = () => setReloadKey((k) => k + 1);

  // ---------- Filters ----------
  const [yearFilter, setYearFilter] = useState(""); // set to the current year once loaded
  const [classFilter, setClassFilter] = useState("");
  const [search, setSearch] = useState("");

  // ---------- Messages ----------
  const [notice, setNotice] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // ---------- Dialogs ----------
  const [breakdown, setBreakdown] = useState<ClassFeeGroup | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [addForm, setAddForm] = useState(emptyAddForm);
  const [editing, setEditing] = useState<FeeStructureRow | null>(null);
  const [editForm, setEditForm] = useState({
    name: "",
    description: "",
    amounts: {} as Record<string, string>, // fee_head_id -> amount
    reason: "", // accountant's reason when asking the admin
  });

  // ---------- Amount change requests ----------
  const financeUser = useAccountantData(getFinanceUser, []);
  const isAdmin = financeUser.data?.roles.includes("admin") ?? false;
  const [requests, setRequests] = useState<FeeEditRequest[]>([]);
  const [requestsLoaded, setRequestsLoaded] = useState(false);
  const [requestCounts, setRequestCounts] = useState<{ today: EditRequestCounts; month: EditRequestCounts }>();
  // Bumped when a request is decided elsewhere (header bell) or the tab is focused again
  const [requestsKey, setRequestsKey] = useState(0);
  const [showHistory, setShowHistory] = useState(false);
  const [deciding, setDeciding] = useState<{ request: FeeEditRequest; decision: "approve" | "reject" } | null>(null);
  const [decisionNote, setDecisionNote] = useState("");
  const [headsOpen, setHeadsOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  // Dropdowns + fee heads (once, and after a fee head changes)
  useEffect(() => {
    let active = true;
    Promise.all([getFeeOptions(), getFeeHeads()])
      .then(([opts, headList]) => {
        if (!active) return;
        setOptions(opts);
        setHeads(headList.fee_heads);
        setYearFilter((prev) => {
          if (prev) return prev;
          const current = opts.academic_years.find((y) => y.is_current) ?? opts.academic_years[0];
          return current?.id ?? "all";
        });
      })
      .catch((err) => {
        if (active) setLoadError(errorText(err, "Could not load fee setup."));
      });
    return () => {
      active = false;
    };
  }, [reloadKey]);

  // Amount change requests (pending for the admin; the accountant's open + recent ones)
  useEffect(() => {
    let active = true;
    getFeeEditRequests()
      .then((list) => {
        if (active) setRequests(list);
      })
      .catch(() => {
        // The page still works without them; the edit dialog will report errors
      })
      .finally(() => {
        if (active) setRequestsLoaded(true);
      });
    getFeeEditRequestSummary().then(
      (counts) => { if (active) setRequestCounts(counts); },
      () => { /* counts are optional */ },
    );
    return () => {
      active = false;
    };
  }, [reloadKey, requestsKey]);

  // Decided from the header bell, or in another tab: refresh the requests
  useEffect(() => {
    const refresh = () => setRequestsKey((key) => key + 1);
    window.addEventListener(FEE_REQUESTS_CHANGED, refresh);
    window.addEventListener("focus", refresh);
    return () => {
      window.removeEventListener(FEE_REQUESTS_CHANGED, refresh);
      window.removeEventListener("focus", refresh);
    };
  }, []);

  // Structures for the chosen year / class
  // "Loading" = the list for the current filters has not arrived yet
  const queryKey = `${yearFilter}|${classFilter}|${reloadKey}`;
  const loading = loadedKey !== queryKey;

  useEffect(() => {
    if (!yearFilter) return;
    let active = true;
    getFeeStructures({
      academic_year_id: yearFilter === "all" ? undefined : yearFilter,
      class_id: classFilter || undefined,
      limit: 100,
    })
      .then((data) => {
        if (!active) return;
        setStructures(data.fee_structures);
        setTotalCount(data.pagination.total);
        setLoadError("");
      })
      .catch((err) => {
        if (active) setLoadError(errorText(err, "Could not load fee structures."));
      })
      .finally(() => {
        if (active) setLoadedKey(`${yearFilter}|${classFilter}|${reloadKey}`);
      });
    return () => {
      active = false;
    };
  }, [yearFilter, classFilter, reloadKey]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return structures;
    return structures.filter((s) =>
      [s.name, s.classes.name, s.academic_years.name, ...s.fee_structure_items.map((i) => i.fee_heads.name)]
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }, [structures, search]);

  // One table row per class + academic year
  const groups = useMemo(() => groupByClass(filtered), [filtered]);

  const activeStructures = structures.filter((s) => s.status === "active");
  const activeTotal = activeStructures.reduce((sum, s) => sum + (Number(s.total_amount) || 0), 0);
  const activeHeads = heads.filter((h) => h.status === "active");
  const openYears = (options?.academic_years ?? []).filter((y) => y.status !== "completed");

  // ---------- Add structure ----------
  function openAdd(preset?: { academic_year_id: string; class_id: string }) {
    const current = openYears.find((y) => y.is_current) ?? openYears[0];
    setAddForm({
      ...emptyAddForm,
      academic_year_id: preset?.academic_year_id ?? (
        yearFilter && yearFilter !== "all" && openYears.some((y) => y.id === yearFilter)
          ? yearFilter
          : current?.id ?? ""
      ),
      class_id: preset?.class_id ?? classFilter,
      items: [{ fee_head_id: "", amount: "" }],
    });
    setFormError("");
    setAddOpen(true);
  }

  // One structure per class + year: if the class already has one, the form adds fee heads into it
  const classStructure = useAccountantData(
    async () =>
      (await getFeeStructures({
        academic_year_id: addForm.academic_year_id,
        class_id: addForm.class_id,
        status: "active",
        limit: 1,
      })).fee_structures[0] ?? null,
    [addForm.academic_year_id, addForm.class_id],
    addOpen && !!addForm.academic_year_id && !!addForm.class_id
  );
  const existingStructure = classStructure.data ?? null;
  const existingHeadIds = new Set(existingStructure?.fee_structure_items.map((i) => i.fee_head_id) ?? []);
  const checkingClass = addOpen && !!addForm.academic_year_id && !!addForm.class_id && classStructure.loading;

  function setItem(index: number, patch: Partial<ItemRow>) {
    setAddForm((f) => ({
      ...f,
      items: f.items.map((item, i) => (i === index ? { ...item, ...patch } : item)),
    }));
  }

  const addTotal = addForm.items.reduce((sum, i) => sum + (Number(i.amount) || 0), 0);

  async function submitAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");

    const items = addForm.items.filter((i) => i.fee_head_id);
    if (!addForm.academic_year_id || !addForm.class_id) {
      setFormError("Choose the academic year and class.");
      return;
    }
    if (items.length === 0) {
      setFormError("Add at least one fee head with an amount.");
      return;
    }
    if (new Set(items.map((i) => i.fee_head_id)).size !== items.length) {
      setFormError("Each fee head can be added only once.");
      return;
    }
    if (checkingClass) {
      setFormError("Checking the class's fee structure, please wait a moment.");
      return;
    }
    if (items.some((i) => existingHeadIds.has(i.fee_head_id))) {
      setFormError("One or more fee heads are already in this class's fee structure.");
      return;
    }
    const bad = items.find((i) => !(Number(i.amount) >= 0) || i.amount === "");
    if (bad) {
      setFormError("Enter an amount for every fee head.");
      return;
    }
    if (addTotal <= 0) {
      setFormError("The total must be greater than zero.");
      return;
    }
    const dueDay = addForm.due_day ? Number(addForm.due_day) : null;
    if (dueDay !== null && (!Number.isInteger(dueDay) || dueDay < 1 || dueDay > 31)) {
      setFormError("Due day must be between 1 and 31.");
      return;
    }

    setSaving(true);
    try {
      if (existingStructure) {
        const updated = await addFeeStructureItems(
          existingStructure.id,
          items.map((i) => ({
            fee_head_id: i.fee_head_id,
            amount: Math.round(Number(i.amount) * 100) / 100,
          }))
        );
        setAddOpen(false);
        setNotice({
          kind: "success",
          text: `${items.length} fee head${items.length > 1 ? "s" : ""} added to ${updated.classes.name}'s fee structure "${updated.name}".`,
        });
        if (yearFilter !== "all" && yearFilter !== updated.academic_year_id) setYearFilter(updated.academic_year_id);
        reload();
        return;
      }

      const className = options?.classes.find((c) => c.id === addForm.class_id)?.name ?? "Class";
      const yearName = openYears.find((y) => y.id === addForm.academic_year_id)?.name ?? "";
      const created = await createFeeStructure({
        academic_year_id: addForm.academic_year_id,
        class_id: addForm.class_id,
        name: addForm.name.trim() || `${className} fees ${yearName}`.trim(),
        description: addForm.description.trim() || null,
        frequency: addForm.frequency,
        due_day: dueDay,
        items: items.map((i) => ({
          fee_head_id: i.fee_head_id,
          amount: Math.round(Number(i.amount) * 100) / 100,
        })),
      });
      setAddOpen(false);
      setNotice({ kind: "success", text: `Fee structure "${created.name}" saved for ${created.classes.name}.` });
      if (yearFilter !== "all" && yearFilter !== created.academic_year_id) setYearFilter(created.academic_year_id);
      reload();
    } catch (err) {
      setFormError(errorText(err, "Could not save the fee structure."));
    } finally {
      setSaving(false);
    }
  }

  // Open (pending / approved) request of each structure. The server marks approvals
  // older than 7 days "expired" whenever it lists requests, so the status is enough.
  const openRequestOf = useMemo(() => {
    const map = new Map<string, FeeEditRequest>();
    for (const r of requests) {
      const open = r.status === "pending" || r.status === "approved";
      if (open && !map.has(r.fee_structure.id)) map.set(r.fee_structure.id, r);
    }
    return map;
  }, [requests]);

  const pendingRequests = requests.filter((r) => r.status === "pending");
  // Latest 100 requests that are no longer waiting, newest first
  const decidedRequests = requests.filter((r) => r.status !== "pending");

  // ---------- Edit: name / description; amounts need approval (admin: direct) ----------
  function openEdit(row: FeeStructureRow) {
    setEditing(row);
    setEditForm({
      name: row.name,
      description: row.description ?? "",
      amounts: Object.fromEntries(row.fee_structure_items.map((i) => [i.fee_head_id, String(Number(i.amount))])),
      reason: "",
    });
    setFormError("");
  }

  const editRequest = editing ? openRequestOf.get(editing.id) : undefined;
  // Admin: always. Accountant: only with an approved request.
  const canEditAmounts = isAdmin || editRequest?.status === "approved";
  const editTotal = editing
    ? editing.fee_structure_items.reduce((sum, i) => sum + (Number(editForm.amounts[i.fee_head_id]) || 0), 0)
    : 0;

  async function submitEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing) return;
    setFormError("");

    const nameChanged =
      editForm.name.trim() !== editing.name || (editForm.description.trim() || null) !== (editing.description ?? null);
    const amountsChanged =
      canEditAmounts &&
      editing.fee_structure_items.some((i) => Number(editForm.amounts[i.fee_head_id]) !== Number(i.amount));

    if (canEditAmounts) {
      const bad = editing.fee_structure_items.find((i) => {
        const value = editForm.amounts[i.fee_head_id];
        return value === "" || !(Number(value) >= 0);
      });
      if (bad) {
        setFormError(`Enter a valid amount for ${bad.fee_heads.name}.`);
        return;
      }
      if (editTotal <= 0) {
        setFormError("The total must be greater than zero.");
        return;
      }
    }
    if (!nameChanged && !amountsChanged) {
      setEditing(null);
      return;
    }

    setSaving(true);
    try {
      // Amounts first: for the accountant this uses up the admin's approval
      if (amountsChanged) {
        await updateFeeStructureAmounts(
          editing.id,
          editing.fee_structure_items.map((i) => ({
            fee_head_id: i.fee_head_id,
            amount: Math.round(Number(editForm.amounts[i.fee_head_id]) * 100) / 100,
          }))
        );
      }
      if (nameChanged) {
        await updateFeeStructure(editing.id, {
          name: editForm.name.trim(),
          description: editForm.description.trim() || null,
        });
      }
      setEditing(null);
      setNotice({
        kind: "success",
        text: amountsChanged
          ? `Amounts of "${editForm.name.trim()}" updated. New total ${money(editTotal)}. Bills already issued keep their old amounts.`
          : "Fee structure updated.",
      });
      reload();
    } catch (err) {
      setFormError(errorText(err, "Could not update the fee structure."));
      reload();
    } finally {
      setSaving(false);
    }
  }

  // Accountant: ask the admin for permission to change the amounts
  async function sendAmountRequest() {
    if (!editing) return;
    const reason = editForm.reason.trim();
    if (reason.length < 3) {
      setFormError("Write a reason for the admin (e.g. new tuition rate from April).");
      return;
    }
    setSaving(true);
    setFormError("");
    try {
      await requestFeeAmountChange(editing.id, reason);
      setEditing(null);
      setNotice({
        kind: "success",
        text: `Request sent to the admin for "${editing.name}". You can change the amounts once it is approved.`,
      });
      reload();
    } catch (err) {
      setFormError(errorText(err, "Could not send the request."));
    } finally {
      setSaving(false);
    }
  }

  async function cancelRequest(request: FeeEditRequest) {
    if (!window.confirm(`Cancel your request for "${request.fee_structure.name}"?`)) return;
    setBusyId(request.id);
    try {
      await cancelFeeEditRequest(request.id);
      setNotice({ kind: "success", text: "Request cancelled." });
      setEditing(null);
      reload();
    } catch (err) {
      setNotice({ kind: "error", text: errorText(err, "Could not cancel the request.") });
    } finally {
      setBusyId(null);
    }
  }

  // Admin: approve / reject
  async function submitDecision(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!deciding) return;
    setSaving(true);
    setFormError("");
    try {
      const decided = await decideFeeEditRequest(deciding.request.id, deciding.decision, decisionNote);
      // Off the "waiting for you" list straight away (the reload below confirms it)
      setRequests((list) => list.map((r) => (r.id === decided.id ? decided : r)));
      window.dispatchEvent(new Event(FEE_REQUESTS_CHANGED));
      setNotice({
        kind: "success",
        text:
          deciding.decision === "approve"
            ? `Approved. ${personName(deciding.request.requested_by)} can now change the amounts of "${deciding.request.fee_structure.name}" once, within 7 days.`
            : `Rejected the request for "${deciding.request.fee_structure.name}".`,
      });
      setDeciding(null);
      reload();
    } catch (err) {
      setFormError(errorText(err, "Could not save the decision."));
    } finally {
      setSaving(false);
    }
  }

  // ---------- Activate / deactivate ----------
  async function toggleStatus(row: FeeStructureRow) {
    const next = row.status === "active" ? "inactive" : "active";
    const question =
      next === "inactive"
        ? `Deactivate "${row.name}" (${row.classes.name})? It will no longer be used for new bills.`
        : `Activate "${row.name}" (${row.classes.name}) again?`;
    if (!window.confirm(question)) return;

    setBusyId(row.id);
    setNotice(null);
    try {
      await setFeeStructureStatus(row.id, next);
      setNotice({ kind: "success", text: `"${row.name}" is now ${next}.` });
      reload();
    } catch (err) {
      setNotice({ kind: "error", text: errorText(err, "Could not change the status.") });
    } finally {
      setBusyId(null);
    }
  }

  // ---------- Render ----------
  if (!options && loadError) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center p-6">
        <div className="max-w-md rounded-xl border border-gray-200 bg-white p-6 text-center shadow-sm">
          <p className="font-semibold text-gray-900">Could not load fee structures</p>
          <p className="mt-2 text-sm text-gray-500">{loadError}</p>
          <button
            onClick={() => {
              setLoadError("");
              reload();
            }}
            className="mt-4 inline-flex items-center gap-2 rounded-lg finance-action bg-[#27348b] px-4 py-2 text-sm font-semibold text-white"
          >
            <RefreshCw size={16} /> Try again
          </button>
        </div>
      </div>
    );
  }

  if (!options || !loadedKey || !requestsLoaded || financeUser.initialLoading) {
    return <AccountantPageLoader label="Loading fee structures" />;
  }

  return (
    <div className="min-h-screen space-y-6 bg-slate-50 p-4 sm:p-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Fee Structure</h1>
          <p className="mt-1 text-sm text-gray-500">
            Class-wise fees for each academic year. Fee bills and collection use the active structures.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setHeadsOpen(true)}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50"
          >
            <Tags size={18} />
            Fee Heads ({activeHeads.length})
          </button>
          <button
            onClick={() => openAdd()}
            disabled={activeHeads.length === 0 || openYears.length === 0 || options.classes.length === 0}
            title={
              activeHeads.length === 0
                ? "Add a fee head first"
                : openYears.length === 0
                ? "No open academic year"
                : options.classes.length === 0
                ? "No active classes"
                : undefined
            }
            className="inline-flex items-center justify-center gap-2 rounded-lg finance-action bg-[#27348b] px-4 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus size={18} />
            Add Fee Structure
          </button>
        </div>
      </div>

      {notice && (
        <div
          role={notice.kind === "error" ? "alert" : "status"}
          className={`flex items-start justify-between gap-3 rounded-lg border px-4 py-3 text-sm ${
            notice.kind === "error"
              ? "border-rose-200 bg-rose-50 text-rose-700"
              : "border-green-200 bg-green-50 text-green-800"
          }`}
        >
          <span>{notice.text}</span>
          <button onClick={() => setNotice(null)} aria-label="Dismiss">
            <X size={16} />
          </button>
        </div>
      )}

      {activeHeads.length === 0 && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          No fee heads yet. Click <b>Fee Heads</b> and add the kinds of fee your school charges
          (e.g. Tuition Fee, Transport Fee), then add a fee structure.
        </div>
      )}

      {/* ---------- Amount change requests ---------- */}
      {isAdmin ? (
        <>
        {pendingRequests.length > 0 && (
          <section className="rounded-xl border border-amber-200 bg-amber-50 p-4">
            <h2 className="flex items-center gap-2 text-sm font-bold text-amber-900">
              <Clock size={16} /> Amount change requests waiting for you ({pendingRequests.length})
            </h2>
            <ul className="mt-3 divide-y divide-amber-200">
              {pendingRequests.map((r) => (
                <li key={r.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="text-sm text-amber-900">
                    <p>
                      <b>{personName(r.requested_by)}</b> wants to change the amounts of{" "}
                      <b>{r.fee_structure.name}</b> (Class {r.fee_structure.classes.name},{" "}
                      {r.fee_structure.academic_years.name})
                    </p>
                    <p className="mt-0.5 text-amber-800">Reason: {r.reason}</p>
                    <p className="text-xs text-amber-700">{shortDateTime(r.requested_at)}</p>
                  </div>
                  <div className="flex shrink-0 gap-2">
                    <button
                      onClick={() => {
                        setDeciding({ request: r, decision: "approve" });
                        setDecisionNote("");
                        setFormError("");
                      }}
                      className="rounded-lg bg-green-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-green-700"
                    >
                      Approve
                    </button>
                    <button
                      onClick={() => {
                        setDeciding({ request: r, decision: "reject" });
                        setDecisionNote("");
                        setFormError("");
                      }}
                      className="rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                    >
                      Reject
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Records: how many requests came in today / this month, and what was decided */}
        {(requestCounts?.month.received ?? 0) + requests.length > 0 && (
          <section className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-gray-900">Amount change requests</h2>
              {decidedRequests.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowHistory((v) => !v)}
                  className="text-xs font-semibold text-[#27348b] hover:underline"
                  aria-expanded={showHistory}
                >
                  {showHistory ? "Hide history" : `Show history (${decidedRequests.length})`}
                </button>
              )}
            </div>

            {requestCounts && (
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <RequestCountsCard label="Today" counts={requestCounts.today} />
                <RequestCountsCard label="This month" counts={requestCounts.month} />
              </div>
            )}

            {showHistory && (
              <ul className="mt-4 divide-y divide-gray-100 border-t border-gray-100">
                {decidedRequests.map((r) => (
                  <li key={r.id} className="flex flex-wrap items-start justify-between gap-2 py-2.5 text-sm">
                    <span className="min-w-0 text-gray-700">
                      <b>{personName(r.requested_by)}</b> · {r.fee_structure.name} (Class {r.fee_structure.classes.name},{" "}
                      {r.fee_structure.academic_years.name})
                      <span className="block text-xs text-gray-500">Reason: {r.reason}</span>
                      <span className="block text-xs text-gray-400">
                        Asked {shortDateTime(r.requested_at)}
                        {r.decided_at && ` · ${r.status === "cancelled" ? "Cancelled" : `Decided by ${personName(r.decided_by)}`} ${shortDateTime(r.decided_at)}`}
                      </span>
                      {r.decision_note && <span className="block text-xs text-gray-500">Note: {r.decision_note}</span>}
                    </span>
                    <RequestBadge request={r} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
        </>
      ) : (
        requests.length > 0 && (
          <section className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
            <h2 className="text-sm font-bold text-gray-900">My amount change requests</h2>
            <ul className="mt-2 divide-y divide-gray-100">
              {requests.slice(0, 5).map((r) => (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                  <span className="text-gray-700">
                    {r.fee_structure.name} (Class {r.fee_structure.classes.name})
                    <span className="ml-2 text-xs text-gray-400">{shortDateTime(r.requested_at)}</span>
                    {r.decision_note && <span className="block text-xs text-gray-500">Admin: {r.decision_note}</span>}
                  </span>
                  <RequestBadge request={r} />
                </li>
              ))}
            </ul>
          </section>
        )
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm text-gray-500">Fee Structures</p>
            <WalletCards className="text-blue-600" size={22} />
          </div>
          <p className="mt-3 text-2xl font-bold text-gray-900">{totalCount}</p>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm text-gray-500">Active Structures</p>
            <Users className="text-green-600" size={22} />
          </div>
          <p className="mt-3 text-2xl font-bold text-gray-900">{activeStructures.length}</p>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm text-gray-500">Sum of Active Structures</p>
            <IndianRupee className="text-purple-600" size={22} />
          </div>
          <p className="mt-3 text-2xl font-bold text-gray-900">{money(activeTotal)}</p>
          <p className="mt-1 text-xs text-gray-500">Per instalment; frequencies differ, so not yearly revenue.</p>
        </div>
      </div>

      <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
        <div className="mb-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="relative">
            <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, class or fee head..."
              className={`${inputCls} pl-10`}
            />
          </div>

          <SessionSlot><select aria-label="Academic year" value={yearFilter} onChange={(e) => setYearFilter(e.target.value)} className="h-9 max-w-28 rounded-lg bg-secondary px-2 text-sm font-semibold text-white lg:max-w-44">
            <option value="all">All Academic Years</option>
            {options.academic_years.map((y) => (
              <option key={y.id} value={y.id}>
                {y.name}
                {y.is_current ? " (current)" : ""}
              </option>
            ))}
          </select></SessionSlot>

          <select value={classFilter} onChange={(e) => setClassFilter(e.target.value)} className={inputCls}>
            <option value="">All Classes</option>
            {options.classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        {loadError && (
          <p role="alert" className="mb-3 text-sm text-rose-600">
            {loadError}
          </p>
        )}
        {totalCount > structures.length && (
          <p className="mb-3 text-xs text-amber-700">
            Showing the first {structures.length} of {totalCount}. Choose a class to narrow the list.
          </p>
        )}

        <div className="overflow-x-auto rounded-lg border border-gray-200">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="bg-gray-50 text-xs uppercase text-gray-500">
              <tr>
                <th className="px-4 py-3">Class</th>
                <th className="px-4 py-3">Academic Year</th>
                <th className="px-4 py-3">Fee heads</th>
                <th className="px-4 py-3 text-center">Fee breakdown</th>
                <th className="px-4 py-3">Frequency</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-gray-100">
              {loading ? (
                <tr>
                  <td colSpan={7}>
                    <DotsLoader block label="Loading" />
                  </td>
                </tr>
              ) : (
                groups.map((group) => {
                  const counted = countedStructures(group);
                  const heads = counted.flatMap((s) => s.fee_structure_items.map((i) => i.fee_heads.name));
                  const frequencies = [...new Set(counted.map((s) => FREQUENCY_LABEL[s.frequency] ?? s.frequency))];
                  const dueDays = [...new Set(counted.map((s) => s.due_day).filter((d): d is number => d !== null))];
                  const activeCount = group.structures.filter((s) => s.status === "active").length;
                  const target = group.structures.find((s) => s.status === "active");
                  const yearOpen = openYears.some((y) => y.id === group.academic_years.id);
                  return (
                    <tr key={group.key} className="align-top hover:bg-gray-50">
                      <td className="px-4 py-4 font-medium text-gray-900">{group.classes.name}</td>
                      <td className="px-4 py-4 text-gray-600">{group.academic_years.name}</td>
                      <td className="px-4 py-4 text-gray-700">
                        <div className="flex flex-wrap gap-1.5">
                          {heads.length === 0 && <span className="text-gray-400">No fee heads</span>}
                          {heads.map((name, index) => (
                            <span key={`${name}-${index}`} className="rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-700">
                              {name}
                            </span>
                          ))}
                        </div>
                        {group.structures.length > 1 && (
                          <p className="mt-2 text-xs text-amber-700">
                            Saved as {group.structures.length} separate structures (made before one-per-class).
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-4 text-center">
                        <button
                          type="button"
                          title="View fee breakdown"
                          aria-label={`View fee breakdown for ${group.classes.name} · ${group.academic_years.name}`}
                          aria-haspopup="dialog"
                          onClick={() => setBreakdown(group)}
                          className="inline-flex rounded-lg bg-indigo-50 p-2 text-indigo-700 hover:bg-indigo-100 focus-visible:ring-2 focus-visible:ring-indigo-500"
                        >
                          <Eye size={18} />
                        </button>
                      </td>
                      <td className="px-4 py-4 text-gray-600">
                        {frequencies.join(" + ")}
                        {dueDays.length > 0 && <p className="text-xs text-gray-400">Due on day {dueDays.join(", ")}</p>}
                      </td>
                      <td className="px-4 py-4">
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-semibold ${
                            activeCount ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-600"
                          }`}
                        >
                          {activeCount === 0 ? "Inactive" : activeCount < group.structures.length ? "Partly active" : "Active"}
                        </span>
                      </td>
                      <td className="px-4 py-4">
                        <div className="flex flex-col items-end gap-2">
                          {target && yearOpen && (
                            <button
                              onClick={() => openAdd({ academic_year_id: group.academic_years.id, class_id: group.classes.id })}
                              title="Add fee heads"
                              aria-label={`Add fee heads to ${group.classes.name}`}
                              className="inline-flex items-center gap-1 rounded-lg border border-gray-200 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-50"
                            >
                              <Plus size={14} /> Add fee heads
                            </button>
                          )}
                          {group.structures.map((row) => (
                            <div key={row.id} className="flex items-center justify-end gap-2">
                              {group.structures.length > 1 && (
                                <span className="max-w-[140px] truncate text-xs text-gray-500" title={row.name}>{row.name}</span>
                              )}
                              {openRequestOf.get(row.id) && <RequestBadge request={openRequestOf.get(row.id)!} />}
                              <button
                                onClick={() => openEdit(row)}
                                title="Edit"
                                aria-label={`Edit ${row.name}`}
                                className="finance-action edit rounded-lg p-2"
                              >
                                <Pencil size={16} />
                              </button>
                              <button
                                onClick={() => void toggleStatus(row)}
                                disabled={busyId === row.id}
                                title={row.status === "active" ? "Deactivate" : "Activate"}
                                aria-label={`${row.status === "active" ? "Deactivate" : "Activate"} ${row.name}`}
                                className={`rounded-lg border border-gray-200 p-2 disabled:opacity-50 ${
                                  row.status === "active" ? "text-rose-600 hover:bg-rose-50" : "text-green-600 hover:bg-green-50"
                                }`}
                              >
                                <Power size={16} />
                              </button>
                            </div>
                          ))}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}

              {!loading && filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-gray-500">
                    No fee structures found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {breakdown && (
        <Modal
          title="Fee breakdown"
          subtitle={`${breakdown.classes.name} · ${breakdown.academic_years.name}`}
          onClose={() => setBreakdown(null)}
        >
          <div className="max-h-[65vh] overflow-y-auto p-5">
            <FeeBreakdown structures={countedStructures(breakdown)} />
          </div>
        </Modal>
      )}

      {/* ---------- Add fee structure ---------- */}
      {addOpen && (
        <Modal
          title={existingStructure ? "Add Fee Heads" : "Add Fee Structure"}
          subtitle={
            existingStructure
              ? `Adding into ${existingStructure.classes.name}'s fee structure "${existingStructure.name}". Amounts cannot be changed after saving.`
              : "One fee structure per class and year. Amounts cannot be changed after saving."
          }
          onClose={() => setAddOpen(false)}
        >
          <form onSubmit={submitAdd} className="space-y-4 p-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Academic Year">
                <select
                  required
                  value={addForm.academic_year_id}
                  onChange={(e) => setAddForm({ ...addForm, academic_year_id: e.target.value })}
                  className={inputCls}
                >
                  <option value="">Select year</option>
                  {openYears.map((y) => (
                    <option key={y.id} value={y.id}>
                      {y.name}
                      {y.is_current ? " (current)" : ""}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="Class">
                <select
                  required
                  value={addForm.class_id}
                  onChange={(e) => setAddForm({ ...addForm, class_id: e.target.value })}
                  className={inputCls}
                >
                  <option value="">Select class</option>
                  {options.classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </Field>

              {checkingClass && (
                <p className="text-sm text-gray-500 sm:col-span-2">Checking this class's fee structure…</p>
              )}
              {classStructure.error && (
                <p role="alert" className="text-sm text-rose-600 sm:col-span-2">{classStructure.error}</p>
              )}

              {existingStructure ? (
                <div className="rounded-lg border border-indigo-100 bg-indigo-50/60 p-3 text-sm text-indigo-900 sm:col-span-2">
                  <p className="font-semibold">
                    {existingStructure.classes.name} already has a fee structure for {existingStructure.academic_years.name}:
                    {" "}{existingStructure.name} ({FREQUENCY_LABEL[existingStructure.frequency] ?? existingStructure.frequency})
                  </p>
                  <p className="mt-1 text-xs text-indigo-800">
                    Already in it: {existingStructure.fee_structure_items.map((i) => i.fee_heads.name).join(", ") || "none"}.
                    New compulsory fee heads also apply to students already assigned to it; bills already made are not changed.
                  </p>
                </div>
              ) : (
              <>
              <Field label="Name (optional)">
                <input
                  maxLength={140}
                  value={addForm.name}
                  onChange={(e) => setAddForm({ ...addForm, name: e.target.value })}
                  placeholder={`e.g. ${options.classes.find((c) => c.id === addForm.class_id)?.name ?? "Class 1"} fees`}
                  className={inputCls}
                />
              </Field>

              <Field label="Frequency">
                <select
                  value={addForm.frequency}
                  onChange={(e) => setAddForm({ ...addForm, frequency: e.target.value as FeeFrequency })}
                  className={inputCls}
                >
                  {FREQUENCIES.map((f) => (
                    <option key={f} value={f}>
                      {FREQUENCY_LABEL[f]}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="Due day of month (optional)">
                <input
                  type="number"
                  min={1}
                  max={31}
                  value={addForm.due_day}
                  onChange={(e) => setAddForm({ ...addForm, due_day: e.target.value })}
                  className={inputCls}
                />
              </Field>

              <Field label="Description (optional)">
                <input
                  maxLength={2000}
                  value={addForm.description}
                  onChange={(e) => setAddForm({ ...addForm, description: e.target.value })}
                  className={inputCls}
                />
              </Field>
              </>
              )}
            </div>

            <div>
              <p className="mb-2 text-sm font-medium text-gray-700">Fee heads and amounts</p>
              <div className="space-y-2">
                {addForm.items.map((item, index) => (
                  <div key={index} className="flex gap-2">
                    <select
                      value={item.fee_head_id}
                      onChange={(e) => setItem(index, { fee_head_id: e.target.value })}
                      className={inputCls}
                      aria-label={`Fee head ${index + 1}`}
                    >
                      <option value="">Select fee head</option>
                      {activeHeads.map((h) => (
                        <option
                          key={h.id}
                          value={h.id}
                          disabled={
                            existingHeadIds.has(h.id) ||
                            addForm.items.some((other, i) => i !== index && other.fee_head_id === h.id)
                          }
                        >
                          {h.name}
                          {h.is_optional ? " (optional)" : ""}
                          {existingHeadIds.has(h.id) ? " (already added)" : ""}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={item.amount}
                      onChange={(e) => setItem(index, { amount: e.target.value })}
                      placeholder="Amount (₹)"
                      aria-label={`Amount ${index + 1}`}
                      className={`${inputCls} max-w-[150px]`}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setAddForm((f) => ({ ...f, items: f.items.filter((_, i) => i !== index) }))
                      }
                      disabled={addForm.items.length === 1}
                      aria-label="Remove fee head"
                      className="rounded-lg border border-gray-200 px-3 text-rose-600 hover:bg-rose-50 disabled:opacity-40"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))}
              </div>
              <div className="mt-2 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setAddForm((f) => ({ ...f, items: [...f.items, { fee_head_id: "", amount: "" }] }))}
                  disabled={addForm.items.length >= activeHeads.length}
                  className="text-sm font-semibold text-blue-700 hover:underline disabled:opacity-40"
                >
                  + Add another fee head
                </button>
                <span className="text-sm font-semibold text-gray-900">Total {money(addTotal)}</span>
              </div>
            </div>

            {formError && (
              <p role="alert" className="text-sm text-rose-600">
                {formError}
              </p>
            )}

            <ModalButtons
              saving={saving || checkingClass}
              label={existingStructure ? "Add to Fee Structure" : "Save Fee Structure"}
              onCancel={() => setAddOpen(false)}
            />
          </form>
        </Modal>
      )}

      {/* ---------- Edit: name, description, amounts (with approval) ---------- */}
      {editing && (
        <Modal
          title="Edit Fee Structure"
          subtitle={`${editing.classes.name} · ${editing.academic_years.name} · ${money(editing.total_amount)}`}
          onClose={() => setEditing(null)}
        >
          <form onSubmit={submitEdit} className="space-y-4 p-5">
            <Field label="Name">
              <input
                required
                maxLength={140}
                value={editForm.name}
                onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                className={inputCls}
              />
            </Field>
            <Field label="Description (optional)">
              <input
                maxLength={2000}
                value={editForm.description}
                onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                className={inputCls}
              />
            </Field>
            {/* Amounts: editable for the admin, or for the accountant after approval */}
            <div className="rounded-lg border border-gray-200">
              <div className="flex items-center justify-between border-b border-gray-200 bg-gray-50 px-3 py-2">
                <span className="text-sm font-medium text-gray-700">Amounts</span>
                {canEditAmounts ? (
                  <span className="flex items-center gap-1 text-xs font-semibold text-green-700">
                    <CheckCircle2 size={14} />
                    {isAdmin ? "You can change the amounts" : "Approved by the admin: you can change them once"}
                  </span>
                ) : (
                  <span className="flex items-center gap-1 text-xs font-semibold text-gray-500">
                    <Lock size={14} /> Locked: needs admin approval
                  </span>
                )}
              </div>
              <ul className="divide-y divide-gray-100">
                {editing.fee_structure_items.map((item) => (
                  <li key={item.id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                    <span className="text-gray-700">
                      {item.fee_heads.name}
                      {item.fee_heads.is_optional && <span className="ml-1 text-xs text-gray-400">(optional)</span>}
                    </span>
                    {canEditAmounts ? (
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        value={editForm.amounts[item.fee_head_id] ?? ""}
                        onChange={(e) =>
                          setEditForm({
                            ...editForm,
                            amounts: { ...editForm.amounts, [item.fee_head_id]: e.target.value },
                          })
                        }
                        aria-label={`Amount for ${item.fee_heads.name}`}
                        className={`${inputCls} max-w-[150px] py-1.5`}
                      />
                    ) : (
                      <span className="font-medium text-gray-900">{money(item.amount)}</span>
                    )}
                  </li>
                ))}
              </ul>
              <div className="flex justify-between border-t border-gray-200 px-3 py-2 text-sm font-semibold text-gray-900">
                <span>Total</span>
                <span>{money(canEditAmounts ? editTotal : editing.total_amount)}</span>
              </div>
            </div>

            {canEditAmounts && (
              <p className="text-xs text-gray-500">
                Bills already issued keep their old amounts; new bills use the new ones.
                {!isAdmin && editRequest?.expires_at && ` Approval valid until ${shortDateTime(editRequest.expires_at)}.`}
              </p>
            )}

            {/* Accountant without approval: ask the admin */}
            {!canEditAmounts && editRequest?.status === "pending" && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
                <span>
                  <Clock size={14} className="mr-1 inline" />
                  Request sent {shortDateTime(editRequest.requested_at)}. Waiting for the admin to approve.
                </span>
                <button
                  type="button"
                  onClick={() => void cancelRequest(editRequest)}
                  disabled={busyId === editRequest.id}
                  className="text-xs font-semibold underline disabled:opacity-50"
                >
                  Cancel request
                </button>
              </div>
            )}
            {!canEditAmounts && !editRequest && (
              <div className="space-y-2 rounded-lg border border-blue-200 bg-blue-50 p-3">
                <p className="text-sm text-blue-900">
                  To change the amounts, ask the admin. After the admin approves, open Edit again to change them.
                </p>
                <textarea
                  rows={2}
                  maxLength={1000}
                  value={editForm.reason}
                  onChange={(e) => setEditForm({ ...editForm, reason: e.target.value })}
                  placeholder="Reason for the admin, e.g. Tuition fee goes up to ₹1,800 from April"
                  aria-label="Reason for the admin"
                  className={inputCls}
                />
                <button
                  type="button"
                  onClick={() => void sendAmountRequest()}
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-3 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
                >
                  <Send size={14} /> Ask admin to approve
                </button>
              </div>
            )}

            {formError && (
              <p role="alert" className="text-sm text-rose-600">
                {formError}
              </p>
            )}
            <ModalButtons saving={saving} label="Save" onCancel={() => setEditing(null)} />
          </form>
        </Modal>
      )}

      {/* ---------- Admin: approve / reject a request ---------- */}
      {deciding && (
        <Modal
          title={deciding.decision === "approve" ? "Approve amount change" : "Reject amount change"}
          subtitle={`${deciding.request.fee_structure.name} · Class ${deciding.request.fee_structure.classes.name} · ${deciding.request.fee_structure.academic_years.name}`}
          onClose={() => setDeciding(null)}
        >
          <form onSubmit={submitDecision} className="space-y-4 p-5">
            <div className="rounded-lg bg-gray-50 p-3 text-sm text-gray-700">
              <p>
                <b>{personName(deciding.request.requested_by)}</b>: {deciding.request.reason}
              </p>
            </div>
            <p className="text-sm text-gray-600">
              {deciding.decision === "approve"
                ? "The accountant will be able to change this structure's amounts once, within 7 days. Bills already issued keep their old amounts."
                : "The accountant will be told the request was rejected."}
            </p>
            <Field label={deciding.decision === "approve" ? "Note (optional)" : "Reason (optional)"}>
              <textarea
                rows={2}
                maxLength={1000}
                value={decisionNote}
                onChange={(e) => setDecisionNote(e.target.value)}
                className={inputCls}
              />
            </Field>
            {formError && (
              <p role="alert" className="text-sm text-rose-600">
                {formError}
              </p>
            )}
            <ModalButtons
              saving={saving}
              label={deciding.decision === "approve" ? "Approve" : "Reject"}
              onCancel={() => setDeciding(null)}
            />
          </form>
        </Modal>
      )}

      {/* ---------- Fee heads ---------- */}
      {headsOpen && (
        <FeeHeadsDialog
          heads={heads}
          onClose={() => setHeadsOpen(false)}
          onChanged={(list) => setHeads(list)}
        />
      )}
    </div>
  );
}

// =====================================================================
// Fee heads: list, add, activate / deactivate
// =====================================================================
function FeeHeadsDialog({
  heads,
  onClose,
  onChanged,
}: {
  heads: FeeHead[];
  onClose: () => void;
  onChanged: (heads: FeeHead[]) => void;
}) {
  const [form, setForm] = useState({ name: "", code: "", description: "", is_optional: false });
  const [codeTouched, setCodeTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");

  // "Tuition Fee" -> "TUITION_FEE" until the code is typed by hand
  const autoCode = (name: string) =>
    name
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 40);

  async function refresh() {
    const list = await getFeeHeads();
    onChanged(list.fee_heads);
  }

  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const code = form.code.trim();
    if (!/^[A-Za-z0-9_-]+$/.test(code)) {
      setError("Code can use letters, digits, - and _ only.");
      return;
    }
    setSaving(true);
    try {
      await createFeeHead({
        name: form.name.trim(),
        code,
        description: form.description.trim() || null,
        is_optional: form.is_optional,
      });
      setForm({ name: "", code: "", description: "", is_optional: false });
      setCodeTouched(false);
      await refresh();
    } catch (err) {
      setError(errorText(err, "Could not add the fee head."));
    } finally {
      setSaving(false);
    }
  }

  async function toggle(head: FeeHead) {
    setBusyId(head.id);
    setError("");
    try {
      await setFeeHeadStatus(head.id, head.status === "active" ? "inactive" : "active");
      await refresh();
    } catch (err) {
      setError(errorText(err, "Could not change the status."));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <Modal title="Fee Heads" subtitle="The kinds of fee your school charges. Used to build fee structures." onClose={onClose}>
      <div className="space-y-4 p-5">
        <form onSubmit={add} className="grid grid-cols-1 gap-3 rounded-lg border border-gray-200 bg-gray-50 p-3 sm:grid-cols-2">
          <Field label="Name">
            <input
              required
              maxLength={100}
              value={form.name}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  name: e.target.value,
                  code: codeTouched ? f.code : autoCode(e.target.value),
                }))
              }
              placeholder="e.g. Tuition Fee"
              className={inputCls}
            />
          </Field>
          <Field label="Code">
            <input
              required
              maxLength={40}
              value={form.code}
              onChange={(e) => {
                setCodeTouched(true);
                setForm({ ...form, code: e.target.value });
              }}
              placeholder="e.g. TUITION"
              className={inputCls}
            />
          </Field>
          <Field label="Description (optional)">
            <input
              maxLength={2000}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className={inputCls}
            />
          </Field>
          <label className="flex items-center gap-2 self-end pb-2.5 text-sm text-gray-700">
            <input
              type="checkbox"
              checked={form.is_optional}
              onChange={(e) => setForm({ ...form, is_optional: e.target.checked })}
            />
            Optional (e.g. transport, only some students pay)
          </label>
          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-lg finance-action bg-[#27348b] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
            >
              <Plus size={16} />
              {saving ? "Adding..." : "Add Fee Head"}
            </button>
          </div>
        </form>

        {error && (
          <p role="alert" className="text-sm text-rose-600">
            {error}
          </p>
        )}

        <div className="max-h-[320px] overflow-y-auto rounded-lg border border-gray-200">
          <table className="w-full text-left text-sm">
            <thead className="sticky top-0 bg-gray-50 text-xs uppercase text-gray-500">
              <tr>
                <th className="px-3 py-2">Name</th>
                <th className="px-3 py-2">Code</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {heads.map((h) => (
                <tr key={h.id}>
                  <td className="px-3 py-2 text-gray-900">
                    {h.name}
                    {h.is_optional && <span className="ml-1 text-xs text-gray-400">(optional)</span>}
                  </td>
                  <td className="px-3 py-2 font-mono text-xs text-gray-600">{h.code}</td>
                  <td className="px-3 py-2">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                        h.status === "active" ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-600"
                      }`}
                    >
                      {h.status === "active" ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-right">
                    <button
                      onClick={() => void toggle(h)}
                      disabled={busyId === h.id}
                      className="text-xs font-semibold text-blue-700 hover:underline disabled:opacity-50"
                    >
                      {h.status === "active" ? "Deactivate" : "Activate"}
                    </button>
                  </td>
                </tr>
              ))}
              {heads.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-3 py-8 text-center text-gray-500">
                    No fee heads yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </Modal>
  );
}

// =====================================================================
// Small layout helpers
// =====================================================================
function RequestCountsCard({ label, counts }: { label: string; counts: EditRequestCounts }) {
  const parts = [
    { text: "Approved", value: counts.approved, tone: "text-green-700" },
    { text: "Rejected", value: counts.rejected, tone: "text-rose-700" },
    { text: "Waiting", value: counts.pending, tone: "text-amber-700" },
    { text: "Cancelled", value: counts.cancelled, tone: "text-gray-500" },
  ];
  return (
    <div className="rounded-lg border border-gray-100 bg-slate-50 p-3">
      <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">{label}</p>
      <p className="mt-1 text-xl font-bold text-gray-900">
        {counts.received} <span className="text-sm font-medium text-gray-500">request(s) received</span>
      </p>
      <p className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs">
        {parts.map((p) => (
          <span key={p.text} className={p.tone}>
            {p.text} <b>{p.value}</b>
          </span>
        ))}
      </p>
    </div>
  );
}

function RequestBadge({ request }: { request: FeeEditRequest }) {
  const styles: Record<string, [string, string]> = {
    pending: ["bg-amber-100 text-amber-800", "Waiting for admin"],
    approved: ["bg-green-100 text-green-700", "Approved: edit amounts"],
    rejected: ["bg-rose-100 text-rose-700", "Rejected"],
    cancelled: ["bg-gray-100 text-gray-600", "Cancelled"],
    used: ["bg-blue-100 text-blue-700", "Amounts changed"],
    expired: ["bg-gray-100 text-gray-600", "Approval expired"],
  };
  const [cls, label] = styles[request.status] ?? ["bg-gray-100 text-gray-600", request.status];
  return <span className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold ${cls}`}>{label}</span>;
}

function Modal({
  title,
  subtitle,
  onClose,
  children,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/40 p-4">
      <div role="dialog" aria-modal="true" aria-label={title} className="w-full max-w-2xl rounded-2xl border border-gray-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b p-5">
          <div>
            <h2 className="text-lg font-bold text-gray-900">{title}</h2>
            {subtitle && <p className="mt-1 text-sm text-gray-500">{subtitle}</p>}
          </div>
          <button onClick={onClose} className="rounded-lg p-2 text-gray-500 hover:bg-gray-100" aria-label="Close dialog">
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="block text-sm font-medium text-gray-700">{label}</span>
      {children}
    </label>
  );
}

function ModalButtons({ saving, label, onCancel }: { saving: boolean; label: string; onCancel: () => void }) {
  return (
    <div className="flex justify-end gap-3 border-t pt-4">
      <button
        type="button"
        onClick={onCancel}
        className="rounded-lg border px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50"
      >
        Cancel
      </button>
      <button
        type="submit"
        disabled={saving}
        className="rounded-lg finance-action bg-[#27348b] px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
      >
        {saving ? "Saving..." : label}
      </button>
    </div>
  );
}
