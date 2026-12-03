import { useState } from "react";
import { School } from "lucide-react";
import PageHeader from "../../../components/common/PageHeader";
import StatusBadge from "../../../components/common/StatusBadge";
import FeatureConfiguration from
  "../components/features/FeatureConfiguration";
import {
  getPreviewSchools,
} from "../utils/schoolPreviewStore";
export default function FeatureManagement() {
  const [schools] = useState(getPreviewSchools);
  const [schoolId, setSchoolId] = useState(
    () => schools[0]?.id ?? ""
  );
  const [dirty, setDirty] = useState(false);
  const selectedSchool = schools.find(
    school => school.id === schoolId
  );
  function switchSchool(nextId: string) {
    if (nextId === schoolId) return;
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
        Demonstration configuration only.
        Actual school feature access is not enforced.
      </p>
      <section className="rounded-xl border
        border-gray-200 bg-white p-5 shadow-sm">
        <label className="block text-sm
          font-medium text-gray-700">
          Select School
          <select
            value={schoolId}
            onChange={event =>
              switchSchool(event.target.value)
            }
            className="mt-2 min-h-10 w-full max-w-xl
              rounded-lg border border-gray-300
              bg-white px-3 py-2 text-sm
              text-gray-900 outline-none
              focus:border-blue-500"
          >
            <option value="" disabled>
              Select School
            </option>
            {schools.map(school => (
              <option
                key={school.id}
                value={school.id}
              >
                {school.name} - {school.code}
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
                {selectedSchool.code} - {selectedSchool.city}
              </p>
            </div>
            <StatusBadge
              status={selectedSchool.status}
            />
          </div>
        )}
      </section>
      {selectedSchool ? (
        <FeatureConfiguration
          key={selectedSchool.id}
          schoolId={selectedSchool.id}
          onDirtyChange={setDirty}
        />
      ) : (
        <div className="rounded-xl border
          border-gray-200 bg-white p-10
          text-center text-sm text-gray-500">
          No school selected.
        </div>
      )}
    </div>
  );
}