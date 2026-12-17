// Parent > Messages
// Real messages through /api/parent/messages (see api/messageApi.ts).
// - Who a parent may write to is decided by the server (their children's
//   class teachers and school staff); the list shown is the server's.
// - Nothing is kept in the browser. The old browser-only message
//   simulation is removed from this browser and never sent.
// - A send is never retried automatically. If the result is unknown (the
//   connection dropped), the parent is asked to check Sent first.
import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Inbox, Mail, MailOpen, PenSquare, Send, X } from "lucide-react";

import DotsLoader from "../../components/common/DotsLoader";
import { ApiError } from "../../../api/common/apiClient";
import {
  getMessageContacts,
  getLinkedMessage,
  getMessages,
  markMessageRead,
  sendMessage,
  type Message,
} from "../../../api/common/messageApi";
import { PARENT_POLICIES, useParentResource } from "../../utils/parentChildSelection";
import { EmptyState, ErrorBox, PageTitle } from "../../components/parent/ParentPortalUi";
import { errorMessage, formatDateTime } from "../../utils/parentFormat";

const PORTAL = "parent" as const;
const LEGACY_KEY = "schoolerp:pages_parent_messages_tsx:conversations";

type Compose = { to: string; subject: string; body: string; replyTo: string | null };
const EMPTY: Compose = { to: "", subject: "", body: "", replyTo: null };

export default function ParentMessages() {
  const [selectedFolder, setFolder] = useState<"inbox" | "sent">("inbox");
  const [params, setParams] = useSearchParams();
  const requestedId = params.get("open");
  const folder = requestedId ? "inbox" : selectedFolder;
  const [openId, setOpenId] = useState("");
  const [compose, setCompose] = useState<Compose | null>(null);
  const [sending, setSending] = useState(false);
  // Set synchronously so a double click cannot start a second send
  const sendingRef = useRef(false);
  const [sendError, setSendError] = useState("");
  const [notice, setNotice] = useState("");
  const [readIds, setReadIds] = useState<Set<string>>(() => new Set());

  // Old simulated conversations were stored for every account on this
  // browser; remove them (they were never real messages).
  useEffect(() => {
    try {
      localStorage.removeItem(LEGACY_KEY);
    } catch {
      // storage blocked: nothing stored
    }
  }, []);

  // Messages are always asked again (never shown from the cache)
  const list = useParentResource("messages", PARENT_POLICIES.messages, [folder], (signal) => getMessages(PORTAL, folder, signal));
  const contacts = useParentResource(
    "message-contacts",
    PARENT_POLICIES.messages,
    [],
    compose ? (signal) => getMessageContacts(PORTAL, signal) : null
  );

  const messages = useMemo(() => list.data?.records ?? [], [list.data]);
  const [linked, setLinked] = useState<Message | null>(null);
  const open = messages.find((m) => m.id === openId) ?? (linked?.id === openId ? linked : null);

  function openMessage(m: Message) {
    setOpenId(m.id);
    if (folder === "inbox" && !m.is_read && !readIds.has(m.id)) {
      // Read receipts are best effort; a failure leaves it unread
      markMessageRead(PORTAL, m.id)
        .then(() => setReadIds((prev) => new Set(prev).add(m.id)))
        .catch(() => undefined);
    }
  }

  useEffect(() => {
    if (!requestedId) return;
    const controller = new AbortController();
    getLinkedMessage(PORTAL, requestedId, controller.signal).then(message => {
      if (controller.signal.aborted) return;
      setFolder("inbox");
      setCompose(null);
      setLinked(message);
      openMessage(message);
      list.retry();
    }).catch(() => {
      if (!controller.signal.aborted) setNotice("Could not open this message.");
    }).finally(() => {
      if (!controller.signal.aborted) setParams(current => {
        current.delete("open");
        return current;
      }, { replace: true });
    });
    return () => controller.abort();
    // Each notification link starts one request.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestedId]);

  function startReply(m: Message) {
    setSendError("");
    setCompose({
      to: m.sender_user_id,
      subject: m.subject ? (/^re:/i.test(m.subject) ? m.subject : `Re: ${m.subject}`) : "",
      body: "",
      replyTo: m.id,
    });
  }

  async function submit() {
    if (!compose || sendingRef.current) return;
    if (!compose.to || !compose.body.trim()) {
      setSendError("Choose who to write to and type a message.");
      return;
    }
    sendingRef.current = true;
    setSending(true);
    setSendError("");
    try {
      await sendMessage(PORTAL, {
        receiver_user_id: compose.to,
        body: compose.body.trim(),
        ...(compose.subject.trim() ? { subject: compose.subject.trim() } : {}),
        ...(compose.replyTo ? { reply_to_message_id: compose.replyTo } : {}),
      });
      setCompose(null);
      setNotice("Message sent.");
      setFolder("sent");
      list.retry();
    } catch (error) {
      if (error instanceof ApiError && error.status < 500) {
        // Refused by the server: not sent, the draft stays for editing
        setSendError(errorMessage(error, "The message could not be sent."));
      } else {
        // Unknown outcome: do not retry automatically
        setSendError(
          "We could not confirm whether the message was sent. Check your Sent folder before sending it again."
        );
      }
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  }

  const contactName = (userId: string) => contacts.data?.records.find((c) => c.id === userId)?.full_name;

  return (
    <div className="min-h-screen space-y-6 bg-slate-50 p-4 sm:p-6">
      <PageTitle title="Messages" subtitle="Write to your child's class teacher or the school office.">
        <button
          type="button"
          onClick={() => {
            setSendError("");
            setCompose({ ...EMPTY });
          }}
          className="inline-flex items-center gap-2 rounded-lg bg-[#27348b] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1f2a73]"
        >
          <PenSquare size={16} /> New message
        </button>
      </PageTitle>

      {notice && (
        <div role="status" className="flex items-center justify-between rounded-lg bg-green-50 px-4 py-3 text-sm text-green-700">
          {notice}
          <button type="button" onClick={() => setNotice("")} aria-label="Dismiss"><X size={16} /></button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[22rem_1fr]">
        <section className="rounded-xl border border-gray-200 bg-white shadow-sm">
          <div className="flex gap-2 border-b p-3" role="tablist">
            {(["inbox", "sent"] as const).map((f) => (
              <button
                key={f}
                type="button"
                role="tab"
                aria-selected={folder === f}
                onClick={() => {
                  setFolder(f);
                  setOpenId("");
                }}
                className={`inline-flex flex-1 items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium ${folder === f ? "bg-[#27348b] text-white" : "text-gray-600 hover:bg-gray-50"}`}
              >
                {f === "inbox" ? <Inbox size={16} /> : <Send size={16} />} {f === "inbox" ? "Inbox" : "Sent"}
              </button>
            ))}
          </div>
          {list.loading ? (
            <DotsLoader block label="Loading messages" />
          ) : !list.data ? (
            <div className="p-3"><ErrorBox message={errorMessage(list.error, "Could not load messages.")} onRetry={list.retry} pending={list.pending} /></div>
          ) : messages.length === 0 ? (
            <div className="p-3"><EmptyState text={folder === "inbox" ? "No messages yet." : "You haven't sent any messages."} /></div>
          ) : (
            <ul className="max-h-[60vh] divide-y overflow-y-auto">
              {messages.map((m) => {
                const unread = folder === "inbox" && !m.is_read && !readIds.has(m.id);
                return (
                  <li key={m.id}>
                    <button
                      type="button"
                      onClick={() => openMessage(m)}
                      className={`w-full px-4 py-3 text-left hover:bg-gray-50 ${openId === m.id ? "bg-blue-50" : ""}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className={`truncate text-sm ${unread ? "font-bold text-gray-900" : "font-medium text-gray-700"}`}>
                          {folder === "inbox" ? m.sender_name : `To: ${m.receiver_name}`}
                        </span>
                        {unread ? <Mail size={15} className="shrink-0 text-[#27348b]" /> : <MailOpen size={15} className="shrink-0 text-gray-300" />}
                      </div>
                      <p className="truncate text-xs text-gray-500">{m.subject || m.body}</p>
                      <p className="mt-0.5 text-[11px] text-gray-400">{formatDateTime(m.sent_at)}</p>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="min-h-[20rem] rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          {!open ? (
            <EmptyState text="Select a message to read it." />
          ) : (
            <article>
              <h2 className="text-lg font-semibold text-gray-900">{open.subject || "(No subject)"}</h2>
              <p className="mt-1 text-sm text-gray-500">
                {folder === "inbox" ? `From ${open.sender_name}` : `To ${open.receiver_name}`} · {formatDateTime(open.sent_at)}
              </p>
              <p className="mt-4 whitespace-pre-wrap text-sm text-gray-800">{open.body}</p>
              {folder === "inbox" && (
                <button type="button" onClick={() => startReply(open)} className="mt-5 inline-flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50">
                  <Send size={15} /> Reply
                </button>
              )}
            </article>
          )}
        </section>
      </div>

      {compose && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true" aria-labelledby="compose-title">
          <form
            className="w-full max-w-lg space-y-4 rounded-2xl bg-white p-6 shadow-xl"
            onSubmit={(e) => {
              e.preventDefault();
              void submit();
            }}
          >
            <div className="flex items-start justify-between">
              <h2 id="compose-title" className="text-lg font-bold text-gray-900">{compose.replyTo ? "Reply" : "New message"}</h2>
              <button type="button" onClick={() => setCompose(null)} disabled={sending} className="rounded-lg p-1 text-gray-500 hover:bg-gray-100 disabled:opacity-40" aria-label="Close">
                <X size={20} />
              </button>
            </div>

            <div>
              <label htmlFor="msg-to" className="mb-1 block text-xs font-medium text-gray-500">To</label>
              {contacts.loading ? (
                <DotsLoader size="sm" label="Loading contacts" />
              ) : contacts.error ? (
                <ErrorBox message={errorMessage(contacts.error, "Could not load contacts.")} onRetry={contacts.retry} pending={contacts.pending} />
              ) : compose.replyTo ? (
                <p className="rounded-lg bg-gray-50 px-3 py-2 text-sm">{contactName(compose.to) ?? messages.find((m) => m.id === compose.replyTo)?.sender_name ?? "Sender"}</p>
              ) : (contacts.data?.records.length ?? 0) === 0 ? (
                <p className="text-sm text-gray-500">There is no one you can message yet. Please contact the school office.</p>
              ) : (
                <select id="msg-to" value={compose.to} onChange={(e) => setCompose({ ...compose, to: e.target.value })} className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm" required>
                  <option value="">Choose a recipient</option>
                  {contacts.data?.records.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.full_name} ({c.roles.map((r) => r[0].toUpperCase() + r.slice(1)).join(", ")})
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div>
              <label htmlFor="msg-subject" className="mb-1 block text-xs font-medium text-gray-500">Subject (optional)</label>
              <input id="msg-subject" maxLength={200} value={compose.subject} onChange={(e) => setCompose({ ...compose, subject: e.target.value })} className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm" />
            </div>
            <div>
              <label htmlFor="msg-body" className="mb-1 block text-xs font-medium text-gray-500">Message</label>
              <textarea id="msg-body" rows={6} maxLength={5000} value={compose.body} onChange={(e) => setCompose({ ...compose, body: e.target.value })} className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm" required />
            </div>

            {sendError && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{sendError}</p>}

            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setCompose(null)} disabled={sending} className="rounded-lg border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 disabled:opacity-40">Cancel</button>
              <button type="submit" disabled={sending || !compose.to || !compose.body.trim()} className="inline-flex items-center gap-2 rounded-lg bg-[#27348b] px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60">
                {sending ? <DotsLoader size="sm" tone="inherit" decorative /> : <Send size={15} />} {sending ? "Sending" : "Send"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
