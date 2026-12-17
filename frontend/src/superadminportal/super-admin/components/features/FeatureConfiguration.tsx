import { useEffect, useState } from "react";
import {
  Layers,
  CheckCircle,
  CircleOff,
  Clock,
  Lock,
  Save,
  RotateCcw,
} from "lucide-react";
import SummaryCard from "../../../../components/common/SummaryCard";
import SearchBar from "../../../../components/common/SearchBar";
import FilterSelect from "../../../../components/common/FilterSelect";
import StatusBadge from "../../../../components/common/StatusBadge";
import {
  getSchoolFeatures,
  bulkUpdateSchoolFeatures,
  resetSchoolFeature,
  defaultFeatureAccess,
} from "../../../../../api/super-admin/feature.api";
import type {
  SchoolFeatureApiRecord,
  FeatureUpdateItem,
} from "../../../../../api/super-admin/feature.api";
import DotsLoader from "../../../../components/common/DotsLoader";
interface Props {
  schoolId: string;
  onDirtyChange?: (dirty: boolean) => void;
  onBusyChange?: (busy: boolean) => void;
}
const panel =
  "rounded-xl border border-gray-200 bg-white shadow-sm";
const primaryButton =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-[#27348b] px-4 py-2 text-sm font-medium text-white hover:bg-[#202b75] disabled:cursor-not-allowed disabled:opacity-50";
const secondaryButton =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50";
function errorText(cause: unknown, fallback: string) {
  return cause instanceof Error ? cause.message : fallback;
}
export default function FeatureConfiguration({
  schoolId,
  onDirtyChange,
  onBusyChange,
}: Props) {
  // Saved state from the database
  const [features, setFeatures] =
    useState<SchoolFeatureApiRecord[]>([]);
  // Unsaved toggles: feature_code -> enabled
  const [draft, setDraft] =
    useState<Record<string, boolean>>({});
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    getSchoolFeatures(schoolId, controller.signal)
      .then(rows => {
        if (controller.signal.aborted) return;
        setFeatures(rows);
        setDraft({});
        setReason("");
      })
      .catch(cause => {
        if (!controller.signal.aborted) {
          setError(errorText(cause, "Unable to load school features."));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [schoolId, refreshKey]);

  const isActive = (feature: SchoolFeatureApiRecord) =>
    draft[feature.feature_code] ?? feature.is_enabled;
  const isEditable = (feature: SchoolFeatureApiRecord) =>
    feature.is_available && !feature.is_core;

  const changes = features.filter(
    feature => isActive(feature) !== feature.is_enabled
  );
  const changedCount = changes.length;
  const disablingCount = changes.filter(
    feature => !isActive(feature)
  ).length;
  const dirty = changedCount > 0;
  const overriddenCount = features.filter(
    feature => feature.school_override !== null
  ).length;

  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);

  useEffect(() => {
    onBusyChange?.(saving || loading);
  }, [saving, loading, onBusyChange]);

  const enabled = features.filter(feature => feature.is_available && isActive(feature)).length;
  const unavailable = features.filter(
    feature => !feature.is_available
  ).length;
  const disabled = features.length - enabled - unavailable;
  const stats = [
    { label: "Total Features", value: features.length, icon: Layers },
    { label: "Enabled Features", value: enabled, icon: CheckCircle },
    { label: "Disabled Features", value: Math.max(0, disabled), icon: CircleOff },
    { label: "Unavailable", value: unavailable, icon: Clock },
  ];

  // Categories in display order
  const featureCategories = Array.from(
    new Set(features.map(feature => feature.category))
  );
  const filtered = features.filter(feature => {
    const text = [
      feature.feature_name,
      feature.feature_code,
      feature.category,
    ].join(" ").toLowerCase();
    return (
      text.includes(search.trim().toLowerCase()) &&
      (
        category === "All" ||
        category === "" ||
        feature.category === category
      )
    );
  });
  const grouped = featureCategories
    .map(name => ({
      name,
      features: filtered.filter(
        feature => feature.category === name
      ),
    }))
    .filter(group => group.features.length > 0);

  function setFeatureDraft(
    previous: Record<string, boolean>,
    feature: SchoolFeatureApiRecord,
    value: boolean
  ) {
    const next = { ...previous };
    if (value === feature.is_enabled) {
      delete next[feature.feature_code];
    } else {
      next[feature.feature_code] = value;
    }
    return next;
  }
  function toggleFeature(feature: SchoolFeatureApiRecord) {
    if (!isEditable(feature) || saving) return;
    setDraft(previous =>
      setFeatureDraft(previous, feature, !isActive(feature))
    );
    setMessage("");
    setError("");
  }
  function setAllOptional(value: boolean) {
    setDraft(previous =>
      features
        .filter(isEditable)
        .reduce(
          (next, feature) => setFeatureDraft(next, feature, value),
          previous
        )
    );
    setMessage("");
    setError("");
  }
  function discardChanges() {
    setDraft({});
    setReason("");
    setMessage("");
    setError("");
  }

  async function saveChanges() {
    if (!dirty || saving || loading) return;
    if (disablingCount > 0) {
      setError("Feature disabling is not activated yet. Access-control coverage must be verified first.");
      return;
    }
    const trimmedReason = reason.trim();
    if (!window.confirm(
      `Save ${changedCount} feature change(s) for this school?`
    )) {
      return;
    }
    const items: FeatureUpdateItem[] = changes.map(feature => {
      const value = isActive(feature);
      return {
        feature_code: feature.feature_code,
        is_enabled: value,
        ...(value ? {} : { reason: trimmedReason }),
      };
    });
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const result = await bulkUpdateSchoolFeatures(schoolId, items);
      setMessage(`${result.updated_count} feature change(s) saved.`);
      setRefreshKey(value => value + 1);
    } catch (cause) {
      setError(errorText(cause, "Unable to save feature configuration."));
    } finally {
      setSaving(false);
    }
  }

  // Remove all school overrides (back to product defaults)
  async function resetDefaults() {
    if (saving || loading || overriddenCount === 0) return;
    if (features.some(feature => feature.school_override !== null && feature.is_enabled && !defaultFeatureAccess(feature))) {
      setError("Reset would disable an enabled feature. Feature disabling is not activated yet.");
      return;
    }
    if (dirty && !window.confirm("Discard unsaved changes and reset to defaults?")) {
      return;
    }
    if (!window.confirm(
      `Reset ${overriddenCount} customised feature(s) to product defaults?`
    )) {
      return;
    }
    setSaving(true);
    setError("");
    setMessage("");
    let done = 0;
    try {
      for (const feature of features) {
        if (feature.school_override === null) continue;
        await resetSchoolFeature(schoolId, feature.feature_code);
        done += 1;
      }
      setMessage(`${done} feature(s) reset to product defaults.`);
    } catch (cause) {
      setError(
        `${done} feature(s) reset. ${errorText(cause, "Reset failed.")}`
      );
    } finally {
      setSaving(false);
      setRefreshKey(value => value + 1);
    }
  }

  if (loading && features.length === 0) {
    return (
      <div className={`${panel} p-10 text-center text-sm text-gray-500`}>
        <DotsLoader block size="lg" label="Loading school features..." />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {message && (
        <p
          role="status"
          className="rounded-lg border border-green-200
            bg-white p-3 text-sm text-green-700"
        >
          {message}
        </p>
      )}
      {error && (
        <p
          role="alert"
          className="rounded-lg border border-red-200
            bg-white p-3 text-sm text-red-700"
        >
          {error}
        </p>
      )}
      {/* Shared summary cards */}
      <section className="grid grid-cols-1
        gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map(item => {
          const Icon = item.icon;
          return (
            <SummaryCard
              key={item.label}
              label={item.label}
              value={item.value}
              icon={<Icon size={22} />}
              iconClassName="text-blue-600"
              iconBackgroundClassName="bg-blue-50"
            />
          );
        })}
      </section>
      {/* Feature catalog */}
      <section className={panel}>
        <div className="space-y-4 border-b
          border-gray-200 p-5">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">
              Available ERP Modules
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              Configure module availability for this school.
            </p>
          </div>
          <div className="flex flex-col gap-3
            sm:flex-row sm:flex-wrap sm:items-center">
            <div className="w-full sm:max-w-xs">
              <SearchBar
                value={search}
                onChange={setSearch}
                placeholder="Search features..."
              />
            </div>
            <FilterSelect
              value={category}
              options={featureCategories}
              placeholder="All categories"
              onChange={setCategory}
              className="!mt-0 !w-auto max-w-full"
            />
            <button
              type="button"
              className={secondaryButton}
              onClick={() => {
                setSearch("");
                setCategory("All");
              }}
            >
              <RotateCcw size={16} />
              Reset Filters
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={secondaryButton}
              disabled={saving || loading}
              onClick={() => setAllOptional(true)}
            >
              Enable All Optional
            </button>
            <button
              type="button"
              className={secondaryButton}
              disabled={true}
              title="Feature disabling is not activated yet"
              onClick={() => setAllOptional(false)}
            >
              Disable All Optional
            </button>
            <button
              type="button"
              className={secondaryButton}
              disabled={saving || loading || overriddenCount === 0}
              onClick={resetDefaults}
            >
              Reset Defaults
            </button>
          </div>
        </div>
        <div className="space-y-5 p-5">
          {grouped.map(group => (
            <section
              key={group.name}
              className="overflow-hidden rounded-lg
                border border-gray-200"
            >
              <div className="flex items-center
                justify-between gap-3 bg-gray-50
                px-4 py-3">
                <h3 className="text-sm font-semibold text-gray-900">
                  {group.name}
                </h3>
                <span className="text-xs text-gray-500">
                  {group.features.length} modules
                </span>
              </div>
              <div className="divide-y divide-gray-200
                border-t border-gray-200">
                {group.features.map(feature => {
                  const active = isActive(feature);
                  const changed = active !== feature.is_enabled;
                  return (
                    <div
                      key={feature.feature_code}
                      className="flex flex-wrap items-center
                        justify-between gap-3 px-4 py-3"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-gray-900">
                          {feature.feature_name}
                        </p>
                        <p className="mt-1 break-words text-xs text-gray-500">
                          {feature.feature_code}
                          {feature.school_override !== null && " · Customised for this school"}
                        </p>
                        {!active && feature.reason && !changed && (
                          <p className="mt-1 break-words text-xs text-gray-500">
                            Reason: {feature.reason}
                          </p>
                        )}
                        {changed && (
                          <p className="mt-1 text-xs text-amber-700">
                            Unsaved change
                          </p>
                        )}
                      </div>
                      {feature.is_core ? (
                        <div className="flex items-center gap-2">
                          <Lock
                            size={15}
                            className="text-gray-400"
                          />
                          <StatusBadge status="Active" />
                          <span className="text-xs text-gray-500">
                            Required
                          </span>
                        </div>
                      ) : !feature.is_available ? (
                        <div className="flex items-center gap-2">
                          <Clock
                            size={15}
                            className="text-gray-400"
                          />
                          <span className="rounded border
                            border-gray-300 bg-white
                            px-2.5 py-1 text-xs text-gray-500">
                            Coming Soon
                          </span>
                        </div>
                      ) : (
                        <div className="flex items-center gap-3">
                          <StatusBadge
                            status={active ? "Active" : "Disabled"}
                          />
                          <button
                            type="button"
                            role="switch"
                            aria-label={feature.feature_name}
                            aria-checked={active}
                            disabled={saving || loading || (active && feature.is_enabled)}
                            onClick={() =>
                              toggleFeature(feature)
                            }
                            className={`relative h-6 w-11
                              shrink-0 rounded-full
                              transition-colors duration-200
                              focus-visible:outline-2
                              focus-visible:outline-offset-2
                              focus-visible:outline-blue-600
                              disabled:opacity-50
                              ${active
                                ? "bg-[#27348b]"
                                : "bg-gray-300"}`}
                          >
                            <span
                              className={`absolute left-[3px]
                                top-[3px] h-[18px] w-[18px]
                                rounded-full bg-white shadow-sm
                                transition-transform duration-200
                                ${active
                                  ? "translate-x-5"
                                  : "translate-x-0"}`}
                            />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
          {grouped.length === 0 && (
            <div className="py-10 text-center text-sm text-gray-500">
              No matching features found.
            </div>
          )}
        </div>
      </section>
      {/* Save configuration */}
      <section className={`${panel} space-y-3 p-4`}>
        {disablingCount > 0 && (
          <label className="block text-sm font-medium text-gray-700">
            Reason for disabling {disablingCount} feature(s)
            <span className="text-red-600"> *</span>
            <textarea
              value={reason}
              maxLength={500}
              rows={2}
              disabled={saving || loading}
              onChange={event => {
                setReason(event.target.value);
                setError("");
              }}
              placeholder="e.g. Not included in the school's subscription plan"
              className="mt-1 block w-full rounded-lg border border-gray-300 p-2 text-sm outline-none focus:border-blue-500"
            />
          </label>
        )}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-gray-500">
            {dirty
              ? `${changedCount} unsaved change(s)`
              : "No unsaved changes"}
          </p>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              disabled={!dirty || saving || loading}
              onClick={discardChanges}
              className={secondaryButton}
            >
              Discard Changes
            </button>
            <button
              type="button"
              disabled={!dirty || saving || loading}
              onClick={saveChanges}
              className={primaryButton}
            >
              <Save size={16} />
              {saving ? <DotsLoader size="sm" tone="inherit" label="Saving..." /> : "Save Changes"}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
