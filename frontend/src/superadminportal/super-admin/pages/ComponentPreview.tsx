import { useState } from "react";
import type { FormEvent } from "react";
import {
  School, Users, Plus, Camera,
  CheckCircle, RotateCcw
} from "lucide-react";
import PageHeader from "../../../components/common/PageHeader";
import SearchBar from "../../../components/common/SearchBar";
import FilterSelect from "../../../components/common/FilterSelect";
import DataTable from "../../../components/common/DataTable";
import type { DataTableColumn } from "../../../components/common/DataTable";
import Pagination from "../../../components/common/Pagination";
import StatusBadge from "../../../components/common/StatusBadge";
import ActionButtons from "../../../components/common/ActionButtons";
import SummaryCard from "../../../components/common/SummaryCard";
import CameraCapture from "../../../components/common/cameraCapture";
import StatCard from "../../../components/StatCard";
type SchoolRecord = {
  id: string;
  name: string;
  city: string;
  students: number;
  status: string;
};
const demoSchools: SchoolRecord[] = [
  { id: "SCH001", name: "Sunrise Public School", city: "Noida", students: 1250, status: "Active" },
  { id: "SCH002", name: "Green Valley Academy", city: "Greater Noida", students: 980, status: "Active" },
  { id: "SCH003", name: "Oxford Public School", city: "Patna", students: 850, status: "Inactive" },
  { id: "SCH004", name: "Delhi Heights School", city: "New Delhi", students: 1600, status: "Pending" },
  { id: "SCH005", name: "Modern International School", city: "Ghaziabad", students: 720, status: "Active" },
  { id: "SCH006", name: "Lotus Valley Academy", city: "Noida", students: 1100, status: "Active" },
];
const primary =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-[#27348b] px-4 py-2.5 text-sm font-medium text-white hover:opacity-90";
const secondary =
  "inline-flex items-center justify-center gap-2 rounded-lg border border-gray-200 bg-white px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50";
const inputClass =
  "mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100";
export default function ComponentPreview() {
  const [records, setRecords] = useState(demoSchools);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("All");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);
  const [mode, setMode] = useState<
    "view" | "edit" | "add" | "delete" | null
  >(null);
  const [selected, setSelected] =
    useState<SchoolRecord | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [photo, setPhoto] = useState("");
  const filtered = records.filter(record => {
    const text =
      `${record.name} ${record.id} ${record.city}`.toLowerCase();
    return text.includes(search.toLowerCase()) &&
      (status === "All" || record.status === status);
  });
  const totalPages = Math.max(
    1, Math.ceil(filtered.length / pageSize)
  );
  const currentPage = Math.min(page, totalPages);
  const rows = filtered.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );
  function openRecord(
    record: SchoolRecord,
    action: "view" | "edit" | "delete"
  ) {
    setSelected({ ...record });
    setMode(action);
  }
  function addSchool() {
    setSelected({
      id: `SCH-${crypto.randomUUID().slice(0, 8)}`,
      name: "",
      city: "",
      students: 0,
      status: "Pending",
    });
    setMode("add");
  }
  function saveSchool(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected || !selected.name.trim() ||
        !selected.city.trim()) return;
    const record = {
      ...selected,
      name: selected.name.trim(),
      city: selected.city.trim(),
    };
    setRecords(previous =>
      mode === "add"
        ? [...previous, record]
        : previous.map(item =>
            item.id === record.id ? record : item
          )
    );
    setSelected(null);
    setMode(null);
  }
  const columns: DataTableColumn<SchoolRecord>[] = [
    {
      key: "school",
      header: "School name",
      render: row => (
        <div>
          <p className="text-sm font-medium text-gray-900">
            {row.name}
          </p>
          <p className="mt-1 text-xs text-gray-500">
            {row.id} - {row.city}
          </p>
        </div>
      ),
    },
    {
      key: "students",
      header: "Students",
      render: row => (
        <span className="text-sm tabular-nums">
          {row.students.toLocaleString("en-IN")}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: row => <StatusBadge status={row.status} />,
    },
    {
      key: "actions",
      header: "Actions",
      headerClassName: "text-right",
      render: row => (
        <ActionButtons
          onView={() => openRecord(row, "view")}
          onEdit={() => openRecord(row, "edit")}
          onDelete={() => openRecord(row, "delete")}
        />
      ),
    },
  ];
  return (
    <main className="min-h-screen bg-gray-50 p-4 sm:p-6">
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="rounded-lg border border-gray-200 bg-white px-4 py-3 text-sm text-gray-600">
          Component preview - demonstration data only.
          Changes are not saved to the database.
        </div>
        <PageHeader
          breadcrumb="Design System / Shared Components"
          title="School Management"
          description="Review the existing ERP components before approving the design."
          actions={
            <button className={primary} onClick={addSchool}>
              <Plus size={17} />
              Add school
            </button>
          }
        />
        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <SummaryCard
            label="Total schools"
            value={records.length}
            icon={<School size={20} />}
          />
          <SummaryCard
            label="Active schools"
            value={records.filter(r => r.status === "Active").length}
            icon={<CheckCircle size={20} />}
            iconClassName="text-emerald-700"
            iconBackgroundClassName="bg-emerald-50"
          />
          <StatCard
            title="Total students"
            value={records.reduce((sum, r) =>
              sum + r.students, 0).toLocaleString("en-IN")}
            subtitle="Across registered schools"
            icon={Users}
          />
        </section>
        <section className="rounded-lg border border-gray-200 bg-white">
          <div className="space-y-4 p-4">
            <h2 className="text-base font-semibold text-gray-900">
              Registered schools
            </h2>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="w-full sm:max-w-sm">
                <SearchBar
                  value={search}
                  onChange={value => {
                    setSearch(value);
                    setPage(1);
                  }}
                  placeholder="Search school name or code..."
                />
              </div>
              <FilterSelect
                value={status}
                onChange={value => {
                  setStatus(value);
                  setPage(1);
                }}
                options={["Active", "Inactive", "Pending"]}
                placeholder="All statuses"
                className="!mt-0 !w-auto"
              />
              <button
                className={secondary}
                onClick={() => {
                  setSearch("");
                  setStatus("All");
                  setPage(1);
                }}
              >
                <RotateCcw size={16} />
                Reset
              </button>
            </div>
            <DataTable
              data={rows}
              columns={columns}
              rowKey={row => row.id}
              emptyState={
                <div className="py-4">
                  <p className="font-medium text-gray-700">
                    No records found
                  </p>
                  <p className="mt-1 text-sm text-gray-500">
                    Try changing the search or filters.
                  </p>
                </div>
              }
            />
          </div>
          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            totalItems={filtered.length}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={size => {
              setPageSize(size);
              setPage(1);
            }}
          />
        </section>
        <section className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-4 rounded-lg border border-gray-200 bg-white p-5">
            <h2 className="font-semibold">Status badges</h2>
            <div className="flex flex-wrap gap-3">
              {[
                "Active", "Inactive", "Pending",
                "Approved", "Rejected", "Present",
                "Absent", "Late", "Leave", "Paid",
                "Overdue", "Completed"
              ].map(value => (
                <StatusBadge key={value} status={value} />
              ))}
            </div>
            <h2 className="font-semibold">Action buttons</h2>
            <ActionButtons
              className="!justify-start"
              showPrint
              showDownload
              onView={() => alert("View action")}
              onEdit={() => alert("Edit action")}
              onDelete={() => alert("Delete action")}
              onPrint={() => window.print()}
              onDownload={() => {
                const blob = new Blob(
                  [JSON.stringify(records, null, 2)],
                  { type: "application/json" }
                );
                const url = URL.createObjectURL(blob);
                const link = document.createElement("a");
                link.href = url;
                link.download = "demo-schools.json";
                link.click();
                URL.revokeObjectURL(url);
              }}
            />
          </div>
          <div className="space-y-4 rounded-lg border border-gray-200 bg-white p-5">
            <h2 className="font-semibold">Form controls</h2>
            <label className="block text-sm text-gray-700">
              School name
              <input className={inputClass} placeholder="Enter school name" />
            </label>
            <label className="block text-sm text-gray-700">
              School type
              <select className={inputClass} defaultValue="">
                <option value="" disabled>Select school type</option>
                <option>Private</option>
                <option>Government</option>
              </select>
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" className="accent-[#27348b]" />
              Enable notifications
            </label>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={primary} onClick={addSchool}>
                Primary action
              </button>
              <button type="button" className={secondary} onClick={() => alert("Secondary action")}>
                Secondary action
              </button>
              <button disabled className={`${secondary} cursor-not-allowed opacity-50`}>
                Disabled
              </button>
            </div>
          </div>
        </section>
        <section className="rounded-lg border border-gray-200 bg-white p-5 space-y-3">
          <h2 className="font-semibold">Camera capture</h2>
          {photo && (
            <img
              src={photo}
              alt="Captured preview"
              className="h-24 w-24 rounded-lg object-cover"
            />
          )}
          <button
            className={secondary}
            onClick={() => setCameraOpen(true)}
          >
            <Camera size={18} />
            Open camera
          </button>
          {photo && (
            <button className={secondary} onClick={() => setPhoto("")}>
              Remove photo
            </button>
          )}
        </section>
        {cameraOpen && (
          <CameraCapture
            onCapture={value => {
              setPhoto(value);
              setCameraOpen(false);
            }}
            onClose={() => setCameraOpen(false)}
          />
        )}
        {mode && selected && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby="preview-dialog-title"
              className="w-full max-w-md rounded-lg bg-white p-6 shadow-lg"
            >
              <h2 id="preview-dialog-title" className="mb-5 text-lg font-semibold">
                {mode === "add" ? "Add school"
                  : mode === "edit" ? "Edit school"
                  : mode === "delete" ? "Confirm deletion"
                  : "School details"}
              </h2>
              {mode === "delete" ? (
                <div className="space-y-5">
                  <p className="text-sm text-gray-600">
                    Remove {selected.name} from the preview records?
                  </p>
                  <button
                    className="rounded-lg bg-red-600 px-4 py-2 text-sm text-white"
                    onClick={() => {
                      setRecords(previous =>
                        previous.filter(r => r.id !== selected.id)
                      );
                      setMode(null);
                      setSelected(null);
                    }}
                  >
                    Delete
                  </button>
                </div>
              ) : mode === "view" ? (
                <div className="space-y-3 text-sm">
                  <p className="font-semibold">{selected.name}</p>
                  <p>Code: {selected.id}</p>
                  <p>City: {selected.city}</p>
                  <p>Students: {selected.students}</p>
                  <StatusBadge status={selected.status} />
                </div>
              ) : (
                <form onSubmit={saveSchool} className="space-y-4">
                  <label className="block text-sm">
                    School name
                    <input
                      required
                      className={inputClass}
                      value={selected.name}
                      onChange={e => setSelected({
                        ...selected, name: e.target.value
                      })}
                    />
                  </label>
                  <label className="block text-sm">
                    City
                    <input
                      required
                      className={inputClass}
                      value={selected.city}
                      onChange={e => setSelected({
                        ...selected, city: e.target.value
                      })}
                    />
                  </label>
                  <label className="block text-sm">
                    Status
                    <select
                      className={inputClass}
                      value={selected.status}
                      onChange={e => setSelected({
                        ...selected, status: e.target.value
                      })}
                    >
                      <option>Active</option>
                      <option>Inactive</option>
                      <option>Pending</option>
                    </select>
                  </label>
                  <button type="submit" className={primary}>
                    Save school
                  </button>
                </form>
              )}
              <button
                className={`${secondary} mt-4`}
                onClick={() => {
                  setMode(null);
                  setSelected(null);
                }}
              >
                {mode === "view" ? "Close" : "Cancel"}
              </button>
            </section>
          </div>
        )}
      </div>
    </main>
  );
}