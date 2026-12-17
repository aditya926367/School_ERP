import { DataTable as RecordsTable } from "../../components/common/ErpUI";
import { useState } from "react";
import { CalendarDays, CircleCheck, CircleAlert, Clock3 } from "lucide-react";
import { clearBankAmount, getReconciliationDays, saveBankAmount } from "../../../api/accountant/accountantApi";
import type { ReconciliationDay } from "../../../api/accountant/accountantApi";
import { DateRangeFields } from "./DateRangeFields";
import { useMonthRange } from "./useAccountantData";
import { money } from "./feeFormat";
import { AccountantPageLoader, btn, Head, inputCls, RequestStatus } from "./feesShared";
import { errorMessage, useAccountantData } from "./useAccountantData";

const results = {
  matched: { label: "Matched", Icon: CircleCheck, color: "border-emerald-700 bg-emerald-50 text-emerald-900" },
  mismatch: { label: "Mismatch", Icon: CircleAlert, color: "border-rose-700 bg-rose-50 text-rose-900" },
  not_entered: { label: "Not entered", Icon: Clock3, color: "border-amber-700 bg-amber-50 text-amber-900" },
};

const metrics = [
  { key: "days", label: "Total days", Icon: CalendarDays, color: "border-blue-700 bg-blue-50 text-blue-900" },
  { key: "matched", ...results.matched },
  { key: "mismatch", ...results.mismatch },
  { key: "not_entered", ...results.not_entered },
] as const;

function BankAmount({ row, reload }: { row: ReconciliationDay; reload: () => void }) {
  const [amount, setAmount] = useState(row.bank_amount ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  return <form className="flex min-w-56 flex-wrap gap-2" onSubmit={async event => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (amount === "") await clearBankAmount(row.date);
      else await saveBankAmount(row.date, amount);
      reload();
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }}>
    <input aria-label={`Bank amount for ${row.date}`} type="number" min="0" step="0.01" value={amount} onChange={event => setAmount(event.target.value)} className={`${inputCls} w-36`} />
    <button className={btn + " finance-action disabled:opacity-50"} disabled={busy || amount === (row.bank_amount ?? "")}>{amount === "" ? "Clear" : "Save"}</button>
    {error && <p className="w-full text-rose-700" role="alert">{error}</p>}
  </form>;
}

export default function Reconciliation() {
  const range = useMonthRange();
  const { from, to } = range;
  const request = useAccountantData(async () =>
    from && to ? getReconciliationDays({ from_date: from, to_date: to }) : undefined,
    [from, to],
  );
  if (request.initialLoading) return <AccountantPageLoader label="Loading reconciliation" />;

  const summary = request.data?.summary;
  return <div className="min-w-0 space-y-6 bg-slate-50 p-3 sm:p-6">
    <Head title="Reconciliation" sub="Compare the recorded daily collection against the bank statement." />
    <DateRangeFields {...range} />
    <RequestStatus {...request} />
    {summary && <dl aria-label="Reconciliation summary" className="grid grid-flow-col auto-cols-[minmax(max-content,1fr)] gap-4 overflow-x-auto pb-2">
      {metrics.map(({ key, label, Icon, color }) => (
        <div key={key} className={`rounded-xl border p-5 shadow-sm ${color}`}>
          <dt className="flex items-center gap-2 text-sm font-medium">
            <span className="rounded-lg bg-white/80 p-2"><Icon size={18} aria-hidden="true" /></span>
            {label}
          </dt>
          <dd className="mt-3 text-2xl font-bold tabular-nums">{summary[key]}</dd>
        </div>
      ))}
    </dl>}
    {request.data && <div className="tabular-nums [&_th]:whitespace-nowrap [&_th]:bg-indigo-50 [&_th]:text-indigo-900 [&_tbody_tr:hover]:bg-slate-50">
      <RecordsTable columns={["Date", "Recorded", "Cash", "Non-cash", "Bank amount", "Difference", "Result"]} rows={request.data.records.map(row => ({
      id: row.date,
      cells: [
        <span className="whitespace-nowrap font-medium text-indigo-900">{row.date}</span>,
        <span className="font-semibold text-blue-900">{money(row.recorded_total)}</span>,
        <span className="text-teal-800">{money(row.cash)}</span>,
        <span className="text-violet-800">{money(row.non_cash)}</span>,
        <BankAmount key={row.bank_amount} row={row} reload={request.reload} />,
        row.difference === null ? "—" : <span className={row.result === "mismatch" ? "font-semibold text-rose-700" : "text-emerald-800"}>{money(row.difference)}</span>,
        <span className={`whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold ${results[row.result].color}`}>{results[row.result].label}</span>,
      ],
    }))} />
    </div>}
  </div>;
}
