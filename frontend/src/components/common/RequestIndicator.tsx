import { useSyncExternalStore } from "react";
import { hasSlowRequest, subscribeToActivity } from "../../utils/requestActivity";
import DotsLoader from "./DotsLoader";

export default function RequestIndicator() {
  const visible = useSyncExternalStore(subscribeToActivity, hasSlowRequest);
  if (!visible) return null;
  return (
    <div className="request-indicator pointer-events-none fixed inset-x-0 top-4 z-[9999] flex justify-center print:hidden">
      <DotsLoader size="sm" className="rounded-full border border-slate-200 bg-white px-4 py-3 shadow-md" />
    </div>
  );
}
