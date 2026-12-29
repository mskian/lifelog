import { useCallback, useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { LogOut } from "lucide-react";
import { BrandMark } from "../components/Brand";
import { ModalDialog } from "../components/ModalDialog";
import {
  getRoute,
  getRouteEntryId,
  MobileDock,
  navigate,
  navigateToEntry,
  SidebarRail,
  type RouteKey,
} from "../components/Navigation";
import { ThemeSwitcher } from "../components/ThemeSwitcher";
import { notify } from "../components/Toast";
import { YearStepper } from "../components/YearStepper";
import { api, client, lockScreen } from "../lib/api";
import { localDay, localTime, safeCount } from "../lib/format";
import {
  isValidKind,
  kindIndex,
  MAX_TITLE_LENGTH,
  type EntriesResponse,
  type Entry,
  type Stat,
} from "../lib/journal";
import { normalizeMarkdownInput, validateMarkdownBody } from "../lib/markdown";
import { useScreenLock } from "../lib/session";
import { EditorPage } from "./EditorPage";
import { EntriesPage } from "./EntriesPage";
import { OverviewPage } from "./OverviewPage";
import { ReaderPage } from "./ReaderPage";
import { RecapPage } from "./RecapPage";

export function Workspace({ name, csrf }: { name: string; csrf: string }) {
  const verifySession = useCallback(async () => {
    const current = await api<{ csrf?: string }>("me");
    if (!current.csrf || current.csrf !== csrf) lockScreen();
  }, [csrf]);

  const warnSession = useCallback(() => {
    notify("Session locks in one minute. Save your draft.", "warning");
  }, []);

  useScreenLock(verifySession, warnSession);

  useEffect(() => {
    const bus =
      typeof BroadcastChannel === "function"
        ? new BroadcastChannel("lifelog-session")
        : null;
    if (bus) {
      bus.onmessage = (event) => {
        if (event.data === "logout") lockScreen();
      };
    }
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) lockScreen();
    };
    window.addEventListener("pageshow", onPageShow);
    return () => {
      bus?.close();
      window.removeEventListener("pageshow", onPageShow);
    };
  }, []);

  const [view, setView] = useState<RouteKey>(getRoute);
  const [readEntryId, setReadEntryId] = useState<string>(getRouteEntryId);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [pendingReplace, setPendingReplace] = useState<Entry | null>(null);
  const [year, setYear] = useState(() => Number(localDay().slice(0, 4)));
  const [kind, setKind] = useState("");
  const [day, setDay] = useState("");
  const [page, setPage] = useState(1);
  const [draft, setDraft] = useState<Entry | null>(null);
  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [copyUrl, setCopyUrl] = useState("");

  useEffect(() => {
    const onHashChange = () => {
      setCopyUrl("");
      setPendingReplace(null);
      const next = getRoute();
      if (next !== "new") setPreview(false);
      setView(next);
      setReadEntryId(getRouteEntryId());
      setConfirmDelete(false);
      document.querySelector(".workspace-scroll")?.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  useEffect(() => {
    if (view === "new" && !draft && !busy) {
      const activeDay = day && day.startsWith(year + "-") ? day : "";
      setDraft({
        id: "",
        title: "",
        kind: isValidKind(kind) ? kind : "Note",
        day:
          activeDay ||
          (year === Number(localDay().slice(0, 4))
            ? localDay()
            : year + "-01-01"),
        clock: localTime(),
        body: "",
        shared: 0,
      });
    }
  }, [view]);

  const stats = useQuery({
    enabled: view === "dashboard" || view === "recap",
    queryKey: ["year", year],
    queryFn: ({ signal }) =>
      api<Stat[]>("year?year=" + year, undefined, "", signal),
  });

  const safeDayQuery = day && day.startsWith(year + "-") ? day : "";
  const safeKindQuery = isValidKind(kind) ? kind : "";

  const list = useQuery({
    enabled: view === "entries",
    queryKey: ["entries", year, safeKindQuery, safeDayQuery, page],
    queryFn: ({ signal }) =>
      api<EntriesResponse>(
        "entries?" +
          new URLSearchParams({
            year: String(year),
            kind: safeKindQuery,
            day: safeDayQuery,
            page: String(page),
          }),
        undefined,
        "",
        signal,
      ),
  });

  const summary = useMemo(() => {
    const counts = [0, 0, 0, 0];
    const days: Record<string, number> = {};
    const months = Array(12).fill(0) as number[];
    let total = 0;
    let peak = "";
    for (const row of stats.data || []) {
      const amount = safeCount(row.n);
      if (!amount) continue;
      counts[kindIndex(row.kind)] += amount;
      days[row.day] = (days[row.day] || 0) + amount;
      const monthIdx = Number(row.day.slice(5, 7)) - 1;
      if (monthIdx >= 0 && monthIdx < 12) months[monthIdx] += amount;
      total += amount;
      if (!peak || days[row.day] > days[peak]) peak = row.day;
    }
    const datesCount = Object.keys(days).length;
    const activeMonths = months.filter(Boolean).length;
    return { counts, days, datesCount, activeMonths, total, peak, months };
  }, [stats.data]);

  const pages = safeCount(list.data?.pages);

  useEffect(() => {
    if (list.data && list.data.page !== page) setPage(list.data.page);
  }, [list.data, page]);

  const applyFilter = useCallback(
    (nextYear?: number, nextKind = "", nextDay = "") => {
      const targetYear =
        typeof nextYear === "number" && Number.isInteger(nextYear)
          ? Math.min(9999, Math.max(1900, nextYear))
          : year;
      const validKind = isValidKind(nextKind) ? nextKind : "";
      const validDay =
        nextDay && nextDay.startsWith(targetYear + "-") ? nextDay : "";
      setYear(targetYear);
      setKind(validKind);
      setDay(validDay);
      setPage(1);
    },
    [year],
  );

  const pickDay = useCallback(
    (selectedDay: string) => {
      if (!selectedDay) {
        setDay("");
        setPage(1);
        return;
      }
      setYear(year);
      setKind("");
      setDay(selectedDay);
      setPage(1);
      navigate("entries");
    },
    [year],
  );

  const openEditor = useCallback((entry: Entry | null) => {
    setDraft(
      entry
        ? { ...entry, body: normalizeMarkdownInput(entry.body) }
        : null,
    );
    setPreview(false);
    if (entry) navigate("new");
  }, []);

  const openReader = useCallback((entry: Entry) => {
    client.setQueryData(["entry", entry.id], entry);
    navigateToEntry(entry.id);
  }, []);

  const cancelEditor = useCallback(() => {
    openEditor(null);
  }, [openEditor]);

  const requestDelete = useCallback(() => {
    setConfirmDelete(true);
  }, []);

  const submitDraft = useCallback(
    async (remove = false) => {
      if (!draft || busy || (remove && !confirmDelete)) return;
      const sanitizedBody = normalizeMarkdownInput(draft.body);
      if (!remove) {
        if (
          !draft.title.trim() ||
          draft.title.length > MAX_TITLE_LENGTH ||
          /[\x00-\x1f]/.test(draft.title)
        ) {
          notify("Enter a title of up to 120 characters.", "warning");
          document
            .querySelector<HTMLInputElement>(".editor-form input")
            ?.focus();
          return;
        }
        if (
          !/^\d{4}-\d\d-\d\d$/.test(draft.day) ||
          draft.day < "1900-01-01" ||
          !Number.isFinite(Date.parse(draft.day)) ||
          new Date(draft.day).toISOString().slice(0, 10) !== draft.day
        ) {
          notify("Choose a valid entry date.", "warning");
          return;
        }
        const check = validateMarkdownBody(sanitizedBody);
        if (!check.valid) {
          notify(check.message, "warning");
          return;
        }
      }

      setConfirmDelete(false);
      setBusy(true);
      try {
        const payload = remove
          ? { id: draft.id }
          : { ...draft, body: sanitizedBody };
        await api(remove ? "delete" : "entries", payload, csrf);
        if (
          !remove &&
          (!draft.id ||
            Number(draft.day.slice(0, 4)) !== year ||
            (day && day !== draft.day) ||
            (kind && kind !== draft.kind))
        ) {
          applyFilter(
            Number(draft.day.slice(0, 4)),
            kind === draft.kind ? kind : "",
            day === draft.day ? day : "",
          );
        }
        openEditor(null);
        navigate("entries");
        notify(remove ? "Entry deleted." : "Entry saved.", "success");
        await Promise.all(
          ["entries", "year", "entry"].map((key) =>
            client.invalidateQueries({ queryKey: [key] }),
          ),
        );
      } catch (error) {
        notify((error as Error).message);
      } finally {
        setBusy(false);
      }
    },
    [draft, busy, confirmDelete, csrf, year, day, kind, applyFilter, openEditor],
  );

  const saveDraft = useCallback(() => submitDraft(false), [submitDraft]);

  const signOut = useCallback(() => {
    setDraft(null);
    setCopyUrl("");
    setPendingReplace(null);
    void api("auth/sign-out", {}, csrf)
      .then(() => {
        if (typeof BroadcastChannel === "function") {
          const bus = new BroadcastChannel("lifelog-session");
          bus.postMessage("logout");
          bus.close();
        }
        lockScreen();
      })
      .catch((error) => notify((error as Error).message));
  }, [csrf]);

  const failure =
    view === "dashboard" || view === "recap"
      ? stats.error
      : view === "entries"
        ? list.error
        : null;

  useEffect(() => {
    if (failure) notify(failure.message);
  }, [failure]);

  const handleYearStep = useCallback(
    (nextYear: number) => {
      applyFilter(nextYear, view === "entries" ? kind : "", "");
    },
    [applyFilter, view, kind],
  );

  const yearControls = useMemo(
    () => <YearStepper year={year} onChange={handleYearStep} />,
    [year, handleYearStep],
  );

  const hasUnsavedDraft = Boolean(draft && (draft.title || draft.body));

  return (
    <div className="app-shell">
      <SidebarRail
        view={view}
        disabled={busy}
        name={name}
        onSignOut={signOut}
      />

      <div className="shell-content">
        <header className="mobile-topbar">
          <BrandMark />
          <div className="mobile-topbar-actions">
            <ThemeSwitcher variant="menu" />
            <button
              type="button"
              className="btn-icon"
              aria-label="Sign out"
              title="Sign out"
              onClick={signOut}
            >
              <LogOut />
            </button>
          </div>
        </header>

        <div className="workspace-scroll">
          <main className="workspace-container">
            {failure && (
              <div className="surface-card error-banner">
                <span>Could not load journal data.</span>
                <button
                  type="button"
                  className="btn-subtle"
                  onClick={() =>
                    view === "dashboard" || view === "recap"
                      ? void stats.refetch()
                      : void list.refetch()
                  }
                >
                  Retry loading
                </button>
              </div>
            )}

            {view === "dashboard" && (
              <OverviewPage
                year={year}
                yearControls={yearControls}
                total={summary.total}
                datesCount={summary.datesCount}
                activeMonths={summary.activeMonths}
                days={summary.days}
                day={safeDayQuery}
                onPickDay={pickDay}
                onFilter={applyFilter}
                kind={safeKindQuery}
                counts={summary.counts}
              />
            )}

            {view === "entries" && (
              <EntriesPage
                year={year}
                yearControls={yearControls}
                day={safeDayQuery}
                onFilter={applyFilter}
                kind={safeKindQuery}
                list={list}
                hasUnsavedDraft={hasUnsavedDraft}
                onConfirmReplace={setPendingReplace}
                onEdit={openEditor}
                onRead={openReader}
                onCopyFallback={setCopyUrl}
                pages={pages}
                page={page}
                onPageChange={setPage}
              />
            )}

            {view === "read" && (
              <ReaderPage
                entryId={readEntryId}
                hasUnsavedDraft={hasUnsavedDraft}
                onConfirmReplace={setPendingReplace}
                onEdit={openEditor}
                onCopyFallback={setCopyUrl}
              />
            )}

            {view === "recap" && (
              <RecapPage
                year={year}
                yearControls={yearControls}
                isPending={stats.isPending}
                failure={failure}
                total={summary.total}
                datesCount={summary.datesCount}
                activeMonths={summary.activeMonths}
                months={summary.months}
                days={summary.days}
                peak={summary.peak}
                onFilter={applyFilter}
                counts={summary.counts}
              />
            )}

            {view === "new" && draft && (
              <EditorPage
                draft={draft}
                busy={busy}
                onCancel={cancelEditor}
                onSave={saveDraft}
                onChange={setDraft}
                preview={preview}
                onTogglePreview={setPreview}
                onRequestDelete={requestDelete}
              />
            )}
          </main>
        </div>
      </div>

      {pendingReplace && (
        <ModalDialog
          title="Replace unsaved draft?"
          close={() => setPendingReplace(null)}
        >
          <p className="muted-copy">
            Opening this entry will discard your current unsaved changes.
          </p>
          <div className="modal-actions">
            <button
              type="button"
              className="btn-subtle"
              onClick={() => {
                setPendingReplace(null);
                navigate("new");
              }}
            >
              Resume draft
            </button>
            <button
              type="button"
              className="btn-danger"
              onClick={() => {
                openEditor(pendingReplace);
                setPendingReplace(null);
              }}
            >
              Discard draft
            </button>
          </div>
        </ModalDialog>
      )}

      {copyUrl && (
        <ModalDialog title="Copy public link" close={() => setCopyUrl("")}>
          <p className="muted-copy">
            Select and copy this address to share the entry.
          </p>
          <input
            readOnly
            value={copyUrl}
            onFocus={(event) => event.target.select()}
          />
        </ModalDialog>
      )}

      {confirmDelete && (
        <ModalDialog
          title="Delete entry?"
          close={() => setConfirmDelete(false)}
        >
          <p className="muted-copy">
            This permanently removes the entry and revokes its public link.
          </p>
          <div className="modal-actions">
            <button
              type="button"
              className="btn-subtle"
              onClick={() => setConfirmDelete(false)}
            >
              Cancel
            </button>
            <button
              type="button"
              className="btn-danger"
              onClick={() => void submitDraft(true)}
            >
              Delete permanently
            </button>
          </div>
        </ModalDialog>
      )}

      <MobileDock view={view} disabled={busy} />
    </div>
  );
}
