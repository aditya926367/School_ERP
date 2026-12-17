import DotsLoader from "../components/common/DotsLoader";
// Header bell: unread count for the signed-in user; click to see the latest notifications.
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ApiError } from "../../api/common/apiClient";
import {
  getNotifications,
  getUnreadNotificationCount,
  isExpenseNotification,
  markAllNotificationsRead,
  markNotificationRead,
  type AppNotification,
} from "../../api/common/notificationApi";
import {
  decideFeeEditRequest,
  FEE_REQUESTS_CHANGED,
  getFeeEditRequests,
  type EditRequestStatus,
} from "../../api/accountant/feeApi";
import { NOTIFICATIONS_CHANGED } from "../../api/common/messageApi";

type Decision = "approve" | "reject";

const REQUEST_STATUS_LABEL: Record<EditRequestStatus, string> = {
  pending: "Waiting for you",
  approved: "Approved",
  rejected: "Rejected",
  cancelled: "Cancelled by accountant",
  used: "Approved · amounts changed",
  expired: "Approval expired",
};

// A fee amount change request: the notification points at the request
const isFeeRequest = (n: AppNotification) =>
  n.notification_type === "fee" && n.title === "Fee amount change request" && !!n.reference_id;

// How often the badge asks the server for the unread count while the tab is visible
const REFRESH_MS = 15_000;

// Where a notification takes each role when clicked (no entry: it is only marked read)
const MESSAGE_PAGE: Record<string, string> = {
  admin: "/messages",
  teacher: "/teacher/messages",
  student: "/student/MyMessages",
  parent: "/parent/messages",
  accountant: "/accountant/messages",
  // A librarian's stored role is "library" (older sessions may have "librarian")
  library: "/library/messages",
  librarian: "/library/messages",
};

// These pages open the exact message from the notification (?open=<message id>)
const OPENS_EXACT_MESSAGE = ["teacher", "student", "parent", "accountant", "library", "librarian"];

const isReminder = (n: AppNotification) => n.notification_type === "message" && n.title === "Fee reminder";

function pageFor(notification: AppNotification, role: string): string | undefined {
  if (isExpenseNotification(notification)) {
    return role === "admin" || role === "accountant" ? "/expenseManagement" : undefined;
  }
  switch (notification.notification_type) {
    case "message":
      if (OPENS_EXACT_MESSAGE.includes(role) && notification.reference_id) {
        return `${MESSAGE_PAGE[role]}?open=${encodeURIComponent(notification.reference_id)}`;
      }
      return MESSAGE_PAGE[role];
    case "fee":
      if (role === "student" || role === "parent") return `/${role}/fee-details`;
      return role === "admin" || role === "accountant" ? "/feeStructure" : undefined;
    case "payroll":
      return role === "admin" || role === "accountant" ? "/monthlyPayroll" : undefined;
    case "announcement":
      if (role === "admin") return "/announcements";
      return ["student", "teacher", "parent"].includes(role) ? `/${role}/announcements` : undefined;
    case "notice":
      return role === "admin" ? "/notices" : undefined;
    default:
      return undefined;
  }
}

function timeAgo(iso: string) {
  const minutes = Math.floor((Date.now() - Date.parse(iso)) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} d ago`;
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

// Forbidden / not found: the school has notifications turned off, so the bell stays hidden
const isUnavailable = (error: unknown) =>
  error instanceof ApiError && (error.status === 403 || error.status === 404);

function BellIcon() {
  return (
    <svg className="h-[22px] w-[22px] text-[#2a2a63]" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
      <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
    </svg>
  );
}

// Approve / Reject under a fee amount change request (admin only)
function FeeRequestActions({ status, deciding, note, busy, error, onChoose, onNote, onBack, onConfirm }: {
  status: EditRequestStatus | undefined;
  deciding: Decision | undefined;
  note: string;
  busy: boolean;
  error: string;
  onChoose: (decision: Decision) => void;
  onNote: (note: string) => void;
  onBack: () => void;
  onConfirm: () => void;
}) {
  if (!status) return null;

  if (status !== "pending") {
    const tone = status === "rejected" || status === "expired" || status === "cancelled"
      ? "bg-slate-100 text-slate-600"
      : "bg-emerald-50 text-emerald-700";
    return (
      <div className="px-4 pb-3 pl-9">
        <span className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold ${tone}`}>
          {REQUEST_STATUS_LABEL[status]}
        </span>
      </div>
    );
  }

  if (!deciding) {
    return (
      <div className="flex gap-2 px-4 pb-3 pl-9">
        <button type="button" onClick={() => onChoose("approve")}
          className="rounded-md bg-emerald-600 px-3 py-1.5 text-[12px] font-semibold text-white hover:bg-emerald-700">
          Approve
        </button>
        <button type="button" onClick={() => onChoose("reject")}
          className="rounded-md border border-red-300 px-3 py-1.5 text-[12px] font-semibold text-red-600 hover:bg-red-50">
          Reject
        </button>
      </div>
    );
  }

  const approve = deciding === "approve";
  return (
    <form className="space-y-2 px-4 pb-3 pl-9" onSubmit={(event) => { event.preventDefault(); onConfirm(); }}>
      <p className="text-[12px] text-slate-600">
        {approve
          ? "The accountant can change the amounts once, within 7 days."
          : "The accountant will not be able to change the amounts."}
      </p>
      <textarea
        value={note}
        onChange={(event) => onNote(event.target.value)}
        maxLength={1000}
        rows={2}
        disabled={busy}
        placeholder="Note for the accountant (optional)"
        aria-label="Note for the accountant"
        className="w-full rounded-md border border-gray-200 px-2 py-1.5 text-[12px] outline-none focus:border-[#27348b]"
      />
      {error && <p role="alert" className="text-[12px] text-red-600">{error}</p>}
      <div className="flex gap-2">
        <button type="submit" disabled={busy}
          className={`rounded-md px-3 py-1.5 text-[12px] font-semibold text-white disabled:opacity-60 ${approve ? "bg-emerald-600 hover:bg-emerald-700" : "bg-red-600 hover:bg-red-700"}`}>
          {busy ? <DotsLoader size="sm" tone="inherit" label="Saving" /> : approve ? "Confirm approval" : "Confirm rejection"}
        </button>
        <button type="button" onClick={onBack} disabled={busy}
          className="rounded-md px-3 py-1.5 text-[12px] font-semibold text-slate-600 hover:bg-slate-100">
          Back
        </button>
      </div>
    </form>
  );
}

export default function NotificationBell({ role, open, onToggle, onClose }: {
  role: string;
  open: boolean;
  onToggle: () => void;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const [unavailable, setUnavailable] = useState(false);
  const [unread, setUnread] = useState(0);
  const [items, setItems] = useState<AppNotification[]>();
  const [error, setError] = useState("");
  // Admin: approve / reject fee amount change requests from the bell
  const isAdmin = role === "admin";
  const [requestStatus, setRequestStatus] = useState<Record<string, EditRequestStatus>>({});
  const [deciding, setDeciding] = useState<{ id: string; decision: Decision }>();
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");

  const refreshCount = useCallback(() => {
    getUnreadNotificationCount().then(setUnread, (err) => {
      if (isUnavailable(err)) setUnavailable(true);
    });
  }, []);

  // Keep the badge current: every 15 s while the tab is visible, and on return to the tab
  useEffect(() => {
    if (unavailable) return;
    refreshCount();
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") refreshCount();
    }, REFRESH_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") refreshCount();
    };
    window.addEventListener("focus", refreshCount);
    document.addEventListener("visibilitychange", onVisible);
    // A Messages page marked messages read: their notifications are read too
    window.addEventListener(NOTIFICATIONS_CHANGED, refreshCount);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", refreshCount);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener(NOTIFICATIONS_CHANGED, refreshCount);
    };
  }, [unavailable, refreshCount]);

  // Load the list each time the panel opens
  useEffect(() => {
    if (!open || unavailable) return;
    let active = true;
    getNotifications(20).then(
      (records) => { if (active) { setItems(records); setError(""); } },
      (err) => { if (active) setError(err instanceof Error ? err.message : "Could not load notifications."); },
    );
    // Current state of each fee request, so only pending ones get Approve / Reject
    if (isAdmin) {
      getFeeEditRequests().then(
        (requests) => {
          if (active) setRequestStatus(Object.fromEntries(requests.map((r) => [r.id, r.status])));
        },
        () => { /* fees module off: the notifications still show, without buttons */ },
      );
    }
    refreshCount();
    return () => { active = false; };
  }, [open, unavailable, refreshCount, isAdmin]);

  if (unavailable) return null;

  function openNotification(notification: AppNotification) {
    // The message read receipt clears its reminder only after the inbox opens.
    if (!isReminder(notification)) markRead(notification);
    const page = pageFor(notification, role);
    if (page) {
      onClose();
      navigate(page);
    }
  }

  function markRead(notification: AppNotification) {
    if (notification.is_read) return;
    setItems((list) => list?.map((n) => (n.id === notification.id ? { ...n, is_read: true } : n)));
    setUnread((count) => Math.max(0, count - 1));
    markNotificationRead(notification.id).catch(refreshCount);
  }

  async function decide(notification: AppNotification) {
    if (!deciding || busy) return;
    setBusy(true);
    setActionError("");
    try {
      const request = await decideFeeEditRequest(deciding.id, deciding.decision, note);
      setRequestStatus((map) => ({ ...map, [request.id]: request.status }));
      window.dispatchEvent(new Event(FEE_REQUESTS_CHANGED));
      setDeciding(undefined);
      setNote("");
      markRead(notification);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Could not save your decision.");
      // Someone may have decided it already: show its real state
      getFeeEditRequests().then(
        (requests) => setRequestStatus(Object.fromEntries(requests.map((r) => [r.id, r.status]))),
        () => {},
      );
    } finally {
      setBusy(false);
    }
  }

  async function readAll() {
    setItems((list) => list?.filter(n => !isReminder(n)).map((n) => ({ ...n, is_read: true })));
    setUnread(0);
    try {
      await markAllNotificationsRead();
    } catch {
      refreshCount();
    }
  }

  const badge = unread > 99 ? "99+" : String(unread);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={onToggle}
        className="relative rounded-lg p-2 hover:bg-gray-50"
        aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
        aria-expanded={open}
      >
        <BellIcon />
        {unread > 0 && (
          <span className="absolute right-0.5 top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold leading-none text-white">
            {badge}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-full z-[60] mt-2 w-[320px] max-w-[calc(100vw-1.5rem)] rounded-[6px] border border-gray-200 bg-white shadow-lg">
          <div className="flex items-center justify-between border-b border-gray-100 px-4 py-3">
            <p className="text-[14px] font-bold text-[#2a2a63]">Notifications</p>
            {unread > 0 && (
              <button type="button" onClick={readAll} className="text-[12px] font-semibold text-[#27348b] hover:underline">
                Mark all as read
              </button>
            )}
          </div>

          <div className="max-h-[360px] overflow-y-auto">
            {error ? (
              <p role="alert" className="px-4 py-6 text-center text-[13px] text-red-600">{error}</p>
            ) : !items ? (
              <DotsLoader block size="sm" label="Loading notifications" />
            ) : items.length === 0 ? (
              <p className="px-4 py-6 text-center text-[13px] text-slate-500">No new notifications today.</p>
            ) : (
              <ul className="divide-y divide-gray-100">
                {items.map((notification) => (
                  <li key={notification.id}>
                    <button
                      type="button"
                      onClick={() => openNotification(notification)}
                      className={`flex w-full gap-3 px-4 py-3 text-left hover:bg-[#f4f7fe] ${notification.is_read ? "" : "bg-[#f8faff]"}`}
                    >
                      <span
                        className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${notification.is_read ? "bg-transparent" : "bg-[#27348b]"}`}
                        aria-hidden="true"
                      />
                      <span className="min-w-0">
                        <span className={`block text-[13px] text-slate-800 ${notification.is_read ? "" : "font-semibold"}`}>
                          {notification.title}
                        </span>
                        <span className="mt-0.5 block text-[12px] text-slate-500">{notification.body}</span>
                        <span className="mt-1 block text-[11px] text-slate-400">{timeAgo(notification.created_at)}</span>
                      </span>
                    </button>
                    {isAdmin && isFeeRequest(notification) && (
                      <FeeRequestActions
                        status={requestStatus[notification.reference_id!]}
                        deciding={deciding?.id === notification.reference_id ? deciding.decision : undefined}
                        note={note}
                        busy={busy}
                        error={deciding?.id === notification.reference_id ? actionError : ""}
                        onChoose={(decision) => {
                          setDeciding({ id: notification.reference_id!, decision });
                          setNote("");
                          setActionError("");
                        }}
                        onNote={setNote}
                        onBack={() => { setDeciding(undefined); setActionError(""); }}
                        onConfirm={() => decide(notification)}
                      />
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Older read notifications leave the bell; the full list keeps them */}
          {isAdmin && (
            <div className="border-t border-gray-100 px-4 py-2 text-center">
              <button
                type="button"
                onClick={() => { onClose(); navigate("/admin/notifications"); }}
                className="text-[12px] font-semibold text-[#27348b] hover:underline"
              >
                View all notifications
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
