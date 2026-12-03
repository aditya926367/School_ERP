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
  productFeatures,
  featureCategories,
} from "../../data/features.data";
import {
  getFeatureOverrides,
  saveFeatureOverrides,
  isPreviewFeatureEnabled,
} from "../../utils/featurePreviewStore";
import type {
  FeatureOverrides,
  ProductFeature,
} from "../../types/feature.types";
interface Props {
  schoolId: string;
  onDirtyChange?: (dirty: boolean) => void;
}
const panel =
  "rounded-xl border border-gray-200 bg-white shadow-sm";
const primaryButton =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-[#27348b] px-4 py-2 text-sm font-medium text-white hover:bg-[#202b75] disabled:cursor-not-allowed disabled:opacity-50";
const secondaryButton =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50";
export default function FeatureConfiguration({
  schoolId,
  onDirtyChange,
}: Props) {
  const [saved, setSaved] = useState(
    () => getFeatureOverrides(schoolId)
  );
  const [draft, setDraft] =
    useState<FeatureOverrides>(() => ({ ...saved }));
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const enabled = productFeatures.filter(
    feature => isPreviewFeatureEnabled(feature, draft)
  ).length;
  const unavailable = productFeatures.filter(
    feature => !feature.isAvailable
  ).length;
  const disabled =
    productFeatures.length - enabled - unavailable;
  const changedCount = productFeatures.filter(feature =>
    isPreviewFeatureEnabled(feature, saved) !==
    isPreviewFeatureEnabled(feature, draft)
  ).length;
  const dirty = changedCount > 0;
  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);
  const stats = [
    {
      label: "Total Features",
      value: productFeatures.length,
      icon: Layers,
    },
    {
      label: "Enabled Features",
      value: enabled,
      icon: CheckCircle,
    },
    {
      label: "Disabled Features",
      value: disabled,
      icon: CircleOff,
    },
    {
      label: "Unavailable",
      value: unavailable,
      icon: Clock,
    },
  ];
  const filtered = productFeatures.filter(feature => {
    const text = [
      feature.name,
      feature.code,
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
  function toggleFeature(feature: ProductFeature) {
    if (feature.isCore || !feature.isAvailable) return;
    setDraft(previous => ({
      ...previous,
      [feature.code]:
        !isPreviewFeatureEnabled(feature, previous),
    }));
    setMessage("");
    setError("");
  }
  function setAllOptional(value: boolean) {
    setDraft(previous => ({
      ...previous,
      ...Object.fromEntries(
        productFeatures
          .filter(feature =>
            feature.isAvailable &&
            !feature.isCore
          )
          .map(feature => [
            feature.code,
            value,
          ])
      ),
    }));
    setMessage("");
    setError("");
  }
  function resetDefaults() {
    setDraft({});
    setMessage("");
    setError("");
  }
  function discardChanges() {
    setDraft({ ...saved });
    setMessage("");
    setError("");
  }
  function saveChanges() {
    if (!dirty) return;
    if (!window.confirm(
      `Save ${changedCount} demonstration feature change(s)?`
    )) {
      return;
    }
    try {
      saveFeatureOverrides(schoolId, draft);
      const next =
        getFeatureOverrides(schoolId);
      setSaved(next);
      setDraft({ ...next });
      setError("");
      setMessage(
        "Feature configuration saved in preview."
      );
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Unable to save feature configuration."
      );
    }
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
              onClick={() => setAllOptional(true)}
            >
              Enable All Optional
            </button>
            <button
              type="button"
              className={secondaryButton}
              onClick={() => setAllOptional(false)}
            >
              Disable All Optional
            </button>
            <button
              type="button"
              className={secondaryButton}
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
                  const active =
                    isPreviewFeatureEnabled(
                      feature,
                      draft
                    );
                  const changed =
                    active !== isPreviewFeatureEnabled(
                      feature,
                      saved
                    );
                  return (
                    <div
                      key={feature.code}
                      className="flex flex-wrap items-center
                        justify-between gap-3 px-4 py-3"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-gray-900">
                          {feature.name}
                        </p>
                        <p className="mt-1 break-words text-xs text-gray-500">
                          {feature.code}
                        </p>
                        {changed && (
                          <p className="mt-1 text-xs text-amber-700">
                            Unsaved change
                          </p>
                        )}
                      </div>
                      {feature.isCore ? (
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
                      ) : !feature.isAvailable ? (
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
                            aria-label={feature.name}
                            aria-checked={active}
                            onClick={() =>
                              toggleFeature(feature)
                            }
                            className={`relative h-6 w-11
                              shrink-0 rounded-full
                              transition-colors duration-200
                              focus-visible:outline-2
                              focus-visible:outline-offset-2
                              focus-visible:outline-blue-600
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
      <section className={`${panel}
        flex flex-wrap items-center
        justify-between gap-3 p-4`}>
        <p className="text-sm text-gray-500">
          {dirty
            ? `${changedCount} unsaved change(s)`
            : "No unsaved changes"}
        </p>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            disabled={!dirty}
            onClick={discardChanges}
            className={secondaryButton}
          >
            Discard Changes
          </button>
          <button
            type="button"
            disabled={!dirty}
            onClick={saveChanges}
            className={primaryButton}
          >
            <Save size={16} />
            Save Changes
          </button>
        </div>
      </section>
    </div>
  );
}