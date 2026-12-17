// Student > Announcements and Notices
// GET /api/student/announcements and GET /api/student/notices.
// The server returns only published, unexpired items meant for students
// (school-wide, all students, or the student's own class/section).
import { useState } from "react";
import { Bell, Megaphone, Search } from "lucide-react";

import DotsLoader from "../../components/common/DotsLoader";
import { getStudentAnnouncements, getStudentNotices } from "../../../api/student/studentPortalApi";
import { EmptyState, ErrorBox, PageTitle, StatusPill } from "../../components/parent/ParentPortalUi";
import { errorMessage, formatDate, titleCase } from "../../utils/parentFormat";
import { useStudentData } from "../../utils/useStudentData";

type Tab = "announcements" | "notices";

export default function MyAnnouncements() {
  const [tab, setTab] = useState<Tab>("announcements");
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");

  const announcements = useStudentData(tab === "announcements" ? (signal) => getStudentAnnouncements(page, signal) : null, [tab, page]);
  const notices = useStudentData(tab === "notices" ? (signal) => getStudentNotices(page, signal) : null, [tab, page]);
  const current = tab === "announcements" ? announcements : notices;
  const query = search.trim().toLowerCase();
  const pg = current.data?.pagination;

  const switchTab = (next: Tab) => {
    setTab(next);
    setPage(1);
  };

  const tabClass = (t: Tab) =>
    `inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium ${tab === t ? "bg-[#27348b] text-white" : "border border-gray-200 bg-white text-gray-700"}`;

  return (
    <div className="min-h-screen space-y-6 bg-slate-50 p-4 sm:p-6">
      <PageTitle title="Announcements" subtitle="School announcements and notices for students." />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-2" role="tablist">
          <button type="button" role="tab" aria-selected={tab === "announcements"} onClick={() => switchTab("announcements")} className={tabClass("announcements")}>
            <Megaphone size={16} /> Announcements
          </button>
          <button type="button" role="tab" aria-selected={tab === "notices"} onClick={() => switchTab("notices")} className={tabClass("notices")}>
            <Bell size={16} /> Notices
          </button>
        </div>
        <div className="relative w-full sm:max-w-xs">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search this page" aria-label="Search"
            className="w-full rounded-lg border border-gray-200 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-[#27348b]" />
        </div>
      </div>

      {current.loading ? (
        <DotsLoader block label={`Loading ${tab}`} />
      ) : !current.data ? (
        <ErrorBox message={errorMessage(current.error, `Could not load ${tab}.`)} onRetry={current.retry} pending={current.pending} />
      ) : tab === "announcements" && announcements.data ? (
        (() => {
          const rows = announcements.data.records.filter((a) => !query || `${a.title} ${a.content}`.toLowerCase().includes(query));
          return rows.length === 0 ? (
            <EmptyState text={announcements.data.records.length === 0 ? "No announcements right now." : "Nothing matches your search."} />
          ) : (
            <div className="space-y-4">
              {rows.map((a) => (
                <article key={a.id} className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-semibold text-gray-900">{a.title}</h2>
                    {a.priority !== "normal" && <StatusPill status={a.priority} />}
                  </div>
                  <p className="mt-1 text-xs text-gray-500">
                    {formatDate(a.published_at)}
                    {a.class_name ? ` · For Class ${a.class_name}${a.section_name ? ` – ${a.section_name}` : ""}` : ""}
                    {a.expires_at ? ` · Until ${formatDate(a.expires_at)}` : ""}
                  </p>
                  <p className="mt-3 whitespace-pre-wrap text-sm text-gray-700">{a.content}</p>
                </article>
              ))}
            </div>
          );
        })()
      ) : notices.data ? (
        (() => {
          const rows = notices.data.records.filter((n) => !query || `${n.title} ${n.body} ${n.reference_no ?? ""}`.toLowerCase().includes(query));
          return rows.length === 0 ? (
            <EmptyState text={notices.data.records.length === 0 ? "No notices right now." : "Nothing matches your search."} />
          ) : (
            <div className="space-y-4">
              {rows.map((n) => (
                <article key={n.id} className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-semibold text-gray-900">
                      {n.title} {n.reference_no && <span className="text-xs font-normal text-gray-400">({n.reference_no})</span>}
                    </h2>
                    {n.priority !== "normal" && <StatusPill status={n.priority} />}
                  </div>
                  <p className="mt-1 text-xs text-gray-500">
                    {titleCase(n.notice_type)} · {formatDate(n.notice_date ?? n.published_at)}
                    {n.attachment_count > 0 ? ` · ${n.attachment_count} attachment${n.attachment_count === 1 ? "" : "s"} (available from the school office)` : ""}
                  </p>
                  <p className="mt-3 whitespace-pre-wrap text-sm text-gray-700">{n.body}</p>
                </article>
              ))}
            </div>
          );
        })()
      ) : null}

      {pg && pg.totalPages > 1 && (
        <div className="flex items-center justify-between text-sm">
          <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)} className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 disabled:opacity-40">Previous</button>
          <span className="text-gray-500">Page {pg.page} of {pg.totalPages}</span>
          <button type="button" disabled={page >= pg.totalPages} onClick={() => setPage(page + 1)} className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 disabled:opacity-40">Next</button>
        </div>
      )}
    </div>
  );
}
