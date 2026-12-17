import { DataTable as RecordsTable, KpiCard as Stat, ReportToolbar } from "../../components/common/ErpUI";
import CsvExport from "./CsvExport";
import { downloadCsv, loadCsvPages } from "./exportCsv";
import { useState } from "react";
import { getPendingDues, sendReminders } from "../../../api/accountant/accountantApi";
import type { DueStatus } from "../../../api/accountant/accountantApi";
import { getFeeOptions } from "../../../api/accountant/feeApi";
import Pagination from "../../components/common/Pagination";
import { money } from "./feeFormat";
import { AccountantPageLoader, btn, Head, inputCls, LongId, RequestStatus } from "./feesShared";
import { errorMessage, useAccountantData } from "./useAccountantData";

export default function PendingDues() {
  const [search, setSearch] = useState("");
  const [classId, setClassId] = useState("");
  const [status, setStatus] = useState<DueStatus>("all");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ error?: string; message?: string }>({});
  const options = useAccountantData(async () => getFeeOptions(), []);
  const request = useAccountantData(async () =>
    getPendingDues({ search, class_id: classId || undefined, due_status: status, page, limit }),
    [search, classId, status, page, limit]);
  const summary = request.data?.summary;
  const pagination = request.data?.pagination;

  async function remind(invoiceId: string) {
    setBusy(true);
    setNotice({});
    try {
      const result = await sendReminders([invoiceId]);
      setNotice({ message: result.sent_count ? "Reminder sent to linked in-app inboxes." : "A reminder already exists for today." });
    } catch (error) {
      setNotice({ error: errorMessage(error) });
    } finally {
      request.reload();
      setBusy(false);
    }
  }

  if (request.initialLoading || options.initialLoading) return <AccountantPageLoader label="Loading pending dues" />;

  return <div className="space-y-6 bg-slate-50 p-6">
    <Head title="Pending Dues" sub="Send a fee reminder to the student and linked guardians with active accounts." />
    <ReportToolbar>
      <input className={inputCls} aria-label="Search pending dues" placeholder="Search dues" value={search} onChange={event => { setSearch(event.target.value); setPage(1); }} />
      <select className={inputCls} aria-label="Class" value={classId} onChange={event => { setClassId(event.target.value); setPage(1); }}>
        <option value="">All classes</option>
        {options.data?.classes.map(row => <option key={row.id} value={row.id}>{row.name}</option>)}
      </select>
      <select className={inputCls} aria-label="Due status" value={status} onChange={event => { setStatus(event.target.value as DueStatus); setPage(1); }}>
        <option value="all">All due statuses</option><option value="overdue">Overdue</option><option value="upcoming">Upcoming</option>
        <option value="due_today">Due today</option><option value="undated">Undated</option>
      </select>
    </ReportToolbar>
    {options.error && <RequestStatus {...options} />}
    <RequestStatus {...request} />
    {notice.message && <p role="status">{notice.message}</p>}
    {notice.error && <p role="alert" className="text-red-700">{notice.error}</p>}
    {summary && <div className="grid gap-4 sm:grid-cols-3">
      <Stat label="Outstanding" value={money(summary.total_outstanding)} />
      <Stat label="Overdue" value={money(summary.total_overdue)} />
      <Stat label="Students with dues" value={String(summary.students_with_dues)} />
    </div>}
    {request.data && <CsvExport disabled={!pagination?.total} exportRows={async () => {
      const rows = await loadCsvPages(async page => {
        const data = await getPendingDues({ search, class_id: classId || undefined, due_status: status, page, limit: 100 });
        return { rows: data.invoices, totalPages: data.pagination.totalPages };
      });
      downloadCsv("pending-dues.csv", [
        ["Invoice", "Student", "Admission number", "Class", "Due date", "Outstanding", "Status"],
        ...rows.map(row => [row.invoice_no, row.student_name, row.admission_no, row.class_name, row.due_date?.slice(0, 10) ?? null,
          Number(row.outstanding_amount), row.due_status]),
      ]);
    }} />}
    {request.data && <RecordsTable columns={["Invoice", "Student", "Class", "Due date", "Outstanding", "Status", "Reminder"]} rows={request.data.invoices.map(invoice => ({
      id: invoice.invoice_id,
      cells: [<LongId value={invoice.invoice_no} />, `${invoice.student_name} · ${invoice.admission_no}`, invoice.class_name ?? "—",
        invoice.due_date?.slice(0, 10) ?? "—", money(invoice.outstanding_amount),
        <span className="due-badge">{invoice.due_status.replaceAll("_", " ")}</span>,
        invoice.reminded_today
          ? <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-800">Reminder recorded today</span>
          : <button className={btn + " finance-action"} disabled={busy} onClick={() => void remind(invoice.invoice_id)}>Send reminder</button>],
    }))} />}
    {pagination && <Pagination numbered currentPage={page} pageSize={limit} totalPages={pagination.totalPages} totalItems={pagination.total} onPageChange={setPage} onPageSizeChange={setLimit} />}
  </div>;
}
