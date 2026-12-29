import { memo, useMemo, type ReactNode } from "react";
import {
  ArrowRight,
  BookOpenText,
  CalendarDays,
  Globe2,
  Layers,
  Link2,
  LockKeyhole,
  Pencil,
  Plus,
  X,
} from "lucide-react";
import { KindIcon } from "../components/Brand";
import { MarkdownView } from "../components/MarkdownView";
import { navigate } from "../components/Navigation";
import { Pagination } from "../components/Pagination";
import { notify } from "../components/Toast";
import { countTitle, dateLabel, num, safeCount, time } from "../lib/format";
import {
  icons,
  isValidKind,
  kindIndex,
  kinds,
  labels,
  type EntriesResponse,
  type Entry,
} from "../lib/journal";
import { createMarkdownExcerpt, isLongMarkdown } from "../lib/markdown";

const EntryCard = memo(function EntryCard({
  entry,
  hasUnsavedDraft,
  onConfirmReplace,
  onEdit,
  onRead,
  onCopyFallback,
}: {
  entry: Entry;
  hasUnsavedDraft: boolean;
  onConfirmReplace: (entry: Entry) => void;
  onEdit: (entry: Entry) => void;
  onRead: (entry: Entry) => void;
  onCopyFallback: (url: string) => void;
}) {
  const idx = kindIndex(entry.kind);
  const Icon = icons[idx];
  const isLong = useMemo(() => isLongMarkdown(entry.body), [entry.body]);
  const previewBody = useMemo(
    () => (isLong ? createMarkdownExcerpt(entry.body) : entry.body),
    [entry.body, isLong],
  );
  const showFooter = isLong || Boolean(entry.shared);

  return (
    <article className={"surface-card entry-card tone-" + idx}>
      <div className="entry-card-head">
        <span className="kind-pill">
          <Icon />
          <span>{entry.kind}</span>
        </span>
        <div className="entry-head-right">
          <span
            className={
              "visibility-pill " +
              (entry.shared ? "is-public" : "is-private")
            }
          >
            {entry.shared ? (
              <>
                <Globe2 />
                <span>Public</span>
              </>
            ) : (
              <>
                <LockKeyhole />
                <span>Private</span>
              </>
            )}
          </span>
          <button
            type="button"
            className="btn-icon"
            aria-label="Edit entry"
            title="Edit entry"
            onClick={() => {
              if (hasUnsavedDraft) {
                onConfirmReplace(entry);
              } else {
                onEdit(entry);
              }
            }}
          >
            <Pencil />
          </button>
        </div>
      </div>

      <h3 className="entry-title">
        <button
          type="button"
          className="entry-title-link"
          onClick={() => onRead(entry)}
        >
          {entry.title}
        </button>
      </h3>
      <p className="entry-stamp">
        {dateLabel(entry.day)} · {time(entry.clock)} IST
      </p>

      {previewBody && (
        <div className={isLong ? "entry-excerpt" : undefined}>
          <MarkdownView body={previewBody} />
        </div>
      )}

      {showFooter && (
        <div className="entry-footer">
          {isLong && (
            <button
              type="button"
              className="btn-readmore"
              onClick={() => onRead(entry)}
            >
              <BookOpenText />
              <span>Read more</span>
              <ArrowRight className="readmore-arrow" />
            </button>
          )}
          {!!entry.shared && (
            <button
              type="button"
              className="btn-subtle"
              onClick={async () => {
                const url = location.origin + "/p/" + entry.id;
                try {
                  await navigator.clipboard.writeText(url);
                  notify("Public link copied.", "success");
                } catch {
                  onCopyFallback(url);
                }
              }}
            >
              <Link2 />
              <span>Copy public link</span>
            </button>
          )}
        </div>
      )}
    </article>
  );
});

type EntriesProps = {
  year: number;
  yearControls: ReactNode;
  day: string;
  onFilter: (year?: number, kind?: string, day?: string) => void;
  kind: string;
  list: { isPending: boolean; data?: EntriesResponse };
  hasUnsavedDraft: boolean;
  onConfirmReplace: (entry: Entry) => void;
  onEdit: (entry: Entry) => void;
  onRead: (entry: Entry) => void;
  onCopyFallback: (url: string) => void;
  pages: number;
  page: number;
  onPageChange: (page: number) => void;
};

export const EntriesPage = memo(function EntriesPage({
  year,
  yearControls,
  day,
  onFilter,
  kind,
  list,
  hasUnsavedDraft,
  onConfirmReplace,
  onEdit,
  onRead,
  onCopyFallback,
  pages,
  page,
  onPageChange,
}: EntriesProps) {
  const activeKind = isValidKind(kind) ? kind : "";
  const activeDay = day && day.startsWith(year + "-") ? day : "";
  const hasFilters = Boolean(activeKind || activeDay);
  const totalCount = safeCount(list.data?.total);
  const isEmpty = !list.isPending && totalCount === 0;
  const showHeaderClear = hasFilters && !isEmpty;

  return (
    <div className="page-stack">
      <section className="page-header">
        <div>
          <span className="eyebrow">Your journal</span>
          <h1>Entries</h1>
        </div>
        {yearControls}
      </section>

      <div className="filter-strip" role="group" aria-label="Filter by category">
        {["", ...kinds].map((k, idx) => (
          <button
            key={k || "all"}
            type="button"
            className={
              "filter-chip " +
              (idx ? "tone-" + (idx - 1) : "filter-chip-all")
            }
            aria-pressed={activeKind === k}
            onClick={() => onFilter(year, k, activeDay)}
          >
            {idx ? <KindIcon index={idx - 1} /> : <Layers />}
            <span>{idx ? labels[idx - 1] : "All"}</span>
          </button>
        ))}
      </div>

      <section id="timeline" className="timeline-bar">
        <div className="timeline-heading">
          <h2>
            {activeKind ? labels[kindIndex(activeKind)] : "Timeline"}
          </h2>
          {!list.isPending && (
            <span className="count-pill" title={countTitle(totalCount)}>
              {num(totalCount)}
            </span>
          )}
          {activeDay && (
            <button
              type="button"
              className="active-day-chip"
              aria-label={"Remove date filter " + dateLabel(activeDay)}
              onClick={() => onFilter(year, activeKind, "")}
            >
              <span>{dateLabel(activeDay)}</span>
              <X />
            </button>
          )}
        </div>
        {showHeaderClear && (
          <button
            type="button"
            className="btn-clear"
            onClick={() => onFilter(year, "", "")}
          >
            <X />
            <span>Clear filters</span>
          </button>
        )}
      </section>

      {list.isPending ? (
        <div className="timeline-list" aria-busy="true">
          <div className="surface-card loading-card">
            <div className="skeleton-line skeleton-md" />
            <div className="skeleton-line skeleton-lg" />
            <div className="skeleton-line skeleton-sm" />
          </div>
        </div>
      ) : isEmpty ? (
        <div className="surface-card empty-card">
          <span className="empty-icon">
            <CalendarDays />
          </span>
          <h2>No entries here yet</h2>
          <p className="muted-copy">
            {hasFilters
              ? "No entries match your active filters in " + year + "."
              : "Capture a note, milestone, achievement, or personal release."}
          </p>
          {hasFilters ? (
            <button
              type="button"
              className="btn-subtle"
              onClick={() => onFilter(year, "", "")}
            >
              <X />
              <span>Clear filters</span>
            </button>
          ) : (
            <button
              type="button"
              className="btn-primary"
              onClick={() => navigate("new")}
            >
              <Plus />
              <span>New entry</span>
            </button>
          )}
        </div>
      ) : (
        <div className="timeline-list">
          {list.data?.rows.map((entry) => (
            <EntryCard
              key={entry.id}
              entry={entry}
              hasUnsavedDraft={hasUnsavedDraft}
              onConfirmReplace={onConfirmReplace}
              onEdit={onEdit}
              onRead={onRead}
              onCopyFallback={onCopyFallback}
            />
          ))}
        </div>
      )}

      {pages > 1 && (
        <Pagination
          page={page}
          pages={pages}
          onNavigate={(target) => {
            onPageChange(target);
            document.getElementById("timeline")?.scrollIntoView();
          }}
        />
      )}
    </div>
  );
});
