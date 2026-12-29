import { memo, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  Calendar,
  Clock,
  ExternalLink,
  Globe2,
  Link2,
  LockKeyhole,
  Pencil,
} from "lucide-react";
import { KindIcon } from "../components/Brand";
import { MarkdownView } from "../components/MarkdownView";
import { navigate } from "../components/Navigation";
import { notify } from "../components/Toast";
import { api } from "../lib/api";
import { countTitle, dateLabel, num, time } from "../lib/format";
import { isValidEntryId, kindIndex, type Entry } from "../lib/journal";
import { countWords, estimateReadMinutes } from "../lib/markdown";

type ReaderProps = {
  entryId: string;
  hasUnsavedDraft: boolean;
  onConfirmReplace: (entry: Entry) => void;
  onEdit: (entry: Entry) => void;
  onCopyFallback: (url: string) => void;
};

export const ReaderPage = memo(function ReaderPage({
  entryId,
  hasUnsavedDraft,
  onConfirmReplace,
  onEdit,
  onCopyFallback,
}: ReaderProps) {
  const validId = isValidEntryId(entryId);
  const query = useQuery({
    queryKey: ["entry", entryId],
    queryFn: ({ signal }) =>
      api<Entry>("entry/" + entryId, undefined, "", signal),
    enabled: validId,
  });

  useEffect(() => {
    if (query.error) notify(query.error.message);
  }, [query.error]);

  const entry = query.data;
  const idx = entry ? kindIndex(entry.kind) : 0;
  const words = entry ? countWords(entry.body) : 0;
  const chars = entry ? entry.body.length : 0;
  const readMins = entry ? estimateReadMinutes(entry.body) : 0;

  return (
    <div className="reader-shell">
      <div className="reader-topbar">
        <button
          type="button"
          className="btn-subtle"
          onClick={() => navigate("entries")}
        >
          <ArrowLeft />
          <span>Back to entries</span>
        </button>

        {entry && !query.error && (
          <div className="reader-actions">
            {!!entry.shared && (
              <>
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
                  <span>Copy link</span>
                </button>
                <a
                  className="btn-subtle"
                  href={"/p/" + entry.id}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <ExternalLink />
                  <span>Public page</span>
                </a>
              </>
            )}
            <button
              type="button"
              className="btn-primary"
              onClick={() => {
                if (hasUnsavedDraft) {
                  onConfirmReplace(entry);
                } else {
                  onEdit(entry);
                }
              }}
            >
              <Pencil />
              <span>Edit</span>
            </button>
          </div>
        )}
      </div>

      {!validId ? (
        <section className="surface-card empty-card">
          <h2>Invalid entry link</h2>
          <p className="muted-copy">
            The requested entry identifier is not valid.
          </p>
          <button
            type="button"
            className="btn-subtle"
            onClick={() => navigate("entries")}
          >
            <ArrowLeft />
            <span>Return to entries</span>
          </button>
        </section>
      ) : query.isPending ? (
        <section className="surface-card loading-card" aria-busy="true">
          <div className="skeleton-line skeleton-md" />
          <div className="skeleton-line skeleton-lg" />
          <div className="skeleton-line skeleton-lg" />
          <div className="skeleton-line skeleton-sm" />
        </section>
      ) : query.error || !entry ? (
        <section className="surface-card empty-card">
          <h2>Entry unavailable</h2>
          <p className="muted-copy">
            This entry could not be found or may have been deleted.
          </p>
          <div className="reader-error-actions">
            <button
              type="button"
              className="btn-subtle"
              onClick={() => navigate("entries")}
            >
              <ArrowLeft />
              <span>Back to entries</span>
            </button>
            {query.error && (
              <button
                type="button"
                className="btn-primary"
                onClick={() => void query.refetch()}
              >
                Retry
              </button>
            )}
          </div>
        </section>
      ) : (
        <article className={"surface-card reader-article tone-" + idx}>
          <div className="reader-meta-row">
            <span className="kind-pill">
              <KindIcon index={idx} />
              <span>{entry.kind}</span>
            </span>
            <div className="reader-meta-right">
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
            </div>
          </div>

          <h1 className="reader-title">{entry.title}</h1>
          <div className="reader-stamp-row">
            <div className="reader-date-group">
              <span className="meta-datum">
                <Calendar />
                <span>{dateLabel(entry.day)}</span>
              </span>
              <span className="meta-dot" aria-hidden="true">
                ·
              </span>
              <span className="meta-datum">
                <Clock />
                <span>{time(entry.clock)} IST</span>
              </span>
            </div>
            <span className="reader-stats">
              {readMins > 0 && (
                <>
                  <span>{num(readMins)} min read</span>
                  {" · "}
                </>
              )}
              <span title={countTitle(words)}>
                {num(words)} {words === 1 ? "word" : "words"}
              </span>
              {" · "}
              <span title={countTitle(chars)}>
                {num(chars)} {chars === 1 ? "char" : "chars"}
              </span>
            </span>
          </div>

          <hr className="editorial-rule" />

          <div className="reader-content-measure">
            {entry.body.trim() ? (
              <MarkdownView body={entry.body} comfortable />
            ) : (
              <p className="muted-copy">No content recorded for this entry.</p>
            )}
          </div>
        </article>
      )}
    </div>
  );
});
