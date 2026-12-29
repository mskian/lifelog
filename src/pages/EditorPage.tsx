import { memo, useRef } from "react";
import {
  Bold,
  Code,
  Eye,
  Heading2,
  Highlighter,
  Italic,
  List,
  ListChecks,
  ListOrdered,
  Pencil,
  Quote,
  Strikethrough,
  Trash2,
} from "lucide-react";
import { KindIcon } from "../components/Brand";
import { MarkdownView } from "../components/MarkdownView";
import { navigate } from "../components/Navigation";
import { TimePicker } from "../components/TimePicker";
import { notify } from "../components/Toast";
import { exactNum, num } from "../lib/format";
import {
  kinds,
  MAX_BODY_LENGTH,
  MAX_TITLE_LENGTH,
  type Entry,
} from "../lib/journal";
import { normalizeMarkdownInput } from "../lib/markdown";

type FormatTool = {
  id: string;
  label: string;
  prefix: string;
  suffix: string;
  placeholder: string;
  block?: boolean;
  icon: typeof Bold;
};

const formatTools: FormatTool[] = [
  { id: "heading", label: "Heading", prefix: "## ", suffix: "", placeholder: "Heading", block: true, icon: Heading2 },
  { id: "bold", label: "Bold", prefix: "**", suffix: "**", placeholder: "bold", icon: Bold },
  { id: "italic", label: "Italic", prefix: "*", suffix: "*", placeholder: "italic", icon: Italic },
  { id: "strike", label: "Strikethrough", prefix: "~~", suffix: "~~", placeholder: "strike", icon: Strikethrough },
  { id: "mark", label: "Highlight", prefix: "==", suffix: "==", placeholder: "highlight", icon: Highlighter },
  { id: "bullet", label: "Bullet list", prefix: "- ", suffix: "", placeholder: "item", block: true, icon: List },
  { id: "number", label: "Numbered list", prefix: "1. ", suffix: "", placeholder: "item", block: true, icon: ListOrdered },
  { id: "check", label: "Checklist", prefix: "- [ ] ", suffix: "", placeholder: "task", block: true, icon: ListChecks },
  { id: "quote", label: "Quote", prefix: "> ", suffix: "", placeholder: "quote", block: true, icon: Quote },
  { id: "code", label: "Code", prefix: "`", suffix: "`", placeholder: "code", icon: Code },
];

type EditorProps = {
  draft: Entry;
  busy: boolean;
  onCancel: () => void;
  onSave: () => Promise<void>;
  onChange: (next: Entry) => void;
  preview: boolean;
  onTogglePreview: (next: boolean) => void;
  onRequestDelete: () => void;
};

export const EditorPage = memo(function EditorPage({
  draft,
  busy,
  onCancel,
  onSave,
  onChange,
  preview,
  onTogglePreview,
  onRequestDelete,
}: EditorProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const titleLen = draft.title.length;
  const bodyLen = draft.body.length;
  const overLimit = bodyLen > MAX_BODY_LENGTH;
  const nearLimit = bodyLen >= Math.floor(MAX_BODY_LENGTH * 0.85) && !overLimit;
  const ratio = Math.min(100, (bodyLen / MAX_BODY_LENGTH) * 100);

  function applyFormat(tool: FormatTool) {
    const area = textareaRef.current;
    const text = draft.body;
    const start = area ? area.selectionStart : text.length;
    const end = area ? area.selectionEnd : text.length;
    const selected = text.slice(start, end) || tool.placeholder;
    const needsLeadingBreak =
      tool.block && start > 0 && text[start - 1] !== "\n" ? "\n" : "";
    const insertion = needsLeadingBreak + tool.prefix + selected + tool.suffix;
    const nextBody = text.slice(0, start) + insertion + text.slice(end);

    if (nextBody.length > MAX_BODY_LENGTH) {
      notify("Maximum 5,000 characters reached.", "warning");
      return;
    }

    onChange({ ...draft, body: nextBody });
    requestAnimationFrame(() => {
      if (!textareaRef.current) return;
      const selStart = start + needsLeadingBreak.length + tool.prefix.length;
      textareaRef.current.focus();
      textareaRef.current.setSelectionRange(selStart, selStart + selected.length);
    });
  }

  return (
    <div className="editor-shell">
      <section className="page-header">
        <div>
          <span className="eyebrow">Writing studio</span>
          <h1>{draft.id ? "Edit entry" : "New entry"}</h1>
        </div>
        <button
          type="button"
          className="btn-subtle"
          disabled={busy}
          onClick={() => {
            onCancel();
            navigate("entries");
          }}
        >
          Cancel
        </button>
      </section>

      <form
        noValidate
        className="surface-card editor-form"
        onSubmit={(event) => {
          event.preventDefault();
          void onSave();
        }}
      >
        <label className="field-group">
          <span className="field-label-row">
            <span>Title</span>
            <span className="char-meter">
              {num(titleLen)} / {num(MAX_TITLE_LENGTH)}
            </span>
          </span>
          <input
            required
            maxLength={MAX_TITLE_LENGTH}
            value={draft.title}
            placeholder="Give this moment a clear title…"
            onChange={(event) =>
              onChange({ ...draft, title: event.target.value })
            }
          />
        </label>

        <fieldset className="field-group">
          <legend>Entry type</legend>
          <div className="kind-selector">
            {kinds.map((item, idx) => (
              <button
                key={item}
                type="button"
                className={"kind-option tone-" + idx}
                aria-pressed={draft.kind === item}
                onClick={() => onChange({ ...draft, kind: item })}
              >
                <KindIcon index={idx} />
                <span>{item}</span>
              </button>
            ))}
          </div>
        </fieldset>

        <div className="editor-meta-grid">
          <label className="field-group">
            <span>Date</span>
            <input
              type="date"
              required
              min="1900-01-01"
              max="9999-12-31"
              value={draft.day}
              onChange={(event) =>
                onChange({ ...draft, day: event.target.value })
              }
            />
          </label>
          <TimePicker
            value={draft.clock}
            onChange={(clock) => onChange({ ...draft, clock })}
          />
          <label className="field-group">
            <span>Visibility</span>
            <select
              value={draft.shared}
              onChange={(event) =>
                onChange({ ...draft, shared: Number(event.target.value) })
              }
            >
              <option value="0">Private • Only me</option>
              <option value="1">Public • Anyone with link</option>
            </select>
          </label>
        </div>

        <div className="editor-body-wrap">
          <div className="editor-body-toolbar">
            <div className="mode-tabs" role="group" aria-label="Editor mode">
              <button
                type="button"
                aria-pressed={!preview}
                onClick={() => onTogglePreview(false)}
              >
                <Pencil />
                <span>Write</span>
              </button>
              <button
                type="button"
                aria-pressed={preview}
                onClick={() => onTogglePreview(true)}
              >
                <Eye />
                <span>Preview</span>
              </button>
            </div>
            <span
              className={
                "char-meter" +
                (overLimit ? " is-over" : nearLimit ? " is-near" : "")
              }
              title={exactNum(bodyLen) + " / " + exactNum(MAX_BODY_LENGTH)}
            >
              Markdown · {num(bodyLen)} / {num(MAX_BODY_LENGTH)}
            </span>
          </div>

          {!preview && (
            <div
              className="format-toolbar"
              role="toolbar"
              aria-label="Markdown formatting"
            >
              {formatTools.map((tool) => {
                const Icon = tool.icon;
                return (
                  <button
                    key={tool.id}
                    type="button"
                    className="format-btn"
                    title={tool.label}
                    aria-label={tool.label}
                    onClick={() => applyFormat(tool)}
                  >
                    <Icon />
                  </button>
                );
              })}
            </div>
          )}

          {preview ? (
            <div className="editor-preview">
              <MarkdownView
                body={draft.body || "Nothing to preview."}
                comfortable
              />
            </div>
          ) : (
            <textarea
              ref={textareaRef}
              aria-label="Markdown content"
              rows={9}
              maxLength={MAX_BODY_LENGTH}
              placeholder="Write up to 5K characters… Supports # headings, **bold**, *italic*, ~~strike~~, ==highlight==, - [ ] checklist, > quote, and `code`."
              value={draft.body}
              onChange={(event) => {
                const cleaned = normalizeMarkdownInput(event.target.value);
                if (
                  cleaned.length > MAX_BODY_LENGTH &&
                  cleaned.length > draft.body.length
                ) {
                  notify("Maximum 5,000 characters allowed.", "warning");
                  onChange({
                    ...draft,
                    body: cleaned.slice(0, MAX_BODY_LENGTH),
                  });
                  return;
                }
                onChange({ ...draft, body: cleaned });
              }}
            />
          )}

          <div className="limit-track" aria-hidden="true">
            <span
              className={
                "limit-fill" +
                (overLimit ? " is-over" : nearLimit ? " is-near" : "")
              }
              style={{ width: ratio + "%" }}
            />
          </div>

          {overLimit && (
            <p className="limit-alert" role="alert">
              Exceeds the {num(MAX_BODY_LENGTH)} character limit by{" "}
              {num(bodyLen - MAX_BODY_LENGTH)}. Shorten the entry to save.
            </p>
          )}
        </div>

        <div className="editor-actions">
          {draft.id ? (
            <button
              type="button"
              className="btn-danger"
              disabled={busy}
              onClick={onRequestDelete}
            >
              <Trash2 />
              <span>Delete</span>
            </button>
          ) : (
            <span />
          )}
          <button
            type="submit"
            disabled={busy || overLimit}
            className="btn-primary"
          >
            {busy ? "Saving…" : "Save entry"}
          </button>
        </div>
      </form>
    </div>
  );
});
