// Admin > Notifications: the signed-in admin's own notifications (GET /api/notifications).
// Notifications are created by the system (messages, announcements, notices, fees, …);
// to tell people something new, publish an announcement or notice.

import { useCallback, useEffect, useState } from "react";
import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import {
  Bell,
  CheckCheck,
  Check,
  Info,
  CalendarDays,
  CreditCard,
  GraduationCap,
  Megaphone,
  MessageSquare,
  BookOpen,
  ClipboardCheck,
  FileText,
  Wallet,
  Receipt,
  Trash2,
} from "lucide-react";
import DotsLoader from "../../components/common/DotsLoader";
import Pagination from "../../components/common/Pagination";
import {
  getNotificationPage,
  getUnreadNotificationCount,
  markNotificationRead,
  markAllNotificationsRead,
  deleteNotification,
  isExpenseNotification,
} from "../../../api/common/notificationApi";
import type { AppNotification, NotificationType } from "../../../api/common/notificationApi";

const TYPES: { value: NotificationType; label: string }[] = [
  { value: "general", label: "General" },
  { value: "message", label: "Messages" },
  { value: "announcement", label: "Announcements" },
  { value: "notice", label: "Notices" },
  { value: "attendance", label: "Attendance" },
  { value: "homework", label: "Homework" },
  { value: "exam", label: "Exams" },
  { value: "result", label: "Results" },
  { value: "fee", label: "Fees" },
  { value: "library", label: "Library" },
  { value: "payroll", label: "Payroll" },
];

const PAGE_SIZES = [10, 20, 50];

// Where a notification leads in the admin portal
const TYPE_ROUTES: Partial<Record<NotificationType, string>> = {
  message: "/messages",
  announcement: "/announcements",
  notice: "/notices",
  attendance: "/admin/student-attendance",
  exam: "/admin/exams",
  result: "/admin/results",
  fee: "/feeCollection",
};

function timeAgo(value: string): string {
  const difference = Math.max(0, Date.now() - new Date(value).getTime());
  const minutes = Math.floor(difference / 60000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(value).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

function TypeIcon({ type }: { type: string }) {
  const icons: Record<string, ReactNode> = {
    message: <MessageSquare size={18} />,
    announcement: <Megaphone size={18} />,
    notice: <FileText size={18} />,
    attendance: <ClipboardCheck size={18} />,
    homework: <BookOpen size={18} />,
    exam: <CalendarDays size={18} />,
    result: <GraduationCap size={18} />,
    fee: <CreditCard size={18} />,
    library: <BookOpen size={18} />,
    payroll: <Wallet size={18} />,
  };
  return <>{icons[type] ?? <Info size={18} />}</>;
}

function typeStyles(type: string): string {
  if (type === "fee" || type === "payroll") return "bg-emerald-50 text-emerald-700";
  if (type === "attendance" || type === "exam") return "bg-amber-50 text-amber-700";
  if (type === "announcement" || type === "notice") return "bg-violet-50 text-violet-700";
  return "bg-indigo-50 text-indigo-700";
}

function typeLabel(type: string) {
  return TYPES.find((t) => t.value === type)?.label ?? type;
}

export default function AdminNotifications() {
  const navigate = useNavigate();

  const [records, setRecords] = useState<AppNotification[]>([]);
  const [totalItems, setTotalItems] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [unread, setUnread] = useState(0);
  const [loadedKey, setLoadedKey] = useState("");
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const [unreadOnly, setUnreadOnly] = useState(false);
  const [type, setType] = useState<"" | NotificationType>("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [markingAll, setMarkingAll] = useState(false);

  const reload = useCallback(() => setReloadKey((k) => k + 1), []);

  // Loading until the answer for these exact filters arrives
  const requestKey = JSON.stringify([type, unreadOnly, page, pageSize, reloadKey]);
  const loading = loadedKey !== requestKey;

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      getNotificationPage({ notification_type: type || undefined, unread_only: unreadOnly, page, limit: pageSize }),
      getUnreadNotificationCount(),
    ])
      .then(([data, count]) => {
        if (cancelled) return;
        setRecords(data.records);
        setTotalItems(data.pagination.total);
        setTotalPages(Math.max(1, data.pagination.totalPages));
        setUnread(count);
        setError("");
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Could not load notifications");
      })
      .finally(() => {
        if (!cancelled) setLoadedKey(requestKey);
      });
    return () => {
      cancelled = true;
    };
  }, [type, unreadOnly, page, pageSize, reloadKey, requestKey]);

  async function open(item: AppNotification) {
    if (!item.is_read) {
      // Show it as read straight away; the server call follows
      setRecords((prev) => prev.map((n) => (n.id === item.id ? { ...n, is_read: true } : n)));
      setUnread((n) => Math.max(0, n - 1));
      markNotificationRead(item.id).catch(reload);
    }
    const to = isExpenseNotification(item) ? "/expenseManagement" : TYPE_ROUTES[item.notification_type];
    if (to) navigate(to);
  }

  async function markRead(item: AppNotification) {
    setRecords((prev) => prev.map((n) => (n.id === item.id ? { ...n, is_read: true } : n)));
    setUnread((n) => Math.max(0, n - 1));
    try {
      await markNotificationRead(item.id);
      if (unreadOnly) reload();
    } catch {
      reload();
    }
  }

  // Notifications stay on this page until the admin deletes them
  async function remove(item: AppNotification) {
    if (!window.confirm(`Delete the notification "${item.title}"?`)) return;
    setRecords((prev) => prev.filter((n) => n.id !== item.id));
    setTotalItems((n) => Math.max(0, n - 1));
    if (!item.is_read) setUnread((n) => Math.max(0, n - 1));
    try {
      await deleteNotification(item.id);
      // Refill the page (and fix the totals) from the server
      reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete the notification");
      reload();
    }
  }

  async function markAll() {
    setMarkingAll(true);
    try {
      await markAllNotificationsRead();
      reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not mark notifications as read");
    } finally {
      setMarkingAll(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-50 p-4 text-slate-800 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-5xl space-y-6">
        <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="mb-2 flex items-center gap-2 text-sm font-medium text-slate-500">
              <Bell size={16} /> Administration <span>/</span> Notifications
            </div>
            <h1 className="text-3xl font-bold tracking-tight bg-gradient-to-r from-indigo-700 via-violet-600 to-fuchsia-600 bg-clip-text text-transparent">Notifications</h1>
            <p className="mt-1 text-slate-500">
              {unread > 0 ? `You have ${unread} unread notification${unread === 1 ? "" : "s"}.` : "You're all caught up."}
            </p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => navigate("/announcements")}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Megaphone size={16} /> New announcement
            </button>
            <button
              onClick={markAll}
              disabled={unread === 0 || markingAll}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 shadow-md shadow-indigo-500/20 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
            >
              <CheckCheck size={16} /> {markingAll ? "Marking…" : "Mark all as read"}
            </button>
          </div>
        </header>

        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              {(["All", "Unread"] as const).map((f) => {
                const on = (f === "Unread") === unreadOnly;
                return (
                  <button
                    key={f}
                    onClick={() => {
                      setUnreadOnly(f === "Unread");
                      setPage(1);
                    }}
                    className={`rounded-lg px-3 py-1.5 text-sm font-medium ${on ? "bg-gradient-to-r from-indigo-600 to-violet-600 shadow-md shadow-indigo-500/20 text-white" : "text-slate-600 hover:bg-slate-100"}`}
                  >
                    {f}
                    {f === "Unread" && unread > 0 ? ` (${unread})` : ""}
                  </button>
                );
              })}
              {loading && <DotsLoader size="sm" />}
            </div>
            <select
              value={type}
              onChange={(e) => {
                setType(e.target.value as "" | NotificationType);
                setPage(1);
              }}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-400"
            >
              <option value="">All categories</option>
              {TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>

          {error && (
            <p role="alert" className="m-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
              {error}
            </p>
          )}

          <ul className="divide-y divide-slate-100">
            {records.map((item) => (
              <li key={item.id} className={`flex items-start gap-4 p-4 ${item.is_read ? "" : "bg-indigo-50/40"}`}>
                <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${isExpenseNotification(item) ? "bg-emerald-50 text-emerald-700" : typeStyles(item.notification_type)}`}>
                  {isExpenseNotification(item) ? <Receipt size={18} /> : <TypeIcon type={item.notification_type} />}
                </span>
                <button type="button" onClick={() => open(item)} className="min-w-0 flex-1 text-left">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className={`text-sm ${item.is_read ? "font-medium text-slate-700" : "font-semibold text-slate-900"}`}>{item.title}</p>
                    {!item.is_read && <span className="h-2 w-2 rounded-full bg-gradient-to-r from-indigo-600 to-violet-600 shadow-md shadow-indigo-500/20" aria-label="Unread" />}
                  </div>
                  <p className="mt-1 line-clamp-2 text-sm text-slate-600">{item.body}</p>
                  <p className="mt-1.5 text-xs text-slate-400">
                    {isExpenseNotification(item) ? "Expenses" : typeLabel(item.notification_type)} · {timeAgo(item.created_at)}
                  </p>
                </button>
                {!item.is_read && (
                  <button
                    title="Mark as read"
                    onClick={() => markRead(item)}
                    className="rounded-lg p-2 text-slate-400 hover:bg-emerald-50 hover:text-emerald-700"
                  >
                    <Check size={16} />
                  </button>
                )}
                <button
                  title="Delete"
                  aria-label={`Delete notification: ${item.title}`}
                  onClick={() => remove(item)}
                  className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                >
                  <Trash2 size={16} />
                </button>
              </li>
            ))}
            {!loading && records.length === 0 && (
              <li className="px-5 py-14 text-center">
                <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                  <Bell size={22} />
                </div>
                <p className="font-semibold text-slate-700">No notifications</p>
                <p className="mt-1 text-sm text-slate-500">{unreadOnly ? "Nothing unread." : "Nothing here yet."}</p>
              </li>
            )}
          </ul>

          <Pagination
            currentPage={Math.min(page, totalPages)}
            totalPages={totalPages}
            totalItems={totalItems}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setPage(1);
            }}
            pageSizes={PAGE_SIZES}
            itemLabel="notifications"
          />
        </section>
      </div>
    </main>
  );
}
