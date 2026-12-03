import { useState } from "react";
import type { FormEvent } from "react";
import {
  Headphones, Clock, CheckCircle,
  CircleOff, Plus, X,
} from "lucide-react";
import PageHeader from "../../../components/common/PageHeader";
import SummaryCard from "../../../components/common/SummaryCard";
import SearchBar from "../../../components/common/SearchBar";
import FilterSelect from "../../../components/common/FilterSelect";
import DataTable from "../../../components/common/DataTable";
import type { DataTableColumn } from "../../../components/common/DataTable";
import Pagination from "../../../components/common/Pagination";
import StatusBadge from "../../../components/common/StatusBadge";
import ActionButtons from "../../../components/common/ActionButtons";
import { getPreviewSchools } from "../utils/schoolPreviewStore";
import {
  getPreviewTickets,
  createPreviewTicket,
  updatePreviewTicket,
  ticketStatuses,
  ticketPriorities,
  ticketCategories,
} from "../utils/supportPreviewStore";
import type {
  SupportTicket, TicketForm, TicketStatus,
  TicketPriority, TicketCategory,
} from "../types/support.types";
const panel =
  "rounded-xl border border-gray-200 bg-white shadow-sm";
const primary =
  "rounded-lg bg-[#27348b] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#202b75] disabled:opacity-50";
const secondary =
  "rounded-lg border border-gray-200 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50";
const field =
  "mt-1.5 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500";
const emptyForm: TicketForm = {
  schoolId: "",
  subject: "",
  description: "",
  category: "Technical",
  priority: "Medium",
};
function loadTickets() {
  try {
    return { records: getPreviewTickets(), error: "" };
  } catch {
    return {
      records: [] as SupportTicket[],
      error: "Unable to read support preview storage.",
    };
  }
}
export default function Support() {
  const [schools] = useState(getPreviewSchools);
  const [initial] = useState(loadTickets);
  const [records, setRecords] = useState(initial.records);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [priority, setPriority] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);
  const [adding, setAdding] = useState(false);
  const [selected, setSelected] = useState<SupportTicket | null>(null);
  const [form, setForm] = useState<TicketForm>(emptyForm);
  const [nextStatus, setNextStatus] = useState<TicketStatus>("Open");
  const [reply, setReply] = useState("");
  const [error, setError] = useState(initial.error);
  const [message, setMessage] = useState("");
  function schoolName(id: string) {
    return schools.find(s => s.id === id)?.name
      ?? "School unavailable";
  }
  const filtered = records.filter(item =>
    [
      item.ticketNumber, item.subject,
      schoolName(item.schoolId), item.category,
    ].join(" ").toLowerCase()
      .includes(search.trim().toLowerCase()) &&
    (!status || status === "All" || item.status === status) &&
    (!priority || priority === "All" || item.priority === priority)
  );
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  function close() {
    setAdding(false);
    setSelected(null);
    setError(initial.error);
    setReply("");
  }
  function openTicket(ticket: SupportTicket) {
    setSelected(ticket);
    setNextStatus(ticket.status);
    setReply("");
    setError("");
    setMessage("");
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      if (adding) {
        createPreviewTicket(form);
        setMessage("Support ticket created.");
      } else if (selected) {
        if (
          nextStatus === "Closed" &&
          !window.confirm("Close this ticket permanently in preview?")
        ) return;
        updatePreviewTicket(selected.id, nextStatus, reply);
        setMessage("Support ticket updated.");
      }
      setRecords(getPreviewTickets());
      setPage(1);
      close();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to save ticket.");
    }
  }
  const columns: DataTableColumn<SupportTicket>[] = [
    {
      key: "ticket", header: "Ticket Number",
      render: row => row.ticketNumber,
    },
    {
      key: "school", header: "School",
      render: row => schoolName(row.schoolId),
    },
    {
      key: "subject", header: "Subject",
      render: row => (
        <div>
          <p className="font-medium text-gray-900">{row.subject}</p>
          <p className="text-xs text-gray-500">{row.category}</p>
        </div>
      ),
    },
    {
      key: "priority", header: "Priority",
      render: row => (
        <span className={
          row.priority === "Critical" || row.priority === "High"
            ? "font-medium text-red-700"
            : "text-gray-700"
        }>{row.priority}</span>
      ),
    },
    {
      key: "status", header: "Status",
      render: row => <StatusBadge status={row.status} />,
    },
    {
      key: "actions", header: "Actions",
      render: row => <ActionButtons onView={() => openTicket(row)} />,
    },
  ];
  const stats = [
    { label: "Total Tickets", value: records.length, icon: Headphones },
    { label: "Open", value: records.filter(t => t.status === "Open").length, icon: Clock },
    { label: "In Progress", value: records.filter(t => t.status === "In Progress").length, icon: CircleOff },
    { label: "Resolved / Closed", value: records.filter(t => ["Resolved", "Closed"].includes(t.status)).length, icon: CheckCircle },
  ];
  return (
    <div className="space-y-6">
      <PageHeader
        title="Support"
        description="Manage school support requests and ticket history."
        actions={
          <button
            disabled={!!initial.error}
            className={primary}
            onClick={() => {
              setForm({ ...emptyForm });
              setAdding(true);
              setError("");
              setMessage("");
            }}
          >
            <span className="flex items-center gap-2">
              <Plus size={18} /> Create Ticket
            </span>
          </button>
        }
      />
      <p className="text-xs text-gray-500">
        Preview support records only. Replies are not sent to schools.
      </p>
      {message && <p role="status" className="text-sm text-green-700">{message}</p>}
      {error && !adding && !selected && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <section className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map(item => {
          const Icon = item.icon;
          return (
            <SummaryCard
              key={item.label}
              label={item.label}
              value={item.value}
              icon={<Icon size={22} />}
              iconClassName="text-blue-600"
              iconBackgroundClassName="bg-blue-50"
            />
          );
        })}
      </section>
      <section className={panel}>
        <div className="space-y-4 p-5">
          <h2 className="text-lg font-semibold text-gray-900">Support Tickets</h2>
          <div className="flex flex-wrap items-center gap-3">
            <div className="w-full sm:max-w-xs">
              <SearchBar value={search} placeholder="Search tickets..."
                onChange={v => { setSearch(v); setPage(1); }} />
            </div>
            <FilterSelect value={status} options={ticketStatuses}
              placeholder="All statuses"
              onChange={v => { setStatus(v); setPage(1); }} />
            <FilterSelect value={priority} options={[...ticketPriorities]}
              placeholder="All priorities"
              onChange={v => { setPriority(v); setPage(1); }} />
            <button className={secondary} onClick={() => {
              setSearch(""); setStatus(""); setPriority(""); setPage(1);
            }}>Reset</button>
          </div>
          <div className="overflow-x-auto">
            <DataTable
              data={filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize)}
              columns={columns}
              rowKey={row => row.id}
              emptyState={<p className="py-10 text-center text-sm text-gray-500">No support tickets found.</p>}
            />
          </div>
        </div>
        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          totalItems={filtered.length}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={v => { setPageSize(v); setPage(1); }}
        />
      </section>
      {(adding || selected) && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4">
          <section role="dialog" aria-modal="true" aria-labelledby="ticket-title"
            onKeyDown={e => { if (e.key === "Escape") close(); }}
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-white shadow-lg">
            <div className="flex items-center justify-between border-b border-gray-200 p-5">
              <h2 id="ticket-title" className="text-lg font-semibold">
                {adding ? "Create Support Ticket" : selected?.ticketNumber}
              </h2>
              <button autoFocus type="button" aria-label="Close" onClick={close}><X size={20} /></button>
            </div>
            <form onSubmit={submit} className="space-y-5 p-6">
              {adding ? (
                <>
                  <label className="block text-sm font-medium">
                    School *
                    <select required className={field} value={form.schoolId}
                      onChange={e => setForm(p => ({ ...p, schoolId: e.target.value }))}>
                      <option value="">Select School</option>
                      {schools.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                    </select>
                  </label>
                  <label className="block text-sm font-medium">
                    Subject *
                    <input required maxLength={150} className={field} value={form.subject}
                      onChange={e => setForm(p => ({ ...p, subject: e.target.value }))} />
                  </label>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <label className="text-sm font-medium">
                      Category
                      <select className={field} value={form.category}
                        onChange={e => setForm(p => ({ ...p, category: e.target.value as TicketCategory }))}>
                        {ticketCategories.map(v => <option key={v}>{v}</option>)}
                      </select>
                    </label>
                    <label className="text-sm font-medium">
                      Priority
                      <select className={field} value={form.priority}
                        onChange={e => setForm(p => ({ ...p, priority: e.target.value as TicketPriority }))}>
                        {ticketPriorities.map(v => <option key={v}>{v}</option>)}
                      </select>
                    </label>
                  </div>
                  <label className="block text-sm font-medium">
                    Description *
                    <textarea required rows={5} maxLength={3000} className={field}
                      value={form.description}
                      onChange={e => setForm(p => ({ ...p, description: e.target.value }))} />
                  </label>
                </>
              ) : selected && (
                <>
                  <div className="space-y-2 rounded-lg border border-gray-200 bg-gray-50 p-4">
                    <h3 className="font-semibold">{selected.subject}</h3>
                    <p className="text-sm text-gray-500">{schoolName(selected.schoolId)}</p>
                    <p className="text-sm text-gray-500">{selected.category} | {selected.priority}</p>
                    <StatusBadge status={selected.status} />
                    <p className="whitespace-pre-wrap break-words text-sm">{selected.description}</p>
                  </div>
                  <h3 className="font-semibold">Conversation</h3>
                  {selected.replies.length === 0 && (
                    <p className="text-sm text-gray-500">No replies yet.</p>
                  )}
                  {selected.replies.map(item => (
                    <div key={item.id} className="rounded-lg border border-gray-200 p-4">
                      <p className="text-sm font-medium">{item.author}</p>
                      <p className="text-xs text-gray-500">{new Date(item.createdAt).toLocaleString("en-IN")}</p>
                      <p className="mt-3 whitespace-pre-wrap break-words text-sm">{item.message}</p>
                    </div>
                  ))}
                  {selected.status !== "Closed" && (
                    <>
                      <label className="block text-sm font-medium">
                        Update Status
                        <select className={field} value={nextStatus}
                          onChange={e => setNextStatus(e.target.value as TicketStatus)}>
                          {ticketStatuses.map(v => <option key={v}>{v}</option>)}
                        </select>
                      </label>
                      <label className="block text-sm font-medium">
                        Add Reply
                        <textarea rows={4} maxLength={2000} value={reply}
                          className={field} onChange={e => setReply(e.target.value)} />
                      </label>
                    </>
                  )}
                </>
              )}
              {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
              <div className="flex justify-end gap-3 border-t border-gray-200 pt-4">
                <button type="button" className={secondary} onClick={close}>Close</button>
                {(adding || selected?.status !== "Closed") && (
                  <button type="submit" className={primary}>
                    {adding ? "Create Ticket" : "Save Changes"}
                  </button>
                )}
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}