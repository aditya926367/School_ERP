import CsvExport from "./CsvExport";
import { downloadCsv, loadCsvPages } from "./exportCsv";
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { getPaymentHistory, getReceipt, modeLabel, PAYMENT_MODES, studentName } from "../../../api/accountantApi";
import type { PaymentMode } from "../../../api/accountantApi";
import Pagination from "../../components/common/Pagination";
import { money, todayISO } from "./feeFormat";
import { AccountantPageLoader, btn, card, Head, inputCls, RecordsTable, RequestStatus, Stat } from "./feesShared";
import { useAccountantData } from "./useAccountantData";

export default function PaymentHistory({ dayBook = false }: { dayBook?: boolean }) {
  const [query, setQuery] = useSearchParams();
  const [date, setDate] = useState(todayISO);
  const [search, setSearch] = useState("");
  const [mode, setMode] = useState<PaymentMode | "">("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [selected, setSelected] = useState("");
  const from = dayBook ? date : query.get("from") || "";
  const to = dayBook ? date : query.get("to") || "";
  const filters = {
    search, payment_mode: mode || undefined, from_date: from || undefined,
    to_date: to || undefined, status: "success",
  };
  const request = useAccountantData(async () => getPaymentHistory({
    ...filters, page, limit,
  }), [search, mode, from, to, page, limit]);
  const receipt = useAccountantData(async () => selected ? getReceipt(selected) : undefined, [selected]);
  const pagination = request.data?.pagination;

  if (request.initialLoading) return <AccountantPageLoader label={dayBook ? "Loading day book" : "Loading receipts"} />;

  function changeDate(key: "from" | "to", value: string) {
    const next = new URLSearchParams(query);
    if (value) next.set(key, value);
    else next.delete(key);
    setQuery(next, { replace: true });
    setPage(1);
  }

  return <div className="space-y-6 bg-slate-50 p-6">
    <Head title={dayBook ? "Day Book Report" : "Receipts"} sub={dayBook ? "Fee collections for the selected day." : "Search and print recorded payment receipts."} />
    {selected ? <>
      <button className={btn + " print:hidden"} onClick={() => setSelected("")}>Back to payments</button>
      <RequestStatus {...receipt} />
      {receipt.data && <section className={card + " space-y-4 p-6"}>
        <h2 className="text-xl font-semibold">{receipt.data.school?.name}</h2>
        <p>{receipt.data.school?.address}</p>
        {/* Long receipt numbers wrap instead of running off narrow screens */}
        <h3 className="break-all text-lg font-semibold">Receipt {receipt.data.receipt_no}</h3>
        <p>{studentName(receipt.data.student)} · {receipt.data.student.admission_no}</p>
        <p>{receipt.data.payment_date.slice(0, 10)} · {modeLabel(receipt.data.payment_mode)} · {money(receipt.data.amount)}</p>
        {receipt.data.transaction_reference && <p>Reference {receipt.data.transaction_reference}</p>}
        <RecordsTable columns={["Invoice", "Amount applied"]} rows={receipt.data.allocations.map(row => ({
          id: row.invoice_id, cells: [<span className="break-all">{row.invoice_no}</span>, money(row.amount)],
        }))} />
        <button className={btn + " print:hidden"} onClick={() => window.print()}>Print receipt</button>
      </section>}
    </> : <>
      <div className="flex flex-wrap gap-3">
        {dayBook && <input className={inputCls} aria-label="Payment date" type="date" value={date} onChange={event => { if (event.target.value) setDate(event.target.value); setPage(1); }} />}
        {!dayBook && <>
          <label>From <input className={inputCls} type="date" value={from} max={to || undefined} onChange={event => changeDate("from", event.target.value)} /></label>
          <label>To <input className={inputCls} type="date" value={to} min={from || undefined} onChange={event => changeDate("to", event.target.value)} /></label>
        </>}
        <input className={inputCls} aria-label="Search payments" placeholder="Search payments" value={search} onChange={event => { setSearch(event.target.value); setPage(1); }} />
        <select className={inputCls} aria-label="Payment mode" value={mode} onChange={event => { setMode(event.target.value as PaymentMode | ""); setPage(1); }}>
          <option value="">All payment modes</option>
          {PAYMENT_MODES.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
      </div>
      <RequestStatus {...request} />
      {request.data && <>
        <div className="grid gap-4 sm:grid-cols-2">
          <Stat label="Collected" value={money(request.data.summary.total_collected)} />
          <Stat label="Payments" value={String(request.data.summary.successful_payment_count)} />
        </div>
        <CsvExport disabled={!pagination?.total} exportRows={async () => {
          const rows = await loadCsvPages(async page => {
            const data = await getPaymentHistory({ ...filters, page, limit: 100 });
            return { rows: data.payments, totalPages: data.pagination.totalPages };
          });
          downloadCsv(dayBook ? "day-book.csv" : "receipts.csv", [
            ["Receipt", "Student", "Admission number", "Date", "Mode", "Amount"],
            ...rows.map(row => [row.receipt_no, studentName(row.student), row.student.admission_no,
              row.payment_date.slice(0, 10), modeLabel(row.payment_mode), Number(row.amount)]),
          ]);
        }} />
        <RecordsTable columns={["Receipt", "Student", "Date", "Mode", "Amount", "Action"]} rows={request.data.payments.map(row => ({
          id: row.id, cells: [<span className="block min-w-[10rem] break-all">{row.receipt_no}</span>, `${studentName(row.student)} · ${row.student.admission_no}`,
            row.payment_date.slice(0, 10), modeLabel(row.payment_mode), money(row.amount),
            <button className={btn + " whitespace-nowrap"} onClick={() => setSelected(row.id)}>View receipt</button>],
        }))} />
      </>}
      {pagination && <Pagination currentPage={page} pageSize={limit} totalPages={pagination.totalPages} totalItems={pagination.total} onPageChange={setPage} onPageSizeChange={setLimit} />}
    </>}
  </div>;
}
