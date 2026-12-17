import { useEffect, useState } from "react";
import { getSchoolById } from "../../../../api/super-admin/school.api";
import {
  getOrganizationById,
  mapOrganization,
} from "../../../../api/super-admin/organization.api";
import {
  getSchoolTypes,
  getEducationBoards,
} from "../../../../api/super-admin/master-data.api";
import type {
  SchoolDetailsResponse,
} from "../types/school-api.types";
import type {
  LiveOrganization,
} from "../types/organization-api.types";
import type { ReactNode } from "react";
import {
  useNavigate,
  useParams,
} from "react-router-dom";
import {
  ArrowLeft,
  School,
  Building2,
  Users,
  MapPin,
  BookOpen,
  CalendarDays,
  ClipboardList,
  Pencil,
  SearchX,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import PageHeader from "../../../components/common/PageHeader";
import StatusBadge from "../../../components/common/StatusBadge";
import DotsLoader from "../../../components/common/DotsLoader";


const BASE = "/super-admin";
const tabs = [
  "Overview",
  "Academics",
  "School Admins",
  "Subscription",
  "Features",
  "Activity Logs",
] as const;
type Tab = typeof tabs[number];
const panel =
  "rounded-xl border border-gray-200 bg-white shadow-sm";
const primaryButton =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-[#27348b] px-4 py-2 text-sm font-medium text-white hover:bg-[#202b75]";
const secondaryButton =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50";
function formatDate(value?: string) {
  if (!value) return "Not configured";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}
interface DetailFieldProps {
  label: string;
  value?: ReactNode;
}
function DetailField({
  label,
  value,
}: DetailFieldProps) {
  return (
    <div className="min-w-0">
      <p className="text-xs font-medium text-gray-500">
        {label}
      </p>
      <div className="mt-1.5 break-words text-sm
        font-medium text-gray-900">
        {value === undefined ||
         value === null ||
         value === ""
          ? "Not configured"
          : value}
      </div>
    </div>
  );
}
interface DetailSectionProps {
  title: string;
  icon: LucideIcon;
  children: ReactNode;
}
function DetailSection({
  title,
  icon: Icon,
  children,
}: DetailSectionProps) {
  return (
    <section className={panel}>
      <div className="flex items-center justify-between
        gap-3 border-b border-gray-200 px-5 py-4">
        <h2 className="text-lg font-semibold text-gray-900">
          {title}
        </h2>
        <Icon size={22} className="text-blue-600" />
      </div>
      <div className="grid grid-cols-1
        gap-x-8 gap-y-6 p-5 sm:grid-cols-2
        xl:grid-cols-3">
        {children}
      </div>
    </section>
  );
}
interface EmptySectionProps {
  icon: LucideIcon;
  loading?: boolean;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}
function EmptySection({
  icon: Icon,
  loading = false,
  title,
  description,
  actionLabel,
  onAction,
}: EmptySectionProps) {
  return (
    <section className={`${panel} px-5 py-12`}>
      <div className="mx-auto max-w-md text-center">
        <div className="mx-auto mb-4 flex h-14 w-14
          items-center justify-center rounded-lg
          bg-gray-50">
          {loading ? <DotsLoader size="sm" /> : (
            <Icon size={28} className="text-gray-400" strokeWidth={1.5} />
          )}
        </div>
        <h3 className="text-base font-semibold text-gray-900">
          {title}
        </h3>
        <p className="mt-2 text-sm leading-relaxed text-gray-500">
          {description}
        </p>
        {actionLabel && onAction && (
          <button
            type="button"
            onClick={onAction}
            className={`${primaryButton} mt-5`}
          >
            {actionLabel}
          </button>
        )}
      </div>
    </section>
  );
}
export default function SchoolDetails() {
  const navigate = useNavigate();
  const params = useParams();
  // Support the existing route's parameter name.
  const schoolId = params.id ?? params.schoolId;
  const [activeTab, setActiveTab] =
    useState<Tab>("Overview");
  const [data, setData] =
    useState<SchoolDetailsResponse | null>(null);
  const [organization, setOrganization] =
    useState<LiveOrganization | null>(null);
  const [schoolTypeName, setSchoolTypeName] =
    useState("");
  const [boardName, setBoardName] =
    useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [lookupError, setLookupError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setData(null);
    setOrganization(null);
    setSchoolTypeName("");
    setBoardName("");
    setError("");
    setLookupError("");
    setLoading(true);
    async function loadDetails() {
      try {
        if (!schoolId) {
          throw new Error("School ID is missing.");
        }
        const result = await getSchoolById(
          schoolId,
          controller.signal
        );
        if (controller.signal.aborted) return;
        setData(result);
        const [
          organizationResult,
          schoolTypesResult,
          boardsResult,
        ] = await Promise.allSettled([
          result.school.organization_id
            ? getOrganizationById(
                result.school.organization_id
              ).then(mapOrganization)
            : Promise.resolve(null),
          getSchoolTypes(controller.signal),
          getEducationBoards(controller.signal),
        ]);
        if (controller.signal.aborted) return;
        if (organizationResult.status === "fulfilled") {
          setOrganization(organizationResult.value);
        }
        if (schoolTypesResult.status === "fulfilled") {
          const name = schoolTypesResult.value.find(
            item =>
              item.id === result.school.school_type_id
          )?.name;
          setSchoolTypeName(
            name ??
            (result.school.school_type_id
              ? "Inactive or unavailable"
              : "")
          );
        }
        if (boardsResult.status === "fulfilled") {
          const name = boardsResult.value.find(
            item =>
              item.id === result.school.education_board_id
          )?.name;
          setBoardName(
            name ??
            (result.school.education_board_id
              ? "Inactive or unavailable"
              : "")
          );
        }
        if ([
          organizationResult,
          schoolTypesResult,
          boardsResult,
        ].some(item => item.status === "rejected")) {
          setLookupError(
            "Some related school information could not be loaded."
          );
        }
      } catch (cause) {
        if (!controller.signal.aborted) {
          setError(
            cause instanceof Error
              ? cause.message
              : "Unable to load school details."
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }
    void loadDetails();
    return () => controller.abort();
  }, [schoolId, refreshKey]);
  if (loading || !data || error || data.school.id !== schoolId) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="School Details"
          description="View registered school information."
        />
        <EmptySection
          icon={SearchX}
          loading={loading}
          title={loading
            ? "Loading school details..."
            : "School details unavailable"}
          description={loading
            ? "Retrieving information from the platform database."
            : error || "School record not available."}
          actionLabel={loading ? "Back to Schools" : "Retry"}
          onAction={() =>
            loading
              ? navigate(`${BASE}/schools`)
              : setRefreshKey(value => value + 1)
          }
        />
        <button
          type="button"
          className={secondaryButton}
          onClick={() => navigate(`${BASE}/schools`)}
        >
          Back to Schools
        </button>
      </div>
    );
  }
  const row = data.school;
  const school = {
    id: row.id,
    code: row.school_code,
    name: row.name,
    city: row.city ?? "",
    state: row.state ?? "",
    email: row.email ?? "",
    phone: row.phone ?? "",
    address: row.address ?? "",
    board: row.education_board_name ?? boardName,
    createdAt: row.created_at,
    status: row.status === "active"
      ? "Active"
      : row.status === "inactive"
      ? "Inactive"
      : row.status,
  };
  const currentAcademicYear =
    data.academic_years.find(
      item => item.is_current
    );
  const details = {
    schoolType:
      row.school_type_name ?? schoolTypeName,
    website: row.website ?? "",
    pinCode: row.postal_code ?? "",
    academicYear: currentAcademicYear?.name,
    startDate: currentAcademicYear?.start_date,
    endDate: currentAcademicYear?.end_date,
  };const overviewCards = [
    {
      label: "Assigned Administrators",
      value: data.administrators.length.toLocaleString("en-IN"),
      icon: Users,
    },
    {
      label: "Education Board",
      value: school.board || "Not configured",
      icon: BookOpen,
    },
    {
      label: "School Code",
      value: school.code,
      icon: School,
    },
  ];
  return (
    <div className="space-y-6">
      {/* Page header */}
      <PageHeader
        title="School Details"
        description="View and manage registered school information."
        actions={
          <button
            type="button"
            onClick={() => navigate(`${BASE}/schools`)}
            className={secondaryButton}
          >
            <ArrowLeft size={17} />
            Back to Schools
          </button>
        }
      />
      <p className="text-xs text-gray-500">
        School information is retrieved from the platform database.
      </p>
      {lookupError && (
        <div
          role="alert"
          className="rounded-lg border border-amber-200 bg-white p-4 text-sm text-amber-800"
        >
          {lookupError}
          <button
            type="button"
            className="ml-3 underline"
            onClick={() =>
              setRefreshKey(value => value + 1)
            }
          >
            Retry
          </button>
        </div>
      )}{/* School profile header */}
      <section className={`${panel} p-5 sm:p-6`}>
        <div className="flex flex-wrap items-center
          justify-between gap-4">
          <div className="flex min-w-0 items-center gap-4">
            <div className="flex h-14 w-14 shrink-0
              items-center justify-center rounded-lg
              bg-blue-50">
              <School
                size={30}
                className="text-blue-600"
                strokeWidth={1.75}
              />
            </div>
            <div className="min-w-0">
              <h2 className="break-words text-xl
                font-bold text-gray-900">
                {school.name}
              </h2>
              <p className="mt-1 text-sm text-gray-500">
                {school.code} -{" "}
                {organization?.name ?? "Unassigned"}
              </p>
              <div className="mt-2 flex items-center
                gap-1.5 text-sm text-gray-500">
                <MapPin size={15} className="shrink-0" />
                <span>
                  {school.city}, {school.state}
                </span>
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <StatusBadge status={school.status} />
            <button
              type="button"
              onClick={() =>
                navigate(`${BASE}/schools`, {
                  state: {
                    editSchoolId: school.id,
                  },
                })
              }
              className={secondaryButton}
            >
              <Pencil size={16} />
              Edit School
            </button>
          </div>
        </div>
        {/* School statistics */}
        <div className="mt-6 grid grid-cols-1
          gap-4 border-t border-gray-200 pt-6
          sm:grid-cols-3">
          {overviewCards.map(item => {
            const Icon = item.icon;
            return (
              <div
                key={item.label}
                className="flex items-center justify-between
                  gap-3 rounded-lg bg-gray-50 p-4"
              >
                <div className="min-w-0">
                  <p className="text-xs text-gray-500">
                    {item.label}
                  </p>
                  <p className="mt-2 break-words text-lg
                    font-semibold text-gray-900">
                    {item.value}
                  </p>
                </div>
                <Icon
                  size={22}
                  className="shrink-0 text-blue-600"
                />
              </div>
            );
          })}
        </div>
      </section>
      {/* Navigation tabs */}
      <section className={`${panel} overflow-hidden`}>
        <div
          role="group"
          aria-label="School details sections"
          className="flex overflow-x-auto px-4"
        >
          {tabs.map(tab => (
            <button
              key={tab}
              type="button"
              aria-pressed={activeTab === tab}
              onClick={() => setActiveTab(tab)}
              className={`shrink-0 whitespace-nowrap
                border-b-2 px-4 py-4 text-sm
                font-medium transition-colors
                focus-visible:outline-2
                focus-visible:outline-blue-600
                ${activeTab === tab
                  ? "border-[#27348b] text-[#27348b]"
                  : "border-transparent text-gray-500 hover:bg-gray-50 hover:text-gray-900"}
              `}
            >
              {tab}
            </button>
          ))}
        </div>
      </section>
      {/* Overview */}
      {activeTab === "Overview" && (
        <div className="space-y-6">
          <DetailSection
            title="School Information"
            icon={School}
          >
            <DetailField
              label="School Name"
              value={school.name}
            />
            <DetailField
              label="School Code"
              value={school.code}
            />
            <DetailField
              label="Education Board"
              value={school.board}
            />
            <DetailField
              label="School Type"
              value={details?.schoolType}
            />
            <DetailField
              label="Legal Name"
              value={row.legal_name}
            />
            <DetailField
              label="Affiliation Number"
              value={row.affiliation_number}
            />
            <DetailField
              label="Contact Person"
              value={row.contact_person}
            />
            <DetailField
              label="Country"
              value={row.country}
            />
            <DetailField
              label="Timezone"
              value={row.timezone}
            />
            <DetailField
              label="Currency"
              value={row.currency}
            />
            <DetailField
              label="Registration Date"
              value={formatDate(school.createdAt)}
            />
            <DetailField
              label="School Status"
              value={
                <StatusBadge status={school.status} />
              }
            />
          </DetailSection>
          <DetailSection
            title="Organization Information"
            icon={Building2}
          >
            <DetailField
              label="Organization Name"
              value={organization?.name}
            />
            <DetailField
              label="Organization Code"
              value={organization?.code}
            />
            <DetailField
              label="Contact Person"
              value={organization?.ownerName}
            />
            <DetailField
              label="Organization Email"
              value={organization?.email}
            />
            <DetailField
              label="Organization Contact"
              value={organization?.phone}
            />
            <DetailField
              label="Organization Status"
              value={organization
                ? <StatusBadge status={organization.status} />
                : undefined}
            />
          </DetailSection>
          <DetailSection
            title="Contact and Address"
            icon={MapPin}
          >
            <DetailField
              label="Email Address"
              value={school.email}
            />
            <DetailField
              label="Contact Number"
              value={school.phone}
            />
            <DetailField
              label="Website"
              value={details?.website}
            />
            <DetailField
              label="City"
              value={school.city}
            />
            <DetailField
              label="State"
              value={school.state}
            />
            <DetailField
              label="PIN Code"
              value={details?.pinCode}
            />
            <div className="sm:col-span-2 xl:col-span-3">
              <DetailField
                label="School Address"
                value={school.address}
              />
            </div>
          </DetailSection>
        </div>
      )}
      {/* Academic information */}
      {activeTab === "Academics" && (
        <DetailSection
          title="Academic Configuration"
          icon={CalendarDays}
        >
          <DetailField
            label="Education Board"
            value={school.board}
          />
          <DetailField
            label="Academic Year"
            value={details?.academicYear}
          />
          <DetailField
            label="Session Start Date"
            value={formatDate(details?.startDate)}
          />
          <DetailField
            label="Session End Date"
            value={formatDate(details?.endDate)}
          />
        </DetailSection>
      )}
      {/* School Admins */}
      {activeTab === "School Admins" && (
        <section className={panel}>
          <div className="flex flex-wrap items-center
            justify-between gap-3 border-b
            border-gray-200 px-5 py-4">
            <h2 className="text-lg font-semibold text-gray-900">
              Assigned Administrators
            </h2>
            <span className="text-xs text-gray-500">Read-only administrator information</span>
          </div>
          <div className="space-y-3 p-5">
            {data.administrators.map(admin => (
                <div
                  key={admin.id}
                  className="flex flex-wrap items-center
                    justify-between gap-3 rounded-lg
                    border border-gray-200 p-4"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-gray-900">
                      {admin.full_name}
                    </p>
                    <p className="mt-1 text-xs text-gray-500">
                      {admin.username} - {admin.email}
                    </p>
                  </div>
                  <StatusBadge status={admin.status === "active" ? "Active" : admin.status === "inactive" ? "Inactive" : admin.status ?? "Unknown"} />
                </div>
              ))}
            {data.administrators.length === 0 && (
              <p className="py-5 text-center text-sm text-gray-500">
                No administrators assigned to this school.
              </p>
            )}
          </div>
        </section>
      )}
      {/* Subscription */}
      {activeTab === "Subscription" && (
        <EmptySection
          icon={ClipboardList}
          title="Subscription integration pending"
          description="Live school subscriptions, invoices and payments will be available after the billing module is connected."
        />
      )}
      {/* Features */}
      {activeTab === "Features" && (
        <EmptySection
          icon={School}
          title="Feature configuration integration pending"
          description="School feature settings will be available after the feature management interface is connected to the backend."
        />
      )}{/* Activity logs */}
      {activeTab === "Activity Logs" && (
        <EmptySection
          icon={ClipboardList}
          title="Activity logs not available"
          description="School creation, configuration changes and administrative activities will be displayed here once audit records are connected."
        />
      )}
    </div>
  );
}