import { useState } from "react";
import { clearBankAmount, getReconciliationDays, saveBankAmount } from "../../../api/accountantApi";
import type { ReconciliationDay } from "../../../api/accountantApi";
import { DateRangeFields } from "./DateRangeFields";
import { useMonthRange } from "./useAccountantData";
import { money } from "./feeFormat";
import { AccountantPageLoader, btn, Head, inputCls, RecordsTable, RequestStatus } from "./feesShared";
import { errorMessage, useAccountantData } from "./useAccountantData";

function BankAmount({ row, reload }: { row: ReconciliationDay; reload: () => void }) {
  const [amount, setAmount] = useState(row.bank_amount ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  return <form className="flex flex-wrap gap-2" onSubmit={async event => {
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
    <button className={btn} disabled={busy || amount === (row.bank_amount ?? "")}>{amount === "" ? "Clear" : "Save"}</button>
    {error && <p role="alert">{error}</p>}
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

  return <div className="space-y-6 bg-slate-50 p-6">
    <Head title="Reconciliation" sub="Compare the recorded daily collection against the bank statement." />
    <DateRangeFields {...range} />
    <RequestStatus {...request} />
    {request.data && <RecordsTable columns={["Date", "Recorded", "Cash", "Non-cash", "Bank amount", "Difference", "Result"]} rows={request.data.records.map(row => ({
      id: row.date,
      cells: [row.date, money(row.recorded_total), money(row.cash), money(row.non_cash),
        <BankAmount key={row.bank_amount} row={row} reload={request.reload} />,
        row.difference === null ? "—" : money(row.difference), row.result.replaceAll("_", " ")],
    }))} />}
  </div>;
}
