import { DataTable as RecordsTable, ReportToolbar } from "../../components/common/ErpUI";
import InvoiceGeneration from "./InvoiceGeneration";
import { useState } from "react";
import { getChallan, getInvoices, studentName } from "../../../api/accountant/accountantApi";
import type { Challan, Invoice } from "../../../api/accountant/accountantApi";
import Pagination from "../../components/common/Pagination";
import { money } from "./feeFormat";
import { AccountantPageLoader, btn, card, Head, inputCls, LongId, RequestStatus } from "./feesShared";
import { useAccountantData } from "./useAccountantData";

export default function InvoiceList({ challans = false }: { challans?: boolean }) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [selected, setSelected] = useState<Invoice>();
  const [generating, setGenerating] = useState(false);
  const request = useAccountantData(async () => getInvoices({ search, page, limit }), [search, page, limit]);
  const document = useAccountantData(async () =>
    selected && challans ? getChallan(selected.id) : undefined, [selected, challans]);
  const pagination = request.data?.pagination;

  if (request.initialLoading) return <AccountantPageLoader label={challans ? "Loading fee challans" : "Loading student fee bills"} />;

  return <div className="space-y-6 bg-slate-50 p-6">
    <Head title={challans ? "Fee Challan" : "Student Fee Bills"} sub="Search and print student fee documents." />
    {selected ? <>
      <button className={btn + " finance-action utility print:hidden"} onClick={() => setSelected(undefined)}>Back to list</button>
      {challans ? <>
        <RequestStatus {...document} />
        {document.data && <InvoiceDocument invoice={selected} challan={document.data} />}
      </> : <InvoiceDocument invoice={selected} />}
    </> : <>
      {generating && <InvoiceGeneration onCreated={invoice => { setGenerating(false); setSelected(invoice); request.reload(); }} />}
      <ReportToolbar>
        <input className={inputCls} aria-label="Search invoices" placeholder="Search by student name, admission no. or invoice no." value={search} onChange={event => { setSearch(event.target.value); setPage(1); }} />
        {!challans && <button className={btn + " finance-action ml-auto"} onClick={() => setGenerating(value => !value)}>{generating ? "Close bill form" : "Generate bill"}</button>}
      </ReportToolbar>
      <RequestStatus {...request} />
      {request.data && <RecordsTable columns={["Invoice", "Student", "Academic year", "Due date", "Total", "Outstanding", "Status", "Action"]} rows={request.data.invoices.map(invoice => ({
        id: invoice.id,
        cells: [<LongId value={invoice.invoice_no} />, studentName(invoice.students), invoice.academic_years.name, invoice.due_date?.slice(0, 10) ?? "—",
          money(invoice.total_amount), money(invoice.outstanding_amount), invoice.payment_status.replaceAll("_", " "),
          <button className={btn + " finance-action utility"} onClick={() => setSelected(invoice)}>View</button>],
      }))} />}
      {pagination && <Pagination numbered currentPage={page} pageSize={limit} totalPages={pagination.totalPages} totalItems={pagination.total} onPageChange={setPage} onPageSizeChange={setLimit} />}
    </>}
  </div>;
}

function InvoiceDocument({ invoice, challan }: { invoice: Invoice; challan?: Challan }) {
  const items = challan?.items ?? invoice.invoice_items;
  return <section className={card + " space-y-4 p-6"}>
    {challan?.school && <><h2 className="text-xl font-semibold">{challan.school.name}</h2><p>{challan.school.address}</p></>}
    {/* Long document numbers (CH-INV-<date>-<32 chars>) wrap instead of running off narrow screens */}
    <h2 className="break-all text-lg font-semibold">{challan?.challan_no ?? invoice.invoice_no}</h2>
    <p>{studentName(invoice.students)} · {invoice.students.admission_no} · {invoice.academic_years.name}</p>
    <p className="break-all">Invoice {invoice.invoice_no} · Due {invoice.due_date?.slice(0, 10) ?? "—"}</p>
    <RecordsTable columns={["Description", "Amount"]} rows={items.map(item => ({ id: item.id, cells: [item.description ?? "Fee", money(item.line_total)] }))} />
    <p>Total {money(invoice.total_amount)} · Paid {money(invoice.paid_amount)} · Balance {money(challan?.amount_payable ?? invoice.outstanding_amount)}</p>
    <button className={btn + " finance-action utility print:hidden"} onClick={() => window.print()}>Print</button>
  </section>;
}
