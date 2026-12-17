// Small dialog to add an author, or add / edit a book category.
// Used by Book Master (quick add without closing the Add Book form) and
// Category Master. Data: POST /api/library/authors, POST /api/library/categories,
// PATCH /api/library/categories/:id. Names are unique per school, ignoring
// letter case; the backend refuses duplicates (409) and that message is shown.
import { useState } from "react";
import type { FormEvent } from "react";
import { X } from "lucide-react";
import {
  createAuthor,
  createCategory,
  updateCategory,
  type LibraryAuthor,
  type LibraryCategory,
} from "../../../../api/library/libraryApi";
import { errorText, inputStyle, primaryBtn, secondaryBtn } from "./libraryShared";
import DotsLoader from "../../../components/common/DotsLoader";

type Props =
  | { kind: "author"; onClose: () => void; onSaved: (author: LibraryAuthor) => void }
  | {
      kind: "category";
      category?: LibraryCategory;
      onClose: () => void;
      onSaved: (category: LibraryCategory) => void;
    };

// Same limits as backend/src/validations/library-catalog.validation.ts.
const LIMITS = {
  author: { name: 180, extra: 100 },
  category: { name: 100, extra: 2000 },
};

export default function CatalogDialog(props: Props) {
  const editing = props.kind === "category" ? props.category : undefined;
  const [name, setName] = useState(editing?.name ?? "");
  const [extra, setExtra] = useState(editing?.description ?? "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const limits = LIMITS[props.kind];
  const label = props.kind === "author" ? "Author" : "Category";
  const title = editing ? "Edit Category" : `Add ${label}`;

  function close() {
    if (!saving) props.onClose();
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    // Keep the submit inside this dialog (it may sit above the Add Book form).
    event.preventDefault();
    event.stopPropagation();

    const cleanName = name.trim();
    const cleanExtra = extra.trim();
    if (cleanName.length < 2) {
      setError(`${label} name must be at least 2 characters.`);
      return;
    }
    if (cleanName.length > limits.name) {
      setError(`${label} name can be at most ${limits.name} characters.`);
      return;
    }
    if (cleanExtra.length > limits.extra) {
      setError(
        `${props.kind === "author" ? "Country" : "Description"} can be at most ${limits.extra} characters.`
      );
      return;
    }

    setSaving(true);
    setError("");
    try {
      if (props.kind === "author") {
        props.onSaved(await createAuthor({ name: cleanName, country: cleanExtra || null }));
      } else if (props.category) {
        const changes: { name?: string; description?: string | null } = {};
        if (cleanName !== props.category.name) changes.name = cleanName;
        if (cleanExtra !== (props.category.description ?? "")) changes.description = cleanExtra || null;
        props.onSaved(
          Object.keys(changes).length ? await updateCategory(props.category.id, changes) : props.category
        );
      } else {
        props.onSaved(await createCategory({ name: cleanName, description: cleanExtra || null }));
      }
    } catch (err) {
      setError(errorText(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center bg-black/40 p-4"
      onClick={close}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="w-full max-w-[420px] rounded-xl bg-white shadow-xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-gray-200 px-5 py-4">
          <h2 className="text-lg font-bold text-gray-900">{title}</h2>
          <button
            type="button"
            onClick={close}
            aria-label="Close"
            className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"
          >
            <X size={20} />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4 px-5 py-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">{label} Name</label>
            <input
              autoFocus
              value={name}
              maxLength={limits.name}
              onChange={(e) => {
                setName(e.target.value);
                setError("");
              }}
              className={inputStyle}
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              {props.kind === "author" ? "Country (optional)" : "Description (optional)"}
            </label>
            {props.kind === "author" ? (
              <input
                value={extra}
                maxLength={limits.extra}
                onChange={(e) => setExtra(e.target.value)}
                className={inputStyle}
              />
            ) : (
              <textarea
                value={extra}
                maxLength={limits.extra}
                rows={3}
                onChange={(e) => setExtra(e.target.value)}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-[#27348b]"
              />
            )}
          </div>
          {error && (
            <p role="alert" className="text-sm text-red-600">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={close} className={secondaryBtn}>
              Cancel
            </button>
            <button type="submit" disabled={saving} className={primaryBtn}>
              {saving ? <DotsLoader size="sm" tone="inherit" label="Saving..." /> : editing ? "Save Changes" : `Add ${label}`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
