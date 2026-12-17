import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  MessageSquare,
  Search,
  Plus,
  Send,
  Inbox,
  Mail,
  MailOpen,
  X,
  ArrowLeft,
  Clock3,
  CheckCheck,
  AlertCircle,
  RefreshCw,
} from "lucide-react";

import DotsLoader from "../../components/common/DotsLoader";
import {
  getMessageContacts,
  getLinkedMessage,
  getMessages,
  getUnreadCount,
  markAllMessagesRead,
  markMessageRead,
  sendMessage,
  type Message,
  type MessagePortal,
  type MessageContact,
  type RecipientSummary,
} from "../../../api/common/messageApi";

type MessageFolder = "Inbox" | "Sent";

// Default portal; Admin > Messages renders this page with portal="admin"

const ROLE_LABELS: Record<string, string> = {
  admin: "Admin",
  teacher: "Teacher",
  student: "Student",
  parent: "Parent",
  accountant: "Accountant",
  librarian: "Librarian",
};

function roleText(roles: string[]) {
  return roles.map((r) => ROLE_LABELS[r]).filter(Boolean).join(", ");
}

function initials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

function errorText(err: unknown, fallback: string) {
  return err instanceof Error && err.message ? err.message : fallback;
}

const formatDate = (value: string) =>
  new Date(value).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

type Loaded = {
  key: number;
  inbox: Message[];
  sent: Message[];
  inboxTotal: number;
  sentTotal: number;
  unread: number;
  contacts: MessageContact[];
  recipientSummary: RecipientSummary | null;
  error: string | null;
};

function plural(count: number, word: string) {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

// Why students / parents of the teacher's class may be missing from the list
function recipientHint(summary: RecipientSummary | null, contacts: MessageContact[]) {
  if (!summary) return "";
  if (summary.class_teacher_sections === 0) {
    return "Students and parents are listed for the sections where you are the class teacher. You are not the class teacher of any section.";
  }
  const missingStudents = summary.students - summary.students_with_login;
  const missingParents = summary.guardians - summary.guardians_with_login;
  if (missingStudents <= 0 && missingParents <= 0) {
    return contacts.some((c) => c.roles.includes("student") || c.roles.includes("parent"))
      ? ""
      : "No students are enrolled in your class yet.";
  }
  return `Only people with an active login can receive messages: ${summary.students_with_login} of ${plural(summary.students, "student")} and ${summary.guardians_with_login} of ${plural(summary.guardians, "parent")} in your class have one. Ask the school admin to create the missing logins.`;
}

type Compose = {
  receiverId: string;
  receiverName: string; // shown when replying to someone not in the contact list
  subject: string;
  body: string;
  replyToId: string | null;
};

const emptyCompose: Compose = { receiverId: "", receiverName: "", subject: "", body: "", replyToId: null };

export default function TeacherMessages({ portal = "teacher" }: { portal?: Extract<MessagePortal, "teacher" | "admin" | "accountant" | "library" | "student"> } = {}) {
  const PORTAL = portal;
  const isAdmin = portal === "admin";
  // Student: can message the school admins and their own class teacher
  const isStudent = portal === "student";
  // Accountant and librarian: can message school staff only (no students / parents)
  const isAccountant = portal === "accountant";
  const isLibrarian = portal === "library";
  const isOfficeStaff = isAccountant || isLibrarian;
  const [reloadKey, setReloadKey] = useState(0);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const openId = searchParams.get("open");
  const [selectedFolder, setFolder] = useState<MessageFolder>("Inbox");
  const folder = openId ? "Inbox" : selectedFolder;
  const [search, setSearch] = useState("");
  const [selectedMessageId, setSelectedMessageId] = useState<string | null>(null);
  const [showCompose, setShowCompose] = useState(false);
  const [compose, setCompose] = useState<Compose>(emptyCompose);
  const [contactSearch, setContactSearch] = useState("");
  const [sending, setSending] = useState(false);
  const [composeError, setComposeError] = useState("");
  const [messageNotice, setMessageNotice] = useState("");
  const [markingAll, setMarkingAll] = useState(false);

  useEffect(() => {
    let cancelled = false;

    Promise.all([
      getMessages(PORTAL, "inbox"),
      getMessages(PORTAL, "sent"),
      getUnreadCount(PORTAL),
      getMessageContacts(PORTAL),
    ])
      .then(([inbox, sent, unread, contacts]) => {
        if (cancelled) return;
        setLoaded({
          key: reloadKey,
          inbox: inbox.records,
          sent: sent.records,
          inboxTotal: inbox.pagination.total,
          sentTotal: sent.pagination.total,
          unread,
          contacts: contacts.records,
          recipientSummary: contacts.recipient_summary ?? null,
          error: null,
        });
      })
      .catch((err) => {
        if (cancelled) return;
        setLoaded((prev) => ({
          key: reloadKey,
          inbox: prev?.inbox ?? [],
          sent: prev?.sent ?? [],
          inboxTotal: prev?.inboxTotal ?? 0,
          sentTotal: prev?.sentTotal ?? 0,
          unread: prev?.unread ?? 0,
          contacts: prev?.contacts ?? [],
          recipientSummary: prev?.recipientSummary ?? null,
          error: errorText(err, "Could not load messages"),
        }));
      });

    return () => {
      cancelled = true;
    };
  }, [reloadKey, PORTAL]);

  const reload = () => setReloadKey((k) => k + 1);
  const inbox = useMemo(() => loaded?.inbox ?? [], [loaded]);
  const sent = useMemo(() => loaded?.sent ?? [], [loaded]);
  const contacts = useMemo(() => loaded?.contacts ?? [], [loaded]);
  const inboxUnread = loaded?.unread ?? 0;

  const folderMessages = useMemo(() => {
    const query = search.trim().toLowerCase();
    return (folder === "Inbox" ? inbox : sent).filter((message) =>
      !query ||
      `${message.sender_name} ${message.receiver_name} ${message.subject ?? ""} ${message.body}`
        .toLowerCase()
        .includes(query)
    );
  }, [inbox, sent, folder, search]);

  const filteredContacts = useMemo(() => {
    const query = contactSearch.trim().toLowerCase();
    return contacts.filter((c) => !query || `${c.full_name} ${roleText(c.roles)}`.toLowerCase().includes(query));
  }, [contacts, contactSearch]);

  const [linked, setLinked] = useState<Message | null>(null);
  const selectedMessage = [...inbox, ...sent].find((message) => message.id === selectedMessageId)
    ?? (linked?.id === selectedMessageId ? linked : undefined);

  const openMessage = (message: Message) => {
    setSelectedMessageId(message.id);
    setMessageNotice("");

    if (folder === "Inbox" && !message.is_read) {
      // Show it as read straight away, then tell the backend
      setLoaded((prev) =>
        prev
          ? {
              ...prev,
              unread: Math.max(0, prev.unread - 1),
              inbox: prev.inbox.map((m) => (m.id === message.id ? { ...m, is_read: true } : m)),
            }
          : prev
      );
      markMessageRead(PORTAL, message.id).catch(() => reload());
    }
  };

  // Opened from a bell notification (?open=<message id>): show that message once the inbox is loaded
  useEffect(() => {
    if (!openId || !loaded || loaded.key !== reloadKey || loaded.error) return;
    const controller = new AbortController();
    getLinkedMessage(PORTAL, openId, controller.signal).then(message => {
      if (controller.signal.aborted) return;
      setFolder("Inbox");
      setSearch("");
      setLinked(message);
      openMessage(message);
      if (!loaded.inbox.some(m => m.id === openId)) reload();
    }).catch(() => {
      if (!controller.signal.aborted) setMessageNotice("Could not open this message.");
    }).finally(() => {
      if (!controller.signal.aborted) setSearchParams(params => {
        params.delete("open");
        return params;
      }, { replace: true });
    });
    return () => controller.abort();
    // openMessage is recreated every render; run only when a new id arrives or the inbox loads
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openId, loaded, PORTAL, reloadKey]);

  const markAllRead = async () => {
    setMarkingAll(true);
    try {
      await markAllMessagesRead(PORTAL);
      setMessageNotice("All messages marked as read.");
      reload();
    } catch (err) {
      setMessageNotice(errorText(err, "Could not mark messages as read"));
    } finally {
      setMarkingAll(false);
    }
  };

  const openCompose = (preset: Partial<Compose> = {}) => {
    setCompose({ ...emptyCompose, ...preset });
    setContactSearch("");
    setComposeError("");
    setMessageNotice("");
    setShowCompose(true);
    setSelectedMessageId(null);
  };

  const submitMessage = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!compose.receiverId) {
      setComposeError("Choose who to send the message to.");
      return;
    }

    setSending(true);
    setComposeError("");
    try {
      const sentMessage = await sendMessage(PORTAL, {
        receiver_user_id: compose.receiverId,
        subject: compose.subject.trim() || undefined,
        body: compose.body.trim(),
        reply_to_message_id: compose.replyToId ?? undefined,
      });
      setShowCompose(false);
      setFolder("Sent");
      setSearch("");
      setSelectedMessageId(sentMessage.id);
      setMessageNotice("Message sent.");
      reload();
    } catch (err) {
      setComposeError(errorText(err, "Could not send the message"));
    } finally {
      setSending(false);
    }
  };

  // Full-page loader (same as the dashboard) on the first load
  if (!loaded) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center bg-slate-50 p-6">
        <DotsLoader block size="lg" label="Loading messages" />
      </div>
    );
  }

  const refreshing = loaded.key !== reloadKey;
  const replyContact = compose.receiverId && !contacts.some((c) => c.id === compose.receiverId);

  return (
    <div data-message-portal={PORTAL} className="min-h-screen bg-slate-50 p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="mb-2 flex items-center gap-2 text-sm font-medium text-indigo-600">
              <MessageSquare size={18} />
              {isAdmin
                ? "Admin / Communication"
                : isAccountant
                  ? "Accountant / Communication"
                  : isLibrarian
                    ? "Library / Communication"
                    : isStudent
                      ? "Student Portal"
                      : "Teacher Portal"}
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Messages</h1>
            <p className="mt-1 text-sm text-slate-500">
              Communicate with parents, students, and school administration.
            </p>
          </div>

          <button
            onClick={() => openCompose()}
            data-compose
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#27348b] px-4 py-3 text-sm font-semibold text-white shadow-sm"
          >
            <Plus size={18} />
            Compose Message
          </button>
        </div>

        {messageNotice && (
          <div role="status" className="flex items-center justify-between gap-3 rounded-xl border border-indigo-100 bg-indigo-50 px-4 py-3 text-sm text-indigo-800">
            <span>{messageNotice}</span>
            <button onClick={() => setMessageNotice("")} aria-label="Dismiss message" className="rounded-md p-1 hover:bg-indigo-100">
              <X size={16} />
            </button>
          </div>
        )}

        {loaded.error && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            <span className="flex items-center gap-2">
              <AlertCircle size={17} />
              {loaded.error}
            </span>
            <button onClick={reload} className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700">
              <RefreshCw size={14} />
              Try again
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <StatCard title="Inbox Messages" value={loaded.inboxTotal} icon={<Inbox size={20} />} tone="indigo" />
          <StatCard title="Unread Messages" value={inboxUnread} icon={<Mail size={20} />} tone="amber" />
          <StatCard title="Sent Messages" value={loaded.sentTotal} icon={<Send size={20} />} tone="green" />
        </div>

        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-col gap-4 border-b border-slate-100 p-4 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                {(["Inbox", "Sent"] as MessageFolder[]).map((name) => (
                  <button
                    key={name}
                    onClick={() => {
                      setFolder(name);
                      setSelectedMessageId(null);
                      setSearch("");
                    }}
                    className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
                      folder === name ? "bg-[#27348b] text-white" : "border border-slate-200 text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    {name === "Inbox" ? <Inbox size={17} /> : <Send size={17} />}
                    {name}
                    {name === "Inbox" && inboxUnread > 0 && (
                      <span className={`rounded-full px-2 py-0.5 text-xs ${folder === "Inbox" ? "bg-white/20 text-white" : "bg-amber-100 text-amber-800"}`}>
                        {inboxUnread}
                      </span>
                    )}
                  </button>
                ))}
                {refreshing && <DotsLoader size="sm" label="Refreshing…" />}
              </div>

              {folder === "Inbox" && inboxUnread > 0 && (
                <button
                  onClick={markAllRead}
                  disabled={markingAll}
                  className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-indigo-600 hover:bg-indigo-50 disabled:opacity-60"
                >
                  {markingAll ? <DotsLoader size="sm" tone="inherit" decorative /> : <CheckCheck size={15} />}
                  Mark all as read
                </button>
              )}
            </div>

            <div className="relative max-w-xl">
              <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search name, subject or message..."
                className="w-full rounded-xl border border-slate-200 py-3 pl-10 pr-3 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              />
            </div>
          </div>

          {selectedMessage ? (
            <div className="p-4 sm:p-6">
              <button
                onClick={() => setSelectedMessageId(null)}
                className="mb-5 inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-indigo-600 hover:bg-indigo-50"
              >
                <ArrowLeft size={17} />
                Back to {folder}
              </button>

              <div key={selectedMessage.id} data-message-detail className="rounded-2xl border border-slate-200 p-5 sm:p-7">
                <h2 className="text-xl font-bold text-slate-900">{selectedMessage.subject || "(No subject)"}</h2>
                <div className="mt-4 flex items-start gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-indigo-50 font-bold text-indigo-700">
                    {initials(selectedMessage.sender_name)}
                  </div>
                  <div>
                    <p className="font-semibold capitalize text-slate-900">{selectedMessage.sender_name}</p>
                    <p className="mt-1 text-sm capitalize text-slate-500">To: {selectedMessage.receiver_name}</p>
                    <p className="mt-1 text-xs text-slate-400">
                      {formatDate(selectedMessage.sent_at)}
                      {folder === "Sent" && (selectedMessage.is_read ? " · Read" : " · Not read yet")}
                    </p>
                  </div>
                </div>

                <div className="my-6 border-t border-slate-100" />

                <p className="whitespace-pre-wrap text-sm leading-7 text-slate-700">{selectedMessage.body}</p>

                {folder === "Inbox" && (
                  <div className="mt-7 border-t border-slate-100 pt-5">
                    <button
                      onClick={() =>
                        openCompose({
                          receiverId: selectedMessage.sender_user_id,
                          receiverName: selectedMessage.sender_name,
                          subject: selectedMessage.subject
                            ? selectedMessage.subject.startsWith("Re:")
                              ? selectedMessage.subject
                              : `Re: ${selectedMessage.subject}`.slice(0, 200)
                            : "",
                          replyToId: selectedMessage.id,
                        })
                      }
                      className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
                    >
                      <Send size={16} />
                      Reply
                    </button>
                  </div>
                )}
              </div>
            </div>
          ) : folderMessages.length === 0 ? (
            <div className="px-6 py-16 text-center">
              <MailOpen size={34} className="mx-auto mb-3 text-slate-300" />
              <p className="font-semibold text-slate-700">No messages found</p>
              <p className="mt-1 text-sm text-slate-500">
                {search ? "Try another search." : folder === "Inbox" ? "Your inbox is empty." : "You have not sent any messages yet."}
              </p>
            </div>
          ) : (
            <div key={folder} data-message-list className="divide-y divide-slate-100">
              {folderMessages.map((message) => {
                const unread = folder === "Inbox" && !message.is_read;
                const displayName = folder === "Inbox" ? message.sender_name : message.receiver_name;

                return (
                  <button
                    type="button"
                    key={message.id}
                    data-unread={unread}
                    onClick={() => openMessage(message)}
                    className={`flex w-full flex-col gap-3 px-4 py-5 text-left transition hover:bg-slate-50 sm:flex-row sm:items-start sm:px-6 ${
                      unread ? "bg-indigo-50/40" : "bg-white"
                    }`}
                  >
                    <div className="flex shrink-0 items-center gap-3 sm:w-52">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-sm font-bold text-indigo-700">
                        {initials(displayName)}
                      </div>
                      <div className="min-w-0">
                        <p className={`truncate text-sm capitalize ${unread ? "font-bold text-slate-900" : "font-medium text-slate-700"}`}>
                          {folder === "Sent" ? `To: ${displayName}` : displayName}
                        </p>
                        <p className="mt-1 text-xs text-slate-400">{formatDate(message.sent_at)}</p>
                      </div>
                    </div>

                    <div className="min-w-0 flex-1 sm:pt-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`text-sm ${unread ? "font-bold text-slate-900" : "font-semibold text-slate-700"}`}>
                          {message.subject || "(No subject)"}
                        </span>
                        {unread && (
                          <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-xs font-semibold text-indigo-700">Unread</span>
                        )}
                      </div>
                      <p className="mt-1 line-clamp-2 text-sm leading-6 text-slate-500">{message.body}</p>
                    </div>

                    <div className="flex shrink-0 items-center gap-2 self-end text-xs text-slate-400 sm:self-center">
                      {unread ? <Mail size={16} className="text-indigo-600" /> : <CheckCheck size={16} className={folder === "Sent" && message.is_read ? "text-indigo-500" : ""} />}
                      <Clock3 size={14} />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {showCompose && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget && !sending) setShowCompose(false);
            }}
          >
            <div role="dialog" aria-modal="true" aria-labelledby="compose-title" className="my-6 w-full max-w-2xl rounded-2xl bg-white shadow-xl">
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 sm:px-6">
                <div>
                  <h2 id="compose-title" className="text-lg font-bold text-slate-900">
                    {compose.replyToId ? "Reply" : "Compose Message"}
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    {isAdmin
                      ? "You can message staff, students and parents of the school."
                      : isOfficeStaff
                        ? "You can message the school's admins, teachers, accountants and librarians."
                        : isStudent
                          ? "You can message the school admins and your class teacher."
                          : "You can message school staff, and the students / parents of your class."}
                  </p>
                </div>
                <button onClick={() => setShowCompose(false)} disabled={sending} aria-label="Close compose window" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100">
                  <X size={20} />
                </button>
              </div>

              <form onSubmit={submitMessage} className="space-y-4 p-5 sm:p-6">
                <div>
                  <label htmlFor="message-recipient" className="mb-1.5 block text-sm font-medium text-slate-700">
                    Recipient *
                  </label>
                  {compose.replyToId ? (
                    <p className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 text-sm capitalize text-slate-700">
                      {compose.receiverName}
                    </p>
                  ) : (
                    <>
                      {contacts.length > 8 && (
                        <input
                          value={contactSearch}
                          onChange={(event) => setContactSearch(event.target.value)}
                          placeholder="Search contacts..."
                          aria-label="Search contacts"
                          className="mb-2 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                        />
                      )}
                      <select
                        id="message-recipient"
                        required
                        value={compose.receiverId}
                        onChange={(event) => setCompose({ ...compose, receiverId: event.target.value })}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm capitalize outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                      >
                        <option value="">{contacts.length ? "Select recipient" : "No contacts available"}</option>
                        {replyContact && <option value={compose.receiverId}>{compose.receiverName}</option>}
                        {filteredContacts.map((contact) => (
                          <option key={contact.id} value={contact.id}>
                            {contact.full_name}
                            {roleText(contact.roles) ? ` (${roleText(contact.roles)})` : ""}
                          </option>
                        ))}
                      </select>
                      {!isAdmin && !isOfficeStaff && !isStudent && recipientHint(loaded?.recipientSummary ?? null, contacts) && (
                        <p className="mt-1.5 text-xs text-slate-500">
                          {recipientHint(loaded?.recipientSummary ?? null, contacts)}
                        </p>
                      )}
                    </>
                  )}
                </div>

                <div>
                  <label htmlFor="message-subject" className="mb-1.5 block text-sm font-medium text-slate-700">
                    Subject
                  </label>
                  <input
                    id="message-subject"
                    maxLength={200}
                    value={compose.subject}
                    onChange={(event) => setCompose({ ...compose, subject: event.target.value })}
                    placeholder="Enter message subject"
                    className="w-full rounded-xl border border-slate-200 px-3 py-3 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                  />
                </div>

                <div>
                  <label htmlFor="message-body" className="mb-1.5 block text-sm font-medium text-slate-700">
                    Message *
                  </label>
                  <textarea
                    id="message-body"
                    required
                    rows={6}
                    maxLength={10000}
                    value={compose.body}
                    onChange={(event) => setCompose({ ...compose, body: event.target.value })}
                    placeholder="Write your message..."
                    className="w-full resize-y rounded-xl border border-slate-200 px-3 py-3 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                  />
                </div>

                {composeError && (
                  <p className="flex items-center gap-2 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">
                    <AlertCircle size={16} />
                    {composeError}
                  </p>
                )}

                <div className="flex flex-col-reverse justify-end gap-3 border-t border-slate-100 pt-4 sm:flex-row">
                  <button
                    type="button"
                    onClick={() => setShowCompose(false)}
                    disabled={sending}
                    className="rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={sending}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#27348b] px-5 py-3 text-sm font-semibold text-white disabled:opacity-60"
                  >
                    {sending ? <DotsLoader size="sm" tone="inherit" decorative /> : <Send size={16} />}
                    Send Message
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function StatCard({
  title,
  value,
  icon,
  tone,
}: {
  title: string;
  value: number;
  icon: React.ReactNode;
  tone: "indigo" | "amber" | "green";
}) {
  const tones = {
    indigo: "bg-indigo-50 text-indigo-600",
    amber: "bg-amber-50 text-amber-600",
    green: "bg-emerald-50 text-emerald-600",
  };

  return (
    <div data-mail-stat={tone} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-slate-500">{title}</p>
          <p className="mt-2 text-2xl font-bold text-slate-900">{value}</p>
        </div>
        <div
          className={`flex h-11 w-11 items-center justify-center rounded-xl ${tones[tone]}`}
        >
          {icon}
        </div>
      </div>
    </div>
  );
}
