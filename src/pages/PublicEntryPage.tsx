import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Calendar,
  Clock,
  Globe2,
  House,
  Link2,
  RefreshCw,
} from "lucide-react";
import { BrandMark, KindIcon } from "../components/Brand";
import { MarkdownView } from "../components/MarkdownView";
import { ModalDialog } from "../components/ModalDialog";
import { ThemeSwitcher } from "../components/ThemeSwitcher";
import { notify } from "../components/Toast";
import { api } from "../lib/api";
import { countTitle, dateLabel, num, time } from "../lib/format";
import {
  APP_VERSION,
  isValidEntryId,
  kindIndex,
  type Entry,
} from "../lib/journal";
import { countWords, estimateReadMinutes } from "../lib/markdown";

export function PublicEntryPage() {
  const rawId = location.pathname.slice(3).trim();
  const validId = isValidEntryId(rawId);
  const [copyFallback, setCopyFallback] = useState("");

  const entry = useQuery({
    queryKey: ["public", rawId],
    queryFn: ({ signal }) =>
      api<Entry>("public/" + rawId, undefined, "", signal),
    staleTime: 0,
    gcTime: 0,
    enabled: validId,
  });

  useEffect(() => {
    if (entry.error) notify(entry.error.message);
  }, [entry.error]);

  const data = entry.data;
  const idx = data ? kindIndex(data.kind) : 0;
  const words = data ? countWords(data.body) : 0;
  const chars = data ? data.body.length : 0;
  const readMins = data ? estimateReadMinutes(data.body) : 0;

  async function copyShareLink() {
    const url = location.href;
    try {
      await navigator.clipboard.writeText(url);
      notify("Link copied to clipboard.", "success");
    } catch {
      setCopyFallback(url);
    }
  }

  return (
    <div className="public-shell">
      <div className="public-header-wrap">
        <header className="public-header">
          <a className="public-brand-link" href="/" aria-label="LifeLog home">
            <BrandMark />
          </a>
          <div className="public-header-actions">
            {data && !entry.error && (
              <button
                type="button"
                className="btn-subtle public-copy-btn"
                onClick={() => void copyShareLink()}
              >
                <Link2 />
                <span className="public-copy-label">Copy link</span>
              </button>
            )}
            <ThemeSwitcher variant="menu" />
          </div>
        </header>
      </div>

      <main className="public-main">
        {!validId ? (
          <section className="surface-card empty-card public-state-card">
            <h2>Invalid shared link</h2>
            <p className="muted-copy">
              This link does not look right. Check the full web address and try
              again.
            </p>
            <a className="btn-subtle" href="/">
              <House />
              <span>Return home</span>
            </a>
          </section>
        ) : data && !entry.error ? (
          <article className={"surface-card reader-article public-article tone-" + idx}>
            <div className="reader-meta-row">
              <span className="kind-pill">
                <KindIcon index={idx} />
                <span>{data.kind}</span>
              </span>
              <span className="visibility-pill is-public">
                <Globe2 />
                <span>Shared publicly</span>
              </span>
            </div>

            <h1 className="reader-title public-title">{data.title}</h1>

            <div className="reader-stamp-row public-meta-bar">
              <div className="reader-date-group">
                <span className="meta-datum">
                  <Calendar />
                  <span>{dateLabel(data.day)}</span>
                </span>
                <span className="meta-dot" aria-hidden="true">
                  ·
                </span>
                <span className="meta-datum">
                  <Clock />
                  <span>{time(data.clock)} IST</span>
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
              {data.body.trim() ? (
                <MarkdownView body={data.body} comfortable />
              ) : (
                <p className="muted-copy">No content recorded for this entry.</p>
              )}
            </div>

            <footer className="public-article-footer">
              <span className="public-credit">
                Shared via LifeLog · v{APP_VERSION}
              </span>
              <div className="public-footer-actions">
                <button
                  type="button"
                  className="btn-subtle"
                  onClick={() => void copyShareLink()}
                >
                  <Link2 />
                  <span>Copy link</span>
                </button>
                <a className="btn-subtle" href="/">
                  <House />
                  <span>Home</span>
                </a>
              </div>
            </footer>
          </article>
        ) : entry.error ? (
          <section className="surface-card empty-card public-state-card">
            <h2>Entry unavailable</h2>
            <p className="muted-copy">
              This entry may have been set to private, removed by its owner, or
              temporarily unreachable.
            </p>
            <div className="reader-error-actions">
              <button
                type="button"
                className="btn-subtle"
                onClick={() => void entry.refetch()}
              >
                <RefreshCw />
                <span>Try again</span>
              </button>
              <a className="btn-primary" href="/">
                <House />
                <span>Return home</span>
              </a>
            </div>
          </section>
        ) : (
          <section
            className="surface-card loading-card public-state-card"
            aria-busy="true"
          >
            <div className="skeleton-line skeleton-sm" />
            <div className="skeleton-line skeleton-lg" />
            <div className="skeleton-line skeleton-md" />
            <div className="skeleton-line skeleton-lg" />
          </section>
        )}
      </main>

      {copyFallback && (
        <ModalDialog
          title="Copy shared link"
          close={() => setCopyFallback("")}
        >
          <p className="muted-copy">
            Select and copy this address to share the entry.
          </p>
          <input
            readOnly
            value={copyFallback}
            onFocus={(event) => event.target.select()}
          />
        </ModalDialog>
      )}
    </div>
  );
}
