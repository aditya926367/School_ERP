// Parent > My Children
// List: GET /api/parent/children (only children linked to this parent).
// Details: GET /api/parent/children/:studentId (checked again on the server).
// Shows only fields the school records; nothing is invented.
import { useState } from "react";
import { GraduationCap, Search, UserRound, X } from "lucide-react";

import DotsLoader from "../../components/common/DotsLoader";
import { getParentChild, type ParentChildSummary } from "../../../api/parent/parentPortalApi";
import { PARENT_POLICIES, useParentChildren, useParentResource } from "../../utils/parentChildSelection";
import { ErrorBox, PageTitle, StatCard, StatusPill } from "../../components/parent/ParentPortalUi";
import { NOT_RECORDED, childGate, errorMessage, plural } from "../../utils/parentFormat";

export default function Children() {
  const selection = useParentChildren();
  const [search, setSearch] = useState("");
  const [openId, setOpenId] = useState("");
  const details = useParentResource(
    "child",
    PARENT_POLICIES.children,
    [openId],
    openId ? (signal) => getParentChild(openId, signal) : null,
    [openId]
  );

  const gate = childGate(selection, "children");
  const children = selection.children ?? [];
  const query = search.trim().toLowerCase();
  const shown = children.filter(
    (c) => !query || c.name.toLowerCase().includes(query) || (c.admission_no ?? "").toLowerCase().includes(query)
  );
  const enrolled = children.filter((c) => c.enrollment).length;

  return (
    <div className="min-h-screen space-y-6 bg-slate-50 p-4 sm:p-6">
      <PageTitle
        title="My Children"
        subtitle={
          children.length > 0
            ? `${plural(children.length, "child is", "children are")} linked to your account.`
            : "Children linked to your account."
        }
      />

      {gate ?? (
        <>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <StatCard label="Linked children" value={children.length} icon={<UserRound size={21} className="text-[#27348b]" />} />
            <StatCard
              label="Enrolled this year"
              value={enrolled}
              hint={enrolled < children.length ? `${plural(children.length - enrolled, "child is", "children are")} not enrolled in a class` : undefined}
              icon={<GraduationCap size={21} className="text-[#27348b]" />}
            />
          </div>

          {children.length > 3 && (
            <div className="relative max-w-md">
              <Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by name or admission number"
                aria-label="Search children"
                className="w-full rounded-lg border border-gray-200 bg-white py-2.5 pl-9 pr-3 text-sm outline-none focus:border-[#27348b]"
              />
            </div>
          )}

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
            {shown.map((child) => (
              <ChildCard
                key={child.id}
                child={child}
                selected={child.id === selection.selectedId}
                onSelect={() => selection.select(child.id)}
                onOpen={() => setOpenId(child.id)}
              />
            ))}
          </div>
          {shown.length === 0 && <p className="text-sm text-gray-500">No child matches your search.</p>}
        </>
      )}

      {openId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true" aria-labelledby="child-details-title">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <h2 id="child-details-title" className="text-lg font-bold text-gray-900">
                Child Details
              </h2>
              <button type="button" onClick={() => setOpenId("")} className="rounded-lg p-1 text-gray-500 hover:bg-gray-100" aria-label="Close">
                <X size={20} />
              </button>
            </div>
            <div className="mt-4">
              {details.loading ? (
                <DotsLoader block label="Loading details" />
              ) : !details.data ? (
                <ErrorBox message={errorMessage(details.error, "Could not load the details.")} onRetry={details.retry} pending={details.pending} />
              ) : (
                <dl className="grid grid-cols-2 gap-4 text-sm">
                  <Item label="Name" value={details.data.name} />
                  <Item label="Admission No." value={details.data.admission_no} />
                  <Item label="Class" value={details.data.enrollment?.class_name} />
                  <Item label="Section" value={details.data.enrollment?.section_name} />
                  <Item label="Roll No." value={details.data.enrollment?.roll_no} />
                  <Item label="Academic Year" value={details.data.enrollment?.academic_year_name} />
                  <Item label="Student Status" value={details.data.status.replace(/_/g, " ")} />
                  <Item label="Your Link" value={details.data.is_primary ? "Primary guardian" : "Guardian"} />
                </dl>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Item({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div>
      <dt className="text-xs text-gray-500">{label}</dt>
      <dd className="mt-1 font-semibold text-gray-900">{value || NOT_RECORDED}</dd>
    </div>
  );
}

function ChildCard({ child, selected, onSelect, onOpen }: { child: ParentChildSummary; selected: boolean; onSelect: () => void; onOpen: () => void }) {
  const e = child.enrollment;
  return (
    <div className={`rounded-xl border bg-white p-5 shadow-sm ${selected ? "border-[#27348b]" : "border-gray-200"}`}>
      <div className="flex items-start gap-4">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#27348b] text-lg font-bold text-white">
          {child.first_name.slice(0, 1).toUpperCase()}
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-lg font-semibold text-gray-800">{child.name}</h2>
          <p className="mt-1 text-sm text-gray-500">
            {e?.class_name ? `Class ${e.class_name}${e.section_name ? ` – ${e.section_name}` : ""}` : "Not enrolled in a class this year"}
          </p>
          <p className="mt-1 text-xs text-gray-500">
            Adm. {child.admission_no || NOT_RECORDED}
            {e?.roll_no ? ` · Roll ${e.roll_no}` : ""}
          </p>
        </div>
        {child.status !== "active" && <StatusPill status={child.status} />}
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" onClick={onOpen} className="rounded-lg border border-gray-200 px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50">
          View details
        </button>
        {selected ? (
          <span className="rounded-lg bg-[#27348b]/10 px-3 py-1.5 text-sm font-medium text-[#27348b]">Selected</span>
        ) : (
          <button type="button" onClick={onSelect} className="rounded-lg bg-[#27348b] px-3 py-1.5 text-sm font-medium text-white hover:bg-[#1f2a73]">
            Show this child
          </button>
        )}
      </div>
    </div>
  );
}
