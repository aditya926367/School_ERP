import { useEffect, useState } from "react";
import { School } from "lucide-react";
import PageHeader from "../../../components/common/PageHeader";
import StatusBadge from "../../../components/common/StatusBadge";
import FeatureConfiguration from
  "../components/features/FeatureConfiguration";
import { getSchools } from "../../../../api/super-admin/school.api";
import type { SchoolApiRecord } from "../types/school-api.types";
import DotsLoader from "../../../components/common/DotsLoader";

const PAGE_SIZE = 100;

// Load every school (page by page)
async function loadAllSchools(signal: AbortSignal) {
  const all: SchoolApiRecord[] = [];
  let page = 1;
  let pages = 1;
  do {
    const result = await getSchools({ page, limit: PAGE_SIZE }, signal);
    all.push(...result.records);
    pages = result.pagination.totalPages;
    page += 1;
  } while (page <= pages);
  return all;
}

export default function FeatureManagement() {
  const [schools, setSchools] = useState<SchoolApiRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [schoolId, setSchoolId] = useState("");
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    loadAllSchools(controller.signal)
      .then(records => {
        if (controller.signal.aborted) return;
        setSchools(records);
        setSchoolId(current => current || records[0]?.id || "");
      })
      .catch(cause => {
        if (!controller.signal.aborted) {
          setError(
            cause instanceof Error
              ? cause.message
              : "Unable to load schools."
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  const selectedSchool = schools.find(
    school => school.id === schoolId
  );

  function switchSchool(nextId: string) {
    if (busy || nextId === schoolId) return;
    if (
      dirty &&
      !window.confirm(
        "Discard unsaved feature changes?"
      )
    ) {
      return;
    }
    setSchoolId(nextId);
    setDirty(false);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Feature Management"
        description="Configure ERP modules for individual schools."
      />
      <p className="text-xs text-gray-500">
        Changes are saved to the database. Feature disabling remains blocked until access-control coverage is verified.
      </p>
      {error && (
        <p role="alert" className="rounded-lg border border-red-200 bg-white p-4 text-sm text-red-700">
          {error}
        </p>
      )}
      <section className="rounded-xl border
        border-gray-200 bg-white p-5 shadow-sm">
        <label className="block text-sm
          font-medium text-gray-700">
          Select School
          <select
            value={schoolId}
            disabled={loading || busy}
            onChange={event =>
              switchSchool(event.target.value)
            }
            className="mt-2 min-h-10 w-full max-w-xl
              rounded-lg border border-gray-300
              bg-white px-3 py-2 text-sm
              text-gray-900 outline-none
              focus:border-blue-500 disabled:bg-gray-50"
          >
            <option value="" disabled>
              {loading ? "Loading schools..." : schools.length ? "Select School" : "No schools found"}
            </option>
            {schools.map(school => (
              <option
                key={school.id}
                value={school.id}
              >
                {school.name} - {school.school_code}
                {school.status !== "active" ? " (Inactive)" : ""}
              </option>
            ))}
          </select>
        </label>
        {selectedSchool && (
          <div className="mt-4 flex flex-wrap
            items-center gap-3 rounded-lg
            bg-gray-50 p-3">
            <School
              size={22}
              className="text-blue-600"
            />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-gray-900">
                {selectedSchool.name}
              </p>
              <p className="mt-1 text-xs text-gray-500">
                {selectedSchool.school_code}
                {selectedSchool.city ? ` - ${selectedSchool.city}` : ""}
              </p>
            </div>
            <StatusBadge
              status={selectedSchool.status === "active" ? "Active" : "Inactive"}
            />
          </div>
        )}
      </section>
      {selectedSchool ? (
        <FeatureConfiguration
          key={selectedSchool.id}
          schoolId={selectedSchool.id}
          onDirtyChange={setDirty}
          onBusyChange={setBusy}
        />
      ) : (
        <div className="rounded-xl border
          border-gray-200 bg-white p-10
          text-center text-sm text-gray-500">
          {loading ? <DotsLoader size="sm" label="Loading..." /> : "No school selected."}
        </div>
      )}
    </div>
  );
}
