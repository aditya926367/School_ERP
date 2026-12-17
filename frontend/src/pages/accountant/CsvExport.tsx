import { useState } from "react";
import { btn } from "./feesShared";
import { errorMessage } from "./useAccountantData";

export default function CsvExport({ disabled, exportRows }: {
  disabled?: boolean;
  exportRows: () => void | Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  return <div className="space-y-2">
    <button type="button" className={btn + " finance-action utility"} disabled={disabled || busy} onClick={async () => {
      setBusy(true);
      setError("");
      try { await exportRows(); }
      catch (error) { setError(errorMessage(error)); }
      finally { setBusy(false); }
    }}>{busy ? "Exporting…" : "Export CSV"}</button>
    {error && <p role="alert" className="text-red-700">{error}</p>}
  </div>;
}
