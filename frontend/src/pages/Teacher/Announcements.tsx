import { useEffect, useMemo, useState } from "react";
import {
  Megaphone,
  Plus,
  Search,
  Bell,
  CalendarDays,
  Users,
  Pencil,
  X,
  AlertTriangle,
  Info,
  Send,
  Archive,
  FileEdit,
  Loader2,
  AlertCircle,
  RefreshCw,
  School,
} from "lucide-react";

import DotsLoader from "../../components/common/DotsLoader";
import { getMyClasses, type MyClass } from "../../../api/teacherPortalApi";
import {
  archiveAnnouncement,
  createAnnouncement,
  getAnnouncementFeed,
  getMyAnnouncements,
  publishAnnouncement,
  updateAnnouncement,
  type AnnouncementPriority,
  type FeedAnnouncement,
  type ManagedAnnouncement,
} from "../../../api/announcementApi";

const PRIORITIES: { value: AnnouncementPriority; label: string }[] = [
  { value: "normal", label: "Normal" },
  { value: "important", label: "Important" },
  { value: "urgent", label: "Urgent" },
];

const AUDIENCES = [
  { value: "students_parents", label: "Students & Parents" },
  { value: "student", label: "Students only" },
  { value: "parent", label: "Parents only" },
];

const priorityStyles: Record<string, string> = {
  normal: "border-slate-200 bg-slate-50 text-slate-700",
  important: "border-amber-200 bg-amber-50 text-amber-700",
  urgent: "border-red-200 bg-red-50 text-red-700",
};

const statusStyles: Record<string, string> = {
  draft: "border-slate-200 bg-slate-50 text-slate-700",
  published: "border-emerald-200 bg-emerald-50 text-emerald-700",
  expired: "border-amber-200 bg-amber-50 text-amber-700",
  archived: "border-slate-200 bg-slate-100 text-slate-500",
};

function label(list: { value: string; label: string }[], value: string) {
  return list.find((item) => item.value === value)?.label ?? value;
}

function audienceLabel(value: string) {
  const known: Record<string, string> = {
    all: "Everyone",
    teacher: "Teachers",
    admin: "Admins",
    accountant: "Accountants",
    librarian: "Librarians",
  };
  return known[value] ?? label(AUDIENCES, value);
}

function capitalize(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

// "1" + "B" -> "Class 1-B"
function classLabel(className: string, sectionName: string) {
  const name = /^class\b/i.test(className) ? className : `Class ${className}`;
  return `${name}-${sectionName}`;
}

function formatDate(value: string | null) {
  if (!value) return "--";
  return new Date(value).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

function errorText(err: unknown, fallback: string) {
  return err instanceof Error && err.message ? err.message : fallback;
}

// "YYYY-MM-DD" -> end of that day in India, as the backend wants (ISO with offset)
function endOfDayIST(day: string) {
  return `${day}T23:59:59+05:30`;
}

function todayDay() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

// Search text + priority filter
function matches(item: FeedAnnouncement, search: string, priority: string) {
  const query = search.trim().toLowerCase();
  return (
    (!query || `${item.title} ${item.content} ${item.published_by_name ?? ""}`.toLowerCase().includes(query)) &&
    (priority === "all" || item.priority === priority)
  );
}

const emptyForm = {
  sectionId: "",
  title: "",
  content: "",
  audience: "students_parents",
  priority: "normal" as AnnouncementPriority,
  expiresOn: "",
};

type Tab = "school" | "mine";

type Loaded = {
  key: number;
  yearId: string | null;
  classSections: MyClass[]; // sections where the teacher is class teacher
  feed: FeedAnnouncement[];
  mine: ManagedAnnouncement[];
  errors: string[];
};

type Notice = { tone: "success" | "error"; text: string } | null;

export default function TeacherAnnouncements() {
  const [reloadKey, setReloadKey] = useState(0);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [tab, setTab] = useState<Tab>("school");
  const [search, setSearch] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<ManagedAnnouncement | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice>(null);

  useEffect(() => {
    let cancelled = false;

    // Three independent calls; one failing should not blank the others
    Promise.allSettled([getMyClasses(), getAnnouncementFeed(), getMyAnnouncements()]).then(
      ([classes, feed, mine]) => {
        if (cancelled) return;
        const errors: string[] = [];
        if (feed.status === "rejected") errors.push(`School announcements: ${errorText(feed.reason, "could not load")}`);
        if (mine.status === "rejected") errors.push(`Your announcements: ${errorText(mine.reason, "could not load")}`);
        if (classes.status === "rejected") errors.push(`Your classes: ${errorText(classes.reason, "could not load")}`);

        const sections = new Map<string, MyClass>();
        if (classes.status === "fulfilled") {
          classes.value.classes.filter((c) => c.is_class_teacher).forEach((c) => sections.set(c.section_id, c));
        }

        setLoaded({
          key: reloadKey,
          yearId: classes.status === "fulfilled" ? classes.value.academic_year?.id ?? null : null,
          classSections: [...sections.values()],
          feed: feed.status === "fulfilled" ? feed.value.records : [],
          mine: mine.status === "fulfilled" ? mine.value.records : [],
          errors,
        });
      }
    );

    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const loading = loaded?.key !== reloadKey;
  const reload = () => setReloadKey((k) => k + 1);
  const feed = useMemo(() => loaded?.feed ?? [], [loaded]);
  const mine = useMemo(() => loaded?.mine ?? [], [loaded]);
  const classSections = loaded?.classSections ?? [];
  const canCreate = classSections.length > 0 && Boolean(loaded?.yearId);

  const filteredFeed = useMemo(() => feed.filter((item) => matches(item, search, priorityFilter)), [feed, search, priorityFilter]);
  const filteredMine = useMemo(
    () =>
      mine.filter(
        (item) => matches(item, search, priorityFilter) && (statusFilter === "all" || item.display_status === statusFilter)
      ),
    [mine, search, priorityFilter, statusFilter]
  );

  const stats = useMemo(() => {
    const all = [...feed, ...mine.filter((m) => m.display_status === "published")];
    return {
      school: feed.length,
      urgent: all.filter((item) => item.priority === "urgent").length,
      important: all.filter((item) => item.priority === "important").length,
      mine: mine.length,
      drafts: mine.filter((m) => m.status === "draft").length,
    };
  }, [feed, mine]);

  const openCreateModal = () => {
    setEditing(null);
    setForm({ ...emptyForm, sectionId: classSections.length === 1 ? classSections[0].section_id : "" });
    setFormError("");
    setShowModal(true);
  };

  const openEditModal = (item: ManagedAnnouncement) => {
    setEditing(item);
    setForm({
      sectionId: item.section_id ?? "",
      title: item.title,
      content: item.content,
      audience: item.target_audience,
      priority: (item.priority as AnnouncementPriority) ?? "normal",
      expiresOn: item.expires_at ? new Date(item.expires_at).toLocaleDateString("en-CA") : "",
    });
    setFormError("");
    setShowModal(true);
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const publishNow = submitter?.value === "publish";

    const section = classSections.find((s) => s.section_id === form.sectionId);
    if (!section && !editing) {
      setFormError("Choose your class.");
      return;
    }
    if (form.title.trim().length < 3) {
      setFormError("Title needs at least 3 characters.");
      return;
    }
    if (form.expiresOn && form.expiresOn < todayDay()) {
      setFormError("Show-until date cannot be in the past.");
      return;
    }

    setSaving(true);
    setFormError("");
    try {
      const fields = {
        title: form.title.trim(),
        content: form.content.trim(),
        target_audience: form.audience,
        priority: form.priority,
        expires_at: form.expiresOn ? endOfDayIST(form.expiresOn) : null,
      };

      let id: string;
      if (editing) {
        await updateAnnouncement(editing.id, fields);
        id = editing.id;
      } else {
        const created = await createAnnouncement({
          ...fields,
          academic_year_id: loaded!.yearId!,
          class_id: section!.class_id,
          section_id: section!.section_id,
        });
        id = created.id;
      }

      if (publishNow) await publishAnnouncement(id);

      setNotice({
        tone: "success",
        text: publishNow
          ? "Announcement published. Your class can see it now."
          : editing
            ? "Draft updated."
            : "Saved as draft. Publish it when ready.",
      });
      setShowModal(false);
      setEditing(null);
      setTab("mine");
      reload();
    } catch (err) {
      setFormError(errorText(err, "Could not save announcement"));
      // A draft may have been created before publishing failed
      if (!editing) reload();
    } finally {
      setSaving(false);
    }
  };

  const runAction = async (item: ManagedAnnouncement, action: () => Promise<unknown>, success: string) => {
    setBusyId(item.id);
    setNotice(null);
    try {
      await action();
      setNotice({ tone: "success", text: success });
      reload();
    } catch (err) {
      setNotice({ tone: "error", text: errorText(err, "Action failed") });
    } finally {
      setBusyId(null);
    }
  };

  // Full-page loader (same as the dashboard) on the first load
  if (!loaded) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center bg-slate-50 p-6">
        <DotsLoader block size="lg" label="Loading announcements" />
      </div>
    );
  }

  const inputClass =
    "w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 disabled:bg-slate-50 disabled:text-slate-500";

  const list: (FeedAnnouncement | ManagedAnnouncement)[] = tab === "school" ? filteredFeed : filteredMine;

  return (
    <div className="min-h-screen bg-slate-50 p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="mb-2 flex items-center gap-2 text-sm font-medium text-indigo-600">
              <Megaphone size={18} />
              Teacher Portal
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Announcements</h1>
            <p className="mt-1 text-sm text-slate-500">
              Read school notices and share important information with your class.
            </p>
          </div>

          <button
            onClick={openCreateModal}
            disabled={!canCreate}
            title={canCreate ? undefined : "Only a class teacher can announce to a class"}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#27348b] px-4 py-3 text-sm font-semibold text-white shadow-sm disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus size={18} />
            Create Announcement
          </button>
        </div>

        {!canCreate && (
          <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600">
            <Info size={18} className="mt-0.5 shrink-0 text-indigo-500" />
            You can read school announcements here. Creating announcements is for class teachers: the admin sets the class teacher on Classes & Sections.
          </div>
        )}

        {notice && (
          <div
            role="status"
            className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${
              notice.tone === "success" ? "border-indigo-100 bg-indigo-50 text-indigo-800" : "border-red-200 bg-red-50 text-red-700"
            }`}
          >
            {notice.text}
            <button onClick={() => setNotice(null)} aria-label="Dismiss" className="rounded p-1 hover:bg-white/60">
              <X size={15} />
            </button>
          </div>
        )}

        {loaded.errors.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            <div className="space-y-1">
              {loaded.errors.map((error) => (
                <p key={error} className="flex items-center gap-2">
                  <AlertCircle size={16} />
                  {error}
                </p>
              ))}
            </div>
            <button onClick={reload} className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700">
              <RefreshCw size={14} />
              Try again
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard title="School Announcements" value={stats.school} icon={<Bell size={20} />} tone="indigo" />
          <StatCard title="Urgent Notices" value={stats.urgent} icon={<AlertTriangle size={20} />} tone="red" />
          <StatCard title="Important Notices" value={stats.important} icon={<Info size={20} />} tone="amber" />
          <StatCard title="My Announcements" value={stats.mine} icon={<FileEdit size={20} />} tone="blue" hint={stats.drafts ? `${stats.drafts} draft(s)` : undefined} />
        </div>

        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
          <h2 className="mb-4 text-lg font-bold text-slate-900">Find Announcements</h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <div>
              <label htmlFor="announcement-search" className="mb-2 block text-sm font-medium text-slate-700">Search</label>
              <div className="relative">
                <Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  id="announcement-search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search title or message"
                  className="w-full rounded-xl border border-slate-200 py-3 pl-9 pr-3 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                />
              </div>
            </div>

            <div>
              <label htmlFor="announcement-priority" className="mb-2 block text-sm font-medium text-slate-700">Priority</label>
              <select id="announcement-priority" value={priorityFilter} onChange={(event) => setPriorityFilter(event.target.value)} className={inputClass}>
                <option value="all">All Priorities</option>
                {PRIORITIES.map((p) => (
                  <option key={p.value} value={p.value}>{p.label}</option>
                ))}
              </select>
            </div>

            {tab === "mine" && (
              <div>
                <label htmlFor="announcement-status" className="mb-2 block text-sm font-medium text-slate-700">Status</label>
                <select id="announcement-status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className={inputClass}>
                  <option value="all">All Statuses</option>
                  <option value="draft">Draft</option>
                  <option value="published">Published</option>
                  <option value="expired">Expired</option>
                  <option value="archived">Archived</option>
                </select>
              </div>
            )}
          </div>
        </section>

        <section>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
              {([
                ["school", `School Announcements (${feed.length})`],
                ["mine", `My Announcements (${mine.length})`],
              ] as [Tab, string][]).map(([value, text]) => (
                <button
                  key={value}
                  onClick={() => setTab(value)}
                  className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
                    tab === value ? "bg-[#27348b] text-white" : "text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {text}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2 text-sm text-slate-500">
              {loading && <Loader2 size={16} className="animate-spin text-indigo-500" aria-label="Refreshing" />}
              {list.length} announcement(s) found
            </div>
          </div>

          {list.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white px-6 py-14 text-center">
              <Search size={32} className="mx-auto mb-3 text-slate-300" />
              <p className="font-semibold text-slate-700">No announcements found</p>
              <p className="mt-1 text-sm text-slate-500">
                {tab === "school"
                  ? feed.length === 0
                    ? "The school has not published any announcements for teachers."
                    : "Change your filters."
                  : mine.length === 0
                    ? canCreate
                      ? "Click Create Announcement to post to your class."
                      : "You have not created any announcements."
                    : "Change your filters."}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {list.map((item) => {
                const managed = tab === "mine" ? (item as ManagedAnnouncement) : null;
                const busy = busyId === item.id;
                return (
                  <article
                    key={item.id}
                    className={`rounded-2xl border bg-white p-5 shadow-sm transition hover:shadow-md sm:p-6 ${
                      item.priority === "urgent"
                        ? "border-l-4 border-l-red-500"
                        : item.priority === "important"
                          ? "border-l-4 border-l-amber-400"
                          : "border-slate-200"
                    }`}
                  >
                    <div className="flex flex-col justify-between gap-4 sm:flex-row">
                      <div className="flex min-w-0 items-start gap-3">
                        <div
                          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
                            item.priority === "urgent"
                              ? "bg-red-50 text-red-600"
                              : item.priority === "important"
                                ? "bg-amber-50 text-amber-600"
                                : "bg-indigo-50 text-indigo-600"
                          }`}
                        >
                          {item.priority === "urgent" ? <AlertTriangle size={21} /> : item.priority === "important" ? <Info size={21} /> : <Megaphone size={21} />}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-bold text-slate-900">{item.title}</h3>
                            {managed && (
                              <span className={`rounded-full border px-2 py-0.5 text-xs font-semibold ${statusStyles[managed.display_status] ?? statusStyles.draft}`}>
                                {capitalize(managed.display_status)}
                              </span>
                            )}
                          </div>

                          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-500">
                            <span className="inline-flex items-center gap-1.5">
                              <CalendarDays size={14} />
                              {managed && !managed.published_at ? `Created ${formatDate(managed.created_at)}` : formatDate(item.published_at)}
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                              <Users size={14} />
                              {audienceLabel(item.target_audience)}
                              {item.class_name && item.section_name ? ` · ${classLabel(item.class_name, item.section_name)}` : ""}
                            </span>
                            {tab === "school" && (
                              <span className="inline-flex items-center gap-1.5">
                                <School size={14} />
                                {item.published_by_name ?? "School"}
                              </span>
                            )}
                            {item.expires_at && <span>Shown until {formatDate(item.expires_at)}</span>}
                          </div>

                          <p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-slate-600">{item.content}</p>

                          <div className="mt-4">
                            <span className={`inline-flex rounded-full border px-3 py-1 text-xs font-semibold ${priorityStyles[item.priority] ?? priorityStyles.normal}`}>
                              {capitalize(item.priority)} priority
                            </span>
                          </div>
                        </div>
                      </div>

                      {managed && managed.status !== "archived" && (
                        <div className="flex shrink-0 flex-wrap items-start gap-2 sm:justify-end">
                          {managed.status === "draft" && (
                            <>
                              <button
                                onClick={() => openEditModal(managed)}
                                disabled={busy}
                                aria-label={`Edit ${managed.title}`}
                                className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 disabled:opacity-60"
                              >
                                <Pencil size={16} />
                              </button>
                              <button
                                onClick={() => runAction(managed, () => publishAnnouncement(managed.id), `"${managed.title}" published.`)}
                                disabled={busy}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                              >
                                {busy ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />}
                                Publish
                              </button>
                            </>
                          )}
                          <button
                            onClick={() => {
                              if (!window.confirm(`Archive "${managed.title}"? It will be hidden from students and parents.`)) return;
                              runAction(managed, () => archiveAnnouncement(managed.id), `"${managed.title}" archived.`);
                            }}
                            disabled={busy}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-60"
                          >
                            <Archive size={15} />
                            Archive
                          </button>
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {showModal && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget && !saving) setShowModal(false);
            }}
          >
            <div role="dialog" aria-modal="true" aria-labelledby="announcement-modal-title" className="my-6 w-full max-w-2xl rounded-2xl bg-white shadow-xl">
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 sm:px-6">
                <div>
                  <h2 id="announcement-modal-title" className="text-lg font-bold text-slate-900">
                    {editing ? "Edit Draft Announcement" : "Create Announcement"}
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">Goes to the students and/or parents of your class.</p>
                </div>
                <button onClick={() => setShowModal(false)} disabled={saving} aria-label="Close dialog" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100">
                  <X size={20} />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4 p-5 sm:p-6">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="ann-class" className="mb-1.5 block text-sm font-medium text-slate-700">Class *</label>
                    <select
                      id="ann-class"
                      required
                      disabled={Boolean(editing)}
                      value={form.sectionId}
                      onChange={(event) => setForm({ ...form, sectionId: event.target.value })}
                      className={inputClass}
                    >
                      <option value="">Select your class</option>
                      {editing && editing.class_name && !classSections.some((s) => s.section_id === form.sectionId) && (
                        <option value={form.sectionId}>{classLabel(editing.class_name, editing.section_name ?? "")}</option>
                      )}
                      {classSections.map((s) => (
                        <option key={s.section_id} value={s.section_id}>{classLabel(s.class_name, s.section_name)}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="ann-audience" className="mb-1.5 block text-sm font-medium text-slate-700">Audience *</label>
                    <select id="ann-audience" value={form.audience} onChange={(event) => setForm({ ...form, audience: event.target.value })} className={inputClass}>
                      {AUDIENCES.map((a) => (
                        <option key={a.value} value={a.value}>{a.label}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="ann-title" className="mb-1.5 block text-sm font-medium text-slate-700">Title *</label>
                  <input
                    id="ann-title"
                    required
                    minLength={3}
                    maxLength={200}
                    value={form.title}
                    onChange={(event) => setForm({ ...form, title: event.target.value })}
                    placeholder="Enter announcement title"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label htmlFor="ann-message" className="mb-1.5 block text-sm font-medium text-slate-700">Message *</label>
                  <textarea
                    id="ann-message"
                    required
                    rows={5}
                    maxLength={20000}
                    value={form.content}
                    onChange={(event) => setForm({ ...form, content: event.target.value })}
                    placeholder="Write the announcement..."
                    className={`${inputClass} resize-y`}
                  />
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="ann-priority" className="mb-1.5 block text-sm font-medium text-slate-700">Priority</label>
                    <select
                      id="ann-priority"
                      value={form.priority}
                      onChange={(event) => setForm({ ...form, priority: event.target.value as AnnouncementPriority })}
                      className={inputClass}
                    >
                      {PRIORITIES.map((p) => (
                        <option key={p.value} value={p.value}>{p.label}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="ann-expires" className="mb-1.5 block text-sm font-medium text-slate-700">Show until</label>
                    <input
                      id="ann-expires"
                      type="date"
                      min={todayDay()}
                      value={form.expiresOn}
                      onChange={(event) => setForm({ ...form, expiresOn: event.target.value })}
                      className={inputClass}
                    />
                    <p className="mt-1 text-xs text-slate-400">Optional. Leave empty to keep it visible.</p>
                  </div>
                </div>

                {formError && (
                  <p className="flex items-center gap-2 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">
                    <AlertCircle size={16} />
                    {formError}
                  </p>
                )}

                <div className="flex flex-col-reverse justify-end gap-3 border-t border-slate-100 pt-4 sm:flex-row">
                  <button type="button" onClick={() => setShowModal(false)} disabled={saving} className="rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50">
                    Cancel
                  </button>
                  <button type="submit" value="draft" disabled={saving} className="inline-flex items-center justify-center gap-2 rounded-xl border border-indigo-200 px-5 py-3 text-sm font-semibold text-indigo-700 hover:bg-indigo-50 disabled:opacity-60">
                    {saving && <Loader2 size={16} className="animate-spin" />}
                    {editing ? "Save Draft" : "Save as Draft"}
                  </button>
                  <button type="submit" value="publish" disabled={saving} className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60">
                    {saving && <Loader2 size={16} className="animate-spin" />}
                    Publish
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
  hint,
}: {
  title: string;
  value: number;
  icon: React.ReactNode;
  tone: "indigo" | "red" | "amber" | "blue";
  hint?: string;
}) {
  const tones = {
    indigo: "bg-indigo-50 text-indigo-600",
    red: "bg-red-50 text-red-600",
    amber: "bg-amber-50 text-amber-600",
    blue: "bg-blue-50 text-blue-600",
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-slate-500">{title}</p>
          <p className="mt-2 text-2xl font-bold text-slate-900">{value}</p>
          {hint && <p className="mt-1 text-xs text-slate-400">{hint}</p>}
        </div>
        <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${tones[tone]}`}>{icon}</div>
      </div>
    </div>
  );
}
