import { useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { Link } from "react-router-dom";

import {
  Headphones,
  Ticket,
  Clock,
  CheckCircle2,
  AlertCircle,
  Plus,
  Search,
  Eye,
  X,
  School,
  UserRound,
  MessageSquare,
  Send,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Info,
  Save,
  Settings2,
  LifeBuoy,
} from "lucide-react";

// =====================================================
// TYPES
// =====================================================

type TicketStatus =
  | "Open"
  | "In Progress"
  | "Awaiting Response"
  | "Resolved"
  | "Closed";

type TicketPriority =
  | "Low"
  | "Medium"
  | "High"
  | "Critical";

type TicketCategory =
  | "Login & Access"
  | "Technical Issue"
  | "Subscription & Billing"
  | "Data Management"
  | "Feature Request"
  | "Performance Issue"
  | "Other";

interface SchoolOption {
  id: string;
  name: string;
  code: string;
  logo_url: string | null;
}

interface SupportAgent {
  id: string;
  name: string;
  email: string;
}

interface TicketMessage {
  id: string;
  senderName: string;
  senderRole: string;
  message: string;
  createdAt: string;
}

interface SupportTicket {
  id: string;
  ticketNumber: string;
  schoolId: string;
  schoolName: string;
  schoolCode: string;
  schoolLogoUrl: string | null;
  subject: string;
  description: string;
  category: TicketCategory;
  priority: TicketPriority;
  status: TicketStatus;
  reportedBy: string;
  contactEmail: string;
  assignedToId: string | null;
  assignedToName: string | null;
  createdAt: string;
  updatedAt: string;
  resolvedAt: string | null;
  resolutionNotes: string | null;
  messages: TicketMessage[];
}

interface TicketForm {
  schoolId: string;
  subject: string;
  description: string;
  category: TicketCategory | "";
  priority: TicketPriority | "";
  reportedBy: string;
  contactEmail: string;
  assignedToId: string;
}

interface TicketUpdateForm {
  status: TicketStatus;
  priority: TicketPriority;
  assignedToId: string;
  resolutionNotes: string;
}

// =====================================================
// CONFIGURATION
// =====================================================

const PAGE_SIZE = 10;

const DEFAULT_SCHOOL_LOGO =
  `${import.meta.env.BASE_URL}default-school-logo.svg`;

const ticketStatuses: TicketStatus[] = [
  "Open",
  "In Progress",
  "Awaiting Response",
  "Resolved",
  "Closed",
];

const ticketPriorities: TicketPriority[] = [
  "Low",
  "Medium",
  "High",
  "Critical",
];

const ticketCategories: TicketCategory[] = [
  "Login & Access",
  "Technical Issue",
  "Subscription & Billing",
  "Data Management",
  "Feature Request",
  "Performance Issue",
  "Other",
];

const initialForm: TicketForm = {
  schoolId: "",
  subject: "",
  description: "",
  category: "",
  priority: "",
  reportedBy: "",
  contactEmail: "",
  assignedToId: "",
};

const statusTransitions: Record<TicketStatus, TicketStatus[]> = {
  Open: ["In Progress", "Awaiting Response", "Resolved"],
  "In Progress": ["Awaiting Response", "Resolved"],
  "Awaiting Response": ["In Progress", "Resolved"],
  Resolved: ["Closed", "In Progress"],
  Closed: ["Open"],
};

// =====================================================
// STYLES
// =====================================================

const cardClass =
  "rounded-xl border border-gray-200 bg-white p-5 shadow-sm";

const inputClass =
  "w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition focus:border-[#27348b] focus:ring-2 focus:ring-blue-100 disabled:cursor-not-allowed disabled:bg-slate-100";

const labelClass =
  "mb-1.5 block text-sm font-medium text-slate-700";

const errorClass =
  "mt-1 text-xs text-red-600";

const primaryButton =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-[#27348b] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#1e296f] disabled:cursor-not-allowed disabled:opacity-50";

const secondaryButton =
  "inline-flex items-center justify-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50";

// =====================================================
// HELPERS
// =====================================================

function formatDate(value?: string | null) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
}

function formatDateTime(value?: string | null) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  });
}

// =====================================================
// LOCAL UI COMPONENTS
// =====================================================

function StatusBadge({ status }: { status: TicketStatus }) {
  const colors: Record<TicketStatus, string> = {
    Open: "bg-blue-50 text-blue-700",
    "In Progress": "bg-amber-50 text-amber-700",
    "Awaiting Response": "bg-purple-50 text-purple-700",
    Resolved: "bg-emerald-50 text-emerald-700",
    Closed: "bg-slate-100 text-slate-600",
  };

  return (
    <span
      className={`whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold ${colors[status]}`}
    >
      {status}
    </span>
  );
}

function PriorityBadge({
  priority,
}: {
  priority: TicketPriority;
}) {
  const colors: Record<TicketPriority, string> = {
    Low: "bg-slate-100 text-slate-600",
    Medium: "bg-blue-50 text-blue-700",
    High: "bg-orange-50 text-orange-700",
    Critical: "bg-red-50 text-red-700",
  };

  return (
    <span
      className={`rounded-full px-3 py-1 text-xs font-semibold ${colors[priority]}`}
    >
      {priority}
    </span>
  );
}

function SchoolLogo({
  name,
  logo,
}: {
  name: string;
  logo: string | null;
}) {
  return (
    <img
      key={logo || "default-logo"}
      src={logo?.trim() || DEFAULT_SCHOOL_LOGO}
      alt={`${name} logo`}
      className="h-11 w-11 shrink-0 rounded-lg border border-gray-200 bg-white object-contain p-1"
      onError={(event) => {
        const image = event.currentTarget;

        if (image.dataset.fallback !== "true") {
          image.dataset.fallback = "true";
          image.src = DEFAULT_SCHOOL_LOGO;
        }
      }}
    />
  );
}

function DetailItem({
  label,
  value,
}: {
  label: string;
  value?: ReactNode;
}) {
  return (
    <div className="rounded-lg border border-gray-200 p-4">
      <p className="text-xs text-slate-500">
        {label}
      </p>

      <div className="mt-1.5 break-words text-sm font-semibold text-slate-800">
        {value === undefined ||
        value === null ||
        value === ""
          ? "—"
          : value}
      </div>
    </div>
  );
}

// Local modal component.
// No dependency on moduleUI.tsx.

function Modal({
  title,
  description,
  onClose,
  children,
  footer,
}: {
  title: string;
  description?: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl bg-white shadow-xl"
      >
        <div className="flex shrink-0 items-center justify-between border-b border-gray-200 p-5 sm:p-6">
          <div>
            <h2 className="text-xl font-bold text-slate-900">
              {title}
            </h2>

            {description && (
              <p className="mt-1 text-sm text-slate-500">
                {description}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
          >
            <X size={22} />
          </button>
        </div>

        <div className="min-h-0 overflow-y-auto p-5 sm:p-6">
          {children}
        </div>

        {footer && (
          <div className="flex shrink-0 flex-wrap justify-end gap-3 border-t border-gray-200 bg-slate-50 p-5">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

// =====================================================
// MAIN COMPONENT
// =====================================================

export default function Support() {
  // ===================================================
  // SERVER DATA STATES
  // ===================================================

  // Future backend integration will populate these states.
  // No hardcoded school, agent or ticket records.

  const [tickets] =
    useState<SupportTicket[] | null>(null);

  const [schools] =
    useState<SchoolOption[] | null>(null);

  const [agents] =
    useState<SupportAgent[] | null>(null);

  const records = tickets ?? [];

  // ===================================================
  // FILTER STATES
  // ===================================================

  const [search, setSearch] = useState("");
  const [schoolFilter, setSchoolFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [priorityFilter, setPriorityFilter] = useState("All");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [currentPage, setCurrentPage] = useState(1);

  // ===================================================
  // MODAL STATES
  // ===================================================

  const [showForm, setShowForm] = useState(false);

  const [viewTicket, setViewTicket] =
    useState<SupportTicket | null>(null);

  const [manageTicket, setManageTicket] =
    useState<SupportTicket | null>(null);

  // ===================================================
  // FORM STATES
  // ===================================================

  const [form, setForm] =
    useState<TicketForm>(initialForm);

  const [errors, setErrors] = useState<
    Partial<Record<keyof TicketForm, string>>
  >({});

  const [formMessage, setFormMessage] = useState("");

  // ===================================================
  // TICKET UPDATE STATES
  // ===================================================

  const [updateForm, setUpdateForm] =
    useState<TicketUpdateForm | null>(null);

  const [updateError, setUpdateError] = useState("");
  const [updateMessage, setUpdateMessage] = useState("");

  // ===================================================
  // REPLY STATES
  // ===================================================

  const [reply, setReply] = useState("");
  const [replyError, setReplyError] = useState("");
  const [replyMessage, setReplyMessage] = useState("");

  // ===================================================
  // SELECTED SCHOOL
  // ===================================================

  const selectedSchool = (schools ?? []).find(
    (school) => school.id === form.schoolId
  );

  // ===================================================
  // SUMMARY CARDS
  // ===================================================

  const stats = [
    {
      title: "Total Tickets",
      value: tickets?.length,
      description: "All registered support tickets",
      icon: Ticket,
      background: "bg-blue-50",
      color: "text-blue-600",
    },
    {
      title: "Open Tickets",
      value: tickets?.filter(
        (ticket) => ticket.status === "Open"
      ).length,
      description: "Tickets awaiting attention",
      icon: AlertCircle,
      background: "bg-red-50",
      color: "text-red-600",
    },
    {
      title: "In Progress",
      value: tickets?.filter(
        (ticket) => ticket.status === "In Progress"
      ).length,
      description: "Issues currently being handled",
      icon: Clock,
      background: "bg-amber-50",
      color: "text-amber-600",
    },
    {
      title: "Resolved Tickets",
      value: tickets?.filter(
        (ticket) =>
          ticket.status === "Resolved" ||
          ticket.status === "Closed"
      ).length,
      description: "Resolved and closed support tickets",
      icon: CheckCircle2,
      background: "bg-emerald-50",
      color: "text-emerald-600",
    },
  ];

  // ===================================================
  // SEARCH AND FILTERS
  // ===================================================

  const keyword = search.trim().toLowerCase();

  const filteredTickets = records.filter((ticket) => {
    const matchesSearch = [
      ticket.ticketNumber,
      ticket.schoolName,
      ticket.schoolCode,
      ticket.subject,
      ticket.category,
      ticket.reportedBy,
      ticket.assignedToName,
    ].some((value) =>
      (value ?? "").toLowerCase().includes(keyword)
    );

    const matchesSchool =
      schoolFilter === "All" ||
      ticket.schoolId === schoolFilter;

    const matchesStatus =
      statusFilter === "All" ||
      ticket.status === statusFilter;

    const matchesPriority =
      priorityFilter === "All" ||
      ticket.priority === priorityFilter;

    const matchesCategory =
      categoryFilter === "All" ||
      ticket.category === categoryFilter;

    return (
      matchesSearch &&
      matchesSchool &&
      matchesStatus &&
      matchesPriority &&
      matchesCategory
    );
  });

  // ===================================================
  // PAGINATION
  // ===================================================

  const totalPages = Math.max(
    1,
    Math.ceil(filteredTickets.length / PAGE_SIZE)
  );

  const safePage = Math.min(currentPage, totalPages);

  const startIndex = (safePage - 1) * PAGE_SIZE;

  const visibleTickets = filteredTickets.slice(
    startIndex,
    startIndex + PAGE_SIZE
  );

  const hasFilters =
    search.trim() !== "" ||
    schoolFilter !== "All" ||
    statusFilter !== "All" ||
    priorityFilter !== "All" ||
    categoryFilter !== "All";

  function resetFilters() {
    setSearch("");
    setSchoolFilter("All");
    setStatusFilter("All");
    setPriorityFilter("All");
    setCategoryFilter("All");
    setCurrentPage(1);
  }

  // ===================================================
  // CREATE TICKET HANDLERS
  // ===================================================

  function updateField<K extends keyof TicketForm>(
    field: K,
    value: TicketForm[K]
  ) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));

    setErrors((previous) => ({
      ...previous,
      [field]: undefined,
    }));

    setFormMessage("");
  }

  function openCreateForm() {
    setForm({ ...initialForm });
    setErrors({});
    setFormMessage("");
    setShowForm(true);
  }

  function closeCreateForm() {
    setShowForm(false);
    setForm({ ...initialForm });
    setErrors({});
    setFormMessage("");
  }

  // ===================================================
  // CREATE TICKET VALIDATION
  // ===================================================

  function validateForm() {
    const newErrors: Partial<
      Record<keyof TicketForm, string>
    > = {};

    if (!selectedSchool) {
      newErrors.schoolId =
        schools === null
          ? "School records are unavailable."
          : "Select a registered school.";
    }

    if (
      form.subject.trim().length < 5 ||
      form.subject.trim().length > 150
    ) {
      newErrors.subject =
        "Subject must contain 5–150 characters.";
    }

    if (
      form.description.trim().length < 10 ||
      form.description.trim().length > 5000
    ) {
      newErrors.description =
        "Description must contain 10–5000 characters.";
    }

    if (!form.category) {
      newErrors.category = "Select an issue category.";
    }

    if (!form.priority) {
      newErrors.priority = "Select ticket priority.";
    }

    if (!form.reportedBy.trim()) {
      newErrors.reportedBy =
        "Enter the name of the person reporting the issue.";
    }

    if (
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
        form.contactEmail.trim()
      )
    ) {
      newErrors.contactEmail =
        "Enter a valid contact email address.";
    }

    if (
      form.assignedToId &&
      !(agents ?? []).some(
        (agent) => agent.id === form.assignedToId
      )
    ) {
      newErrors.assignedToId =
        "Select a valid support team member.";
    }

    setErrors(newErrors);

    return Object.keys(newErrors).length === 0;
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormMessage("");

    if (!validateForm()) return;

    // Backend will generate the ticket ID and ticket number.

    setFormMessage(
      "Form validation passed. Creating support tickets requires backend integration."
    );
  }

  // ===================================================
  // VIEW TICKET HANDLERS
  // ===================================================

  function openTicketDetails(ticket: SupportTicket) {
    setViewTicket(ticket);
    setReply("");
    setReplyError("");
    setReplyMessage("");
  }

  function closeTicketDetails() {
    setViewTicket(null);
    setReply("");
    setReplyError("");
    setReplyMessage("");
  }

  function validateReply(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    setReplyError("");
    setReplyMessage("");

    if (!viewTicket || viewTicket.status === "Closed") {
      setReplyError("This ticket is closed.");
      return;
    }

    if (
      !reply.trim() ||
      reply.trim().length > 5000
    ) {
      setReplyError(
        "Enter a reply containing 1–5000 characters."
      );
      return;
    }

    setReplyMessage(
      "Reply validated. Sending messages requires backend integration."
    );
  }

  // ===================================================
  // MANAGE TICKET HANDLERS
  // ===================================================

  function openManageTicket(ticket: SupportTicket) {
    setManageTicket(ticket);

    setUpdateForm({
      status: ticket.status,
      priority: ticket.priority,
      assignedToId: ticket.assignedToId ?? "",
      resolutionNotes: ticket.resolutionNotes ?? "",
    });

    setUpdateError("");
    setUpdateMessage("");
  }

  function closeManageTicket() {
    setManageTicket(null);
    setUpdateForm(null);
    setUpdateError("");
    setUpdateMessage("");
  }

  function updateTicketField<
    K extends keyof TicketUpdateForm
  >(
    field: K,
    value: TicketUpdateForm[K]
  ) {
    setUpdateForm((previous) =>
      previous
        ? {
            ...previous,
            [field]: value,
          }
        : null
    );

    setUpdateError("");
    setUpdateMessage("");
  }

  function validateTicketUpdate(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    setUpdateError("");
    setUpdateMessage("");

    if (!manageTicket || !updateForm) return;

    const allowedStatuses = [
      manageTicket.status,
      ...statusTransitions[manageTicket.status],
    ];

    if (!allowedStatuses.includes(updateForm.status)) {
      setUpdateError("Invalid ticket status transition.");
      return;
    }

    if (
      (updateForm.status === "Resolved" ||
        updateForm.status === "Closed") &&
      updateForm.resolutionNotes.trim().length < 10
    ) {
      setUpdateError(
        "Enter resolution notes before resolving or closing the ticket."
      );
      return;
    }

    if (
      updateForm.assignedToId &&
      updateForm.assignedToId !== manageTicket.assignedToId &&
      !(agents ?? []).some(
        (agent) => agent.id === updateForm.assignedToId
      )
    ) {
      setUpdateError(
        "Select a valid support team member."
      );
      return;
    }

    setUpdateMessage(
      "Changes validated. Updating the support ticket requires backend integration."
    );
  }

  // ===================================================
  // PAGE UI
  // ===================================================

  return (
    <div className="space-y-6">

      {/* ================= PAGE HEADER ================= */}

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
            Support & Helpdesk
          </h1>

          <p className="mt-1 text-sm text-slate-500 sm:text-base">
            Manage school support requests, technical
            issues and ticket resolutions.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateForm}
          className={primaryButton}
        >
          <Plus size={19} />
          Create Ticket
        </button>
      </div>

      {/* ================= SUMMARY CARDS ================= */}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => {
          const Icon = stat.icon;

          return (
            <div
              key={stat.title}
              className={`${cardClass} transition hover:shadow-md`}
            >
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-slate-500">
                    {stat.title}
                  </p>

                  <h2 className="mt-2 text-2xl font-bold text-slate-900">
                    {stat.value?.toLocaleString("en-IN") ?? "—"}
                  </h2>
                </div>

                <div
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${stat.background} ${stat.color}`}
                >
                  <Icon size={24} />
                </div>
              </div>

              <p className="mt-3 text-xs text-slate-500">
                {stat.description}
              </p>
            </div>
          );
        })}
      </div>

      {/* ================= PRIORITY OVERVIEW ================= */}

      <section className={cardClass}>
        <div className="mb-5 flex items-center gap-3">
          <div className="rounded-lg bg-indigo-50 p-3 text-[#27348b]">
            <LifeBuoy size={23} />
          </div>

          <div>
            <h2 className="font-bold text-slate-900">
              Unresolved Tickets by Priority
            </h2>

            <p className="text-sm text-slate-500">
              Monitor issues requiring support team attention.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {ticketPriorities.map((priority) => (
            <button
              key={priority}
              type="button"
              onClick={() => {
                setPriorityFilter(priority);
                setStatusFilter("All");
                setCurrentPage(1);
              }}
              className={`rounded-xl border p-4 text-left transition hover:border-[#27348b] ${
                priorityFilter === priority
                  ? "border-[#27348b] bg-indigo-50"
                  : "border-gray-200 bg-slate-50"
              }`}
            >
              <PriorityBadge priority={priority} />

              <h3 className="mt-3 text-2xl font-bold text-slate-900">
                {tickets?.filter(
                  (ticket) =>
                    ticket.priority === priority &&
                    ticket.status !== "Resolved" &&
                    ticket.status !== "Closed"
                ).length ?? "—"}
              </h3>

              <p className="mt-1 text-xs text-slate-500">
                Unresolved tickets
              </p>
            </button>
          ))}
        </div>
      </section>

      {/* ================= TICKET DIRECTORY ================= */}

      <section className="rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="border-b border-gray-100 p-5 sm:p-6">
          <h2 className="text-lg font-bold text-slate-900">
            Support Ticket Directory
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            View, assign and manage school support requests.
          </p>

          {/* SEARCH */}

          <div className="relative mt-5">
            <Search
              size={19}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />

            <input
              type="text"
              value={search}
              aria-label="Search support tickets"
              placeholder="Search ticket number, school or issue..."
              className={`${inputClass} pl-10`}
              onChange={(event) => {
                setSearch(event.target.value);
                setCurrentPage(1);
              }}
            />
          </div>

          {/* FILTERS */}

          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <select
              value={schoolFilter}
              aria-label="Filter by school"
              className={inputClass}
              onChange={(event) => {
                setSchoolFilter(event.target.value);
                setCurrentPage(1);
              }}
            >
              <option value="All">All Schools</option>

              {(schools ?? []).map((school) => (
                <option key={school.id} value={school.id}>
                  {school.name}
                </option>
              ))}
            </select>

            <select
              value={categoryFilter}
              aria-label="Filter by category"
              className={inputClass}
              onChange={(event) => {
                setCategoryFilter(event.target.value);
                setCurrentPage(1);
              }}
            >
              <option value="All">All Categories</option>

              {ticketCategories.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>

            <select
              value={priorityFilter}
              aria-label="Filter by priority"
              className={inputClass}
              onChange={(event) => {
                setPriorityFilter(event.target.value);
                setCurrentPage(1);
              }}
            >
              <option value="All">All Priorities</option>

              {ticketPriorities.map((priority) => (
                <option key={priority} value={priority}>
                  {priority}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              aria-label="Filter by status"
              className={inputClass}
              onChange={(event) => {
                setStatusFilter(event.target.value);
                setCurrentPage(1);
              }}
            >
              <option value="All">All Status</option>

              {ticketStatuses.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </div>

          {hasFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className={`${secondaryButton} mt-4`}
            >
              <X size={16} />
              Reset Filters
            </button>
          )}
        </div>

        {/* ================= TICKET TABLE ================= */}

        <div className="overflow-x-auto">
          <table className="w-full min-w-[1400px] text-left text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                {[
                  "Ticket No.",
                  "School",
                  "Subject",
                  "Category",
                  "Priority",
                  "Assigned To",
                  "Created On",
                  "Status",
                  "Actions",
                ].map((heading) => (
                  <th
                    key={heading}
                    scope="col"
                    className="whitespace-nowrap px-5 py-4 font-semibold"
                  >
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody className="divide-y divide-gray-100">
              {visibleTickets.length > 0 ? (
                visibleTickets.map((ticket) => (
                  <tr
                    key={ticket.id}
                    className="transition hover:bg-slate-50"
                  >
                    {/* TICKET NUMBER */}

                    <td className="whitespace-nowrap px-5 py-4 font-semibold text-[#27348b]">
                      {ticket.ticketNumber}
                    </td>

                    {/* SCHOOL */}

                    <td className="px-5 py-4">
                      <div className="flex min-w-[190px] items-center gap-3">
                        <SchoolLogo
                          name={ticket.schoolName}
                          logo={ticket.schoolLogoUrl}
                        />

                        <div>
                          <Link
                            to={`/super-admin/schools/${encodeURIComponent(
                              ticket.schoolId
                            )}`}
                            className="font-semibold text-slate-900 hover:text-[#27348b] hover:underline"
                          >
                            {ticket.schoolName}
                          </Link>

                          <p className="mt-1 text-xs text-slate-500">
                            {ticket.schoolCode}
                          </p>
                        </div>
                      </div>
                    </td>

                    {/* SUBJECT */}

                    <td className="px-5 py-4">
                      <button
                        type="button"
                        onClick={() => openTicketDetails(ticket)}
                        title={ticket.subject}
                        className="block max-w-[220px] truncate text-left font-semibold text-slate-800 hover:text-[#27348b]"
                      >
                        {ticket.subject}
                      </button>

                      <p className="mt-1 flex items-center gap-1 text-xs text-slate-500">
                        <MessageSquare size={13} />
                        {ticket.messages.length} messages
                      </p>
                    </td>

                    {/* CATEGORY */}

                    <td className="whitespace-nowrap px-5 py-4 text-slate-600">
                      {ticket.category}
                    </td>

                    {/* PRIORITY */}

                    <td className="px-5 py-4">
                      <PriorityBadge priority={ticket.priority} />
                    </td>

                    {/* ASSIGNED SUPPORT AGENT */}

                    <td className="whitespace-nowrap px-5 py-4">
                      <div className="flex items-center gap-2 text-slate-600">
                        <UserRound size={17} />

                        {ticket.assignedToName || "Unassigned"}
                      </div>
                    </td>

                    {/* CREATED DATE */}

                    <td className="whitespace-nowrap px-5 py-4 text-slate-600">
                      {formatDate(ticket.createdAt)}
                    </td>

                    {/* STATUS */}

                    <td className="px-5 py-4">
                      <StatusBadge status={ticket.status} />
                    </td>

                    {/* ACTIONS */}

                    <td className="px-5 py-4">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          title="View Ticket"
                          aria-label={`View ticket ${ticket.ticketNumber}`}
                          onClick={() => openTicketDetails(ticket)}
                          className="rounded-lg bg-blue-50 p-2 text-blue-600 hover:bg-blue-100"
                        >
                          <Eye size={18} />
                        </button>

                        <button
                          type="button"
                          title="Manage Ticket"
                          aria-label={`Manage ticket ${ticket.ticketNumber}`}
                          onClick={() => openManageTicket(ticket)}
                          className="rounded-lg bg-amber-50 p-2 text-amber-600 hover:bg-amber-100"
                        >
                          <Settings2 size={18} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={9} className="px-6 py-16 text-center">
                    <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-slate-100">
                      <Headphones
                        size={34}
                        className="text-slate-400"
                      />
                    </div>

                    <h3 className="font-semibold text-slate-800">
                      {tickets === null
                        ? "Support ticket data unavailable"
                        : "No support tickets found"}
                    </h3>

                    <p className="mt-2 text-sm text-slate-500">
                      {tickets === null
                        ? "Support tickets will appear after backend integration."
                        : hasFilters
                        ? "Try changing your search or filters."
                        : "No support tickets have been created."}
                    </p>

                    <button
                      type="button"
                      onClick={
                        hasFilters && tickets !== null
                          ? resetFilters
                          : openCreateForm
                      }
                      className={`${primaryButton} mt-5`}
                    >
                      {hasFilters && tickets !== null ? (
                        <>
                          <X size={17} />
                          Reset Filters
                        </>
                      ) : (
                        <>
                          <Plus size={17} />
                          Create Ticket
                        </>
                      )}
                    </button>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* ================= PAGINATION ================= */}

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-gray-100 px-5 py-4">
          <p className="text-sm text-slate-500">
            {tickets === null
              ? "Records unavailable"
              : `Showing ${
                  filteredTickets.length
                    ? startIndex + 1
                    : 0
                } to ${Math.min(
                  startIndex + PAGE_SIZE,
                  filteredTickets.length
                )} of ${filteredTickets.length} tickets`}
          </p>

          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Previous page"
              disabled={tickets === null || safePage <= 1}
              onClick={() => setCurrentPage(safePage - 1)}
              className="rounded-lg border border-gray-200 p-2 text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft size={19} />
            </button>

            <span className="px-3 text-sm font-medium text-slate-700">
              {tickets === null
                ? "—"
                : `${safePage} / ${totalPages}`}
            </span>

            <button
              type="button"
              aria-label="Next page"
              disabled={
                tickets === null || safePage >= totalPages
              }
              onClick={() => setCurrentPage(safePage + 1)}
              className="rounded-lg border border-gray-200 p-2 text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronRight size={19} />
            </button>
          </div>
        </div>
      </section>

      {/* ================================================= */}
      {/* CREATE TICKET MODAL */}
      {/* ================================================= */}

      {showForm && (
        <Modal
          title="Create Support Ticket"
          description="Register a technical or service-related school issue."
          onClose={closeCreateForm}
          footer={
            <>
              <button
                type="button"
                onClick={closeCreateForm}
                className={secondaryButton}
              >
                Cancel
              </button>

              <button
                type="submit"
                form="create-ticket-form"
                className={secondaryButton}
              >
                <CheckCircle2 size={17} />
                Validate Form
              </button>

              <button
                type="button"
                disabled
                title="Available after backend integration"
                className={primaryButton}
              >
                <Save size={17} />
                Create Ticket
              </button>
            </>
          }
        >
          <form
            id="create-ticket-form"
            onSubmit={handleSubmit}
            noValidate
            className="space-y-6"
          >
            {/* SCHOOL INFORMATION */}

            <section>
              <h3 className="mb-4 flex items-center gap-2 font-semibold text-[#27348b]">
                <School size={20} />
                School Information
              </h3>

              <label
                htmlFor="ticket-school"
                className={labelClass}
              >
                Select School *
              </label>

              <select
                id="ticket-school"
                value={form.schoolId}
                disabled={schools === null}
                required
                className={inputClass}
                onChange={(event) =>
                  updateField("schoolId", event.target.value)
                }
              >
                <option value="">
                  {schools === null
                    ? "School records unavailable"
                    : "Select registered school"}
                </option>

                {(schools ?? []).map((school) => (
                  <option key={school.id} value={school.id}>
                    {school.name} ({school.code})
                  </option>
                ))}
              </select>

              {errors.schoolId && (
                <p className={errorClass}>{errors.schoolId}</p>
              )}

              {selectedSchool && (
                <div className="mt-3 flex items-center gap-3 rounded-lg border border-blue-100 bg-blue-50 p-4">
                  <SchoolLogo
                    name={selectedSchool.name}
                    logo={selectedSchool.logo_url}
                  />

                  <div>
                    <p className="font-semibold text-slate-800">
                      {selectedSchool.name}
                    </p>

                    <p className="mt-1 text-xs text-slate-500">
                      {selectedSchool.code}
                    </p>
                  </div>
                </div>
              )}
            </section>

            {/* CONTACT INFORMATION */}

            <section className="border-t border-gray-100 pt-6">
              <h3 className="mb-4 flex items-center gap-2 font-semibold text-[#27348b]">
                <UserRound size={20} />
                Reported By
              </h3>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="reported-by"
                    className={labelClass}
                  >
                    Contact Person *
                  </label>

                  <input
                    id="reported-by"
                    type="text"
                    value={form.reportedBy}
                    required
                    placeholder="Enter contact person name"
                    className={inputClass}
                    onChange={(event) =>
                      updateField("reportedBy", event.target.value)
                    }
                  />

                  {errors.reportedBy && (
                    <p className={errorClass}>
                      {errors.reportedBy}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="contact-email"
                    className={labelClass}
                  >
                    Contact Email *
                  </label>

                  <input
                    id="contact-email"
                    type="email"
                    value={form.contactEmail}
                    required
                    placeholder="Enter contact email"
                    className={inputClass}
                    onChange={(event) =>
                      updateField("contactEmail", event.target.value)
                    }
                  />

                  {errors.contactEmail && (
                    <p className={errorClass}>
                      {errors.contactEmail}
                    </p>
                  )}
                </div>
              </div>
            </section>

            {/* ISSUE DETAILS */}

            <section className="border-t border-gray-100 pt-6">
              <h3 className="mb-4 flex items-center gap-2 font-semibold text-[#27348b]">
                <Ticket size={20} />
                Issue Details
              </h3>

              <div className="space-y-4">
                <div>
                  <label
                    htmlFor="ticket-subject"
                    className={labelClass}
                  >
                    Subject *
                  </label>

                  <input
                    id="ticket-subject"
                    type="text"
                    value={form.subject}
                    maxLength={150}
                    required
                    placeholder="Enter a short description of the issue"
                    className={inputClass}
                    onChange={(event) =>
                      updateField("subject", event.target.value)
                    }
                  />

                  {errors.subject && (
                    <p className={errorClass}>{errors.subject}</p>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="ticket-category"
                      className={labelClass}
                    >
                      Issue Category *
                    </label>

                    <select
                      id="ticket-category"
                      value={form.category}
                      required
                      className={inputClass}
                      onChange={(event) =>
                        updateField(
                          "category",
                          event.target.value as TicketCategory | ""
                        )
                      }
                    >
                      <option value="">Select category</option>

                      {ticketCategories.map((category) => (
                        <option key={category} value={category}>
                          {category}
                        </option>
                      ))}
                    </select>

                    {errors.category && (
                      <p className={errorClass}>
                        {errors.category}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="ticket-priority"
                      className={labelClass}
                    >
                      Priority *
                    </label>

                    <select
                      id="ticket-priority"
                      value={form.priority}
                      required
                      className={inputClass}
                      onChange={(event) =>
                        updateField(
                          "priority",
                          event.target.value as TicketPriority | ""
                        )
                      }
                    >
                      <option value="">Select priority</option>

                      {ticketPriorities.map((priority) => (
                        <option key={priority} value={priority}>
                          {priority}
                        </option>
                      ))}
                    </select>

                    {errors.priority && (
                      <p className={errorClass}>
                        {errors.priority}
                      </p>
                    )}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="ticket-description"
                    className={labelClass}
                  >
                    Detailed Description *
                  </label>

                  <textarea
                    id="ticket-description"
                    rows={5}
                    maxLength={5000}
                    value={form.description}
                    required
                    placeholder="Describe the issue, affected module and steps to reproduce..."
                    className={inputClass}
                    onChange={(event) =>
                      updateField("description", event.target.value)
                    }
                  />

                  <div className="mt-1 flex justify-between gap-3">
                    <p className={errorClass}>
                      {errors.description}
                    </p>

                    <span className="text-xs text-slate-400">
                      {form.description.length}/5000
                    </span>
                  </div>
                </div>
              </div>
            </section>

            {/* SUPPORT TEAM ASSIGNMENT */}

            <section className="border-t border-gray-100 pt-6">
              <h3 className="mb-4 flex items-center gap-2 font-semibold text-[#27348b]">
                <Headphones size={20} />
                Support Team Assignment
              </h3>

              <label
                htmlFor="ticket-agent"
                className={labelClass}
              >
                Assign To
              </label>

              <select
                id="ticket-agent"
                value={form.assignedToId}
                disabled={agents === null}
                className={inputClass}
                onChange={(event) =>
                  updateField(
                    "assignedToId",
                    event.target.value
                  )
                }
              >
                <option value="">
                  {agents === null
                    ? "Support team data unavailable"
                    : "Unassigned"}
                </option>

                {(agents ?? []).map((agent) => (
                  <option key={agent.id} value={agent.id}>
                    {agent.name} ({agent.email})
                  </option>
                ))}
              </select>

              {errors.assignedToId && (
                <p className={errorClass}>
                  {errors.assignedToId}
                </p>
              )}

              <p className="mt-2 text-xs text-slate-500">
                Assignment is optional when creating a ticket.
              </p>
            </section>

            <div className="flex items-start gap-3 rounded-lg bg-blue-50 p-4">
              <Info
                size={19}
                className="shrink-0 text-blue-600"
              />

              <p className="text-xs leading-relaxed text-blue-800">
                Ticket numbers, creation timestamps and
                initial ticket status will be generated by
                the backend. Do not include passwords or
                confidential student information in support tickets.
              </p>
            </div>

            {formMessage && (
              <div
                role="status"
                className="rounded-lg bg-blue-50 p-4 text-sm text-blue-800"
              >
                {formMessage}
              </div>
            )}
          </form>
        </Modal>
      )}

      {/* ================================================= */}
      {/* VIEW TICKET DETAILS MODAL */}
      {/* ================================================= */}

      {viewTicket && (
        <Modal
          title="Support Ticket Details"
          description={viewTicket.ticketNumber}
          onClose={closeTicketDetails}
          footer={
            <>
              <button
                type="button"
                onClick={() => {
                  openManageTicket(viewTicket);
                  closeTicketDetails();
                }}
                className={secondaryButton}
              >
                <Settings2 size={17} />
                Manage Ticket
              </button>

              <button
                type="button"
                onClick={closeTicketDetails}
                className={primaryButton}
              >
                Close
              </button>
            </>
          }
        >
          <div className="space-y-6">

            {/* SCHOOL PROFILE */}

            <div className="flex flex-wrap items-center gap-4 rounded-xl bg-slate-50 p-4">
              <SchoolLogo
                name={viewTicket.schoolName}
                logo={viewTicket.schoolLogoUrl}
              />

              <div className="min-w-0 flex-1">
                <Link
                  to={`/super-admin/schools/${encodeURIComponent(
                    viewTicket.schoolId
                  )}`}
                  className="font-bold text-slate-900 hover:text-[#27348b]"
                >
                  {viewTicket.schoolName}
                </Link>

                <p className="mt-1 text-xs text-slate-500">
                  {viewTicket.schoolCode}
                </p>
              </div>

              <StatusBadge status={viewTicket.status} />
              <PriorityBadge priority={viewTicket.priority} />
            </div>

            {/* SUBJECT AND DESCRIPTION */}

            <div>
              <h3 className="break-words text-xl font-bold text-slate-900">
                {viewTicket.subject}
              </h3>

              <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-600">
                {viewTicket.description}
              </p>
            </div>

            {/* TICKET INFORMATION */}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <DetailItem
                label="Issue Category"
                value={viewTicket.category}
              />

              <DetailItem
                label="Reported By"
                value={viewTicket.reportedBy}
              />

              <DetailItem
                label="Contact Email"
                value={viewTicket.contactEmail}
              />

              <DetailItem
                label="Assigned To"
                value={
                  viewTicket.assignedToName || "Unassigned"
                }
              />

              <DetailItem
                label="Created On"
                value={formatDateTime(viewTicket.createdAt)}
              />

              <DetailItem
                label="Last Updated"
                value={formatDateTime(viewTicket.updatedAt)}
              />

              <DetailItem
                label="Resolved On"
                value={formatDateTime(viewTicket.resolvedAt)}
              />
            </div>

            {/* RESOLUTION NOTES */}

            {viewTicket.resolutionNotes && (
              <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-4">
                <h3 className="flex items-center gap-2 font-semibold text-emerald-800">
                  <CheckCircle2 size={19} />
                  Resolution Notes
                </h3>

                <p className="mt-2 whitespace-pre-wrap break-words text-sm text-emerald-700">
                  {viewTicket.resolutionNotes}
                </p>
              </div>
            )}

            {/* CONVERSATION HISTORY */}

            <section className="border-t border-gray-100 pt-6">
              <h3 className="mb-4 flex items-center gap-2 font-bold text-slate-900">
                <MessageSquare
                  size={21}
                  className="text-[#27348b]"
                />

                Conversation History
              </h3>

              {viewTicket.messages.length > 0 ? (
                <div className="space-y-4">
                  {viewTicket.messages.map((message) => (
                    <div
                      key={message.id}
                      className="rounded-xl border border-gray-200 bg-slate-50 p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div className="rounded-lg bg-blue-100 p-2 text-[#27348b]">
                            <UserRound size={19} />
                          </div>

                          <div>
                            <p className="text-sm font-semibold text-slate-800">
                              {message.senderName}
                            </p>

                            <p className="text-xs text-slate-500">
                              {message.senderRole}
                            </p>
                          </div>
                        </div>

                        <span className="text-xs text-slate-500">
                          {formatDateTime(message.createdAt)}
                        </span>
                      </div>

                      <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-700">
                        {message.message}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-lg border border-dashed border-gray-300 p-8 text-center">
                  <MessageSquare
                    size={30}
                    className="mx-auto mb-3 text-slate-400"
                  />

                  <p className="text-sm text-slate-500">
                    No replies recorded yet.
                  </p>
                </div>
              )}
            </section>

            {/* REPLY FORM */}

            {viewTicket.status !== "Closed" ? (
              <form
                onSubmit={validateReply}
                noValidate
                className="space-y-3"
              >
                <label
                  htmlFor="ticket-reply"
                  className={labelClass}
                >
                  Write a Reply
                </label>

                <textarea
                  id="ticket-reply"
                  rows={4}
                  value={reply}
                  maxLength={5000}
                  className={inputClass}
                  placeholder="Enter your response to the school..."
                  onChange={(event) => {
                    setReply(event.target.value);
                    setReplyError("");
                    setReplyMessage("");
                  }}
                />

                {replyError && (
                  <p className={errorClass}>
                    {replyError}
                  </p>
                )}

                {replyMessage && (
                  <p
                    role="status"
                    className="rounded-lg bg-blue-50 p-3 text-sm text-blue-700"
                  >
                    {replyMessage}
                  </p>
                )}

                <div className="flex flex-wrap justify-end gap-3">
                  <button
                    type="submit"
                    className={secondaryButton}
                  >
                    Validate Reply
                  </button>

                  <button
                    type="button"
                    disabled
                    title="Available after backend integration"
                    className={primaryButton}
                  >
                    <Send size={17} />
                    Send Reply
                  </button>
                </div>
              </form>
            ) : (
              <div className="rounded-lg bg-slate-100 p-4 text-sm text-slate-600">
                This ticket is closed. Reopen it before
                sending a new response.
              </div>
            )}
          </div>
        </Modal>
      )}

      {/* ================================================= */}
      {/* MANAGE TICKET MODAL */}
      {/* ================================================= */}

      {manageTicket && updateForm && (
        <Modal
          title="Manage Support Ticket"
          description={manageTicket.ticketNumber}
          onClose={closeManageTicket}
          footer={
            <>
              <button
                type="button"
                onClick={closeManageTicket}
                className={secondaryButton}
              >
                Cancel
              </button>

              <button
                type="submit"
                form="update-ticket-form"
                className={secondaryButton}
              >
                <CheckCircle2 size={17} />
                Validate Changes
              </button>

              <button
                type="button"
                disabled
                title="Available after backend integration"
                className={primaryButton}
              >
                <Save size={17} />
                Save Changes
              </button>
            </>
          }
        >
          <form
            id="update-ticket-form"
            onSubmit={validateTicketUpdate}
            noValidate
            className="space-y-6"
          >
            <div className="flex items-center gap-3 rounded-xl bg-slate-50 p-4">
              <SchoolLogo
                name={manageTicket.schoolName}
                logo={manageTicket.schoolLogoUrl}
              />

              <div className="min-w-0 flex-1">
                <p className="font-semibold text-slate-900">
                  {manageTicket.schoolName}
                </p>

                <p className="mt-1 break-words text-sm text-slate-500">
                  {manageTicket.subject}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <DetailItem
                label="Current Status"
                value={
                  <StatusBadge status={manageTicket.status} />
                }
              />

              <DetailItem
                label="Current Priority"
                value={
                  <PriorityBadge priority={manageTicket.priority} />
                }
              />
            </div>

            {/* UPDATE STATUS */}

            <div>
              <label
                htmlFor="update-ticket-status"
                className={labelClass}
              >
                Ticket Status
              </label>

              <select
                id="update-ticket-status"
                value={updateForm.status}
                className={inputClass}
                onChange={(event) =>
                  updateTicketField(
                    "status",
                    event.target.value as TicketStatus
                  )
                }
              >
                {[
                  manageTicket.status,
                  ...statusTransitions[manageTicket.status],
                ].map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </div>

            {/* UPDATE PRIORITY */}

            <div>
              <label
                htmlFor="update-ticket-priority"
                className={labelClass}
              >
                Priority
              </label>

              <select
                id="update-ticket-priority"
                value={updateForm.priority}
                className={inputClass}
                onChange={(event) =>
                  updateTicketField(
                    "priority",
                    event.target.value as TicketPriority
                  )
                }
              >
                {ticketPriorities.map((priority) => (
                  <option key={priority} value={priority}>
                    {priority}
                  </option>
                ))}
              </select>
            </div>

            {/* UPDATE ASSIGNMENT */}

            <div>
              <label
                htmlFor="update-ticket-agent"
                className={labelClass}
              >
                Assign Support Team Member
              </label>

              <select
                id="update-ticket-agent"
                value={updateForm.assignedToId}
                disabled={agents === null}
                className={inputClass}
                onChange={(event) =>
                  updateTicketField(
                    "assignedToId",
                    event.target.value
                  )
                }
              >
                <option value="">Unassigned</option>

                {(agents ?? []).map((agent) => (
                  <option key={agent.id} value={agent.id}>
                    {agent.name}
                  </option>
                ))}

                {manageTicket.assignedToId &&
                  !(agents ?? []).some(
                    (agent) =>
                      agent.id === manageTicket.assignedToId
                  ) && (
                    <option value={manageTicket.assignedToId}>
                      {manageTicket.assignedToName ||
                        "Current assigned agent"}
                    </option>
                  )}
              </select>
            </div>

            {/* RESOLUTION NOTES */}

            <div>
              <label
                htmlFor="resolution-notes"
                className={labelClass}
              >
                Resolution Notes
                {(updateForm.status === "Resolved" ||
                  updateForm.status === "Closed") &&
                  " *"}
              </label>

              <textarea
                id="resolution-notes"
                rows={4}
                maxLength={5000}
                value={updateForm.resolutionNotes}
                className={inputClass}
                placeholder="Describe the fix or final resolution..."
                onChange={(event) =>
                  updateTicketField(
                    "resolutionNotes",
                    event.target.value
                  )
                }
              />

              <p className="mt-2 text-xs text-slate-500">
                Resolution notes are mandatory when
                resolving or closing a ticket.
              </p>
            </div>

            {updateError && (
              <div
                role="alert"
                className="rounded-lg bg-red-50 p-4 text-sm text-red-700"
              >
                {updateError}
              </div>
            )}

            {updateMessage && (
              <div
                role="status"
                className="rounded-lg bg-blue-50 p-4 text-sm text-blue-700"
              >
                {updateMessage}
              </div>
            )}

            <div className="flex items-start gap-3 rounded-lg bg-slate-50 p-4">
              <Info
                size={19}
                className="shrink-0 text-[#27348b]"
              />

              <p className="text-xs leading-relaxed text-slate-600">
                Ticket updates, assignment changes and
                resolutions should be recorded in the
                backend audit logs. Support history should
                not be permanently deleted.
              </p>
            </div>
          </form>
        </Modal>
      )}

      {/* ================= SUPPORT INFORMATION ================= */}

      <div className="flex items-start gap-3 rounded-xl border border-gray-200 bg-white p-4">
        <CalendarDays
          size={20}
          className="mt-0.5 shrink-0 text-[#27348b]"
        />

        <div>
          <p className="text-sm font-semibold text-slate-700">
            Support Management
          </p>

          <p className="mt-1 text-xs leading-relaxed text-slate-500">
            Support tickets are associated with registered
            schools. Ticket creation, responses, assignments
            and resolution tracking require backend integration.
          </p>
        </div>
      </div>
    </div>
  );
}