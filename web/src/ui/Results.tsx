import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Analysis } from "../parse/analyze";
import { Avatar } from "./Avatar";
import { useDebouncedValue } from "./useDebouncedValue";
import { filterAccounts, lowercaseHandles } from "./search";
import { buildCopyText, buildCsv, csvFilename } from "./exportFormats";
import { copyToClipboard } from "./clipboard";
import { downloadTextFile } from "./download";
import styles from "./Results.module.css";

interface ResultsProps {
  analysis: Analysis;
  onReset: () => void;
}

type Mode = "nonFollowers" | "fans";

const SEARCH_DEBOUNCE_MS = 120;
const COPY_CONFIRM_MS = 2000;

/**
 * The three §4.6 copy variants for a legitimate zero. Presence of the file
 * decides, not the count — by the time `Results` renders, both files are
 * known present (an absent one is a refusal, §6), so these counts being zero
 * only ever mean "valid, empty," never "missing."
 */
function zeroNote(counts: Analysis["counts"]): string | null {
  if (counts.following === 0 && counts.followers === 0) {
    return "This export has no followers and no following.";
  }
  if (counts.following === 0) {
    return "You don’t follow anyone yet, so there’s nobody who could be ignoring you.";
  }
  if (counts.followers === 0) {
    return `Nobody follows you back yet — all ${counts.following} accounts you follow are listed below.`;
  }
  return null;
}

/** The two §7.3 headline forms — the fans one drops the "of N" clause entirely. */
function headline(mode: Mode, counts: Analysis["counts"]) {
  if (mode === "fans") {
    return {
      count: counts.fans,
      tail: "fans — they follow you, you don’t follow back",
    };
  }
  return {
    count: counts.nonFollowers,
    tail: `of ${counts.following} you follow don’t follow you back`,
  };
}

type CopyStatus =
  | { kind: "idle" }
  | { kind: "copied"; count: number }
  | { kind: "fallback"; text: string };

interface FallbackCopyBoxProps {
  text: string;
  onClose: () => void;
}

/** §7.8 — a selectable textarea when `clipboard.writeText` isn't available. */
function FallbackCopyBox({ text, onClose }: FallbackCopyBoxProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    textareaRef.current?.select();
  }, []);

  return (
    <div className={styles.fallback}>
      <p className={styles.fallbackHint}>
        Clipboard access isn’t available here — select the text below and copy
        it manually.
      </p>
      <textarea
        ref={textareaRef}
        className={styles.fallbackText}
        readOnly
        value={text}
        aria-label="Usernames to copy"
      />
      <button type="button" className={styles.action} onClick={onClose}>
        Done
      </button>
    </div>
  );
}

/**
 * The results state (§7.2, §7.3): the headline, the fans toggle, search, and
 * copy/CSV export, all acting on whatever's currently on screen.
 */
export function Results({ analysis, onReset }: ResultsProps) {
  const { nonFollowers, fans, counts } = analysis;
  const note = zeroNote(counts);

  const [mode, setMode] = useState<Mode>("nonFollowers");
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebouncedValue(query, SEARCH_DEBOUNCE_MS);

  const activeList = mode === "fans" ? fans : nonFollowers;
  const activeLowercase = useMemo(
    () => lowercaseHandles(activeList),
    [activeList],
  );
  const filtered = useMemo(
    () => filterAccounts(activeList, activeLowercase, debouncedQuery),
    [activeList, activeLowercase, debouncedQuery],
  );
  const trimmedQuery = debouncedQuery.trim();
  const isFiltered = trimmedQuery.length > 0;
  const noMatches =
    isFiltered && activeList.length > 0 && filtered.length === 0;

  const { count, tail } = headline(mode, counts);

  const [copyStatus, setCopyStatus] = useState<CopyStatus>({ kind: "idle" });
  const copyTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(copyTimer.current), []);

  const handleCopy = useCallback(async () => {
    const text = buildCopyText(filtered);
    const copied = await copyToClipboard(text);
    if (copied) {
      window.clearTimeout(copyTimer.current);
      setCopyStatus({ kind: "copied", count: filtered.length });
      copyTimer.current = window.setTimeout(
        () => setCopyStatus({ kind: "idle" }),
        COPY_CONFIRM_MS,
      );
    } else {
      setCopyStatus({ kind: "fallback", text });
    }
  }, [filtered]);

  const handleDownload = useCallback(() => {
    const csv = buildCsv(filtered);
    const filename = csvFilename(
      mode === "fans" ? "fans" : "non-followers",
      new Date(),
    );
    downloadTextFile(filename, csv, "text/csv;charset=utf-8;");
  }, [filtered, mode]);

  const copyLabel =
    copyStatus.kind === "copied"
      ? `Copied ${copyStatus.count} usernames`
      : isFiltered
        ? `Copy ${filtered.length} shown`
        : "Copy list";
  const downloadLabel = isFiltered
    ? `Download ${filtered.length} shown as CSV`
    : "Download CSV";

  return (
    <div>
      <div className={styles.headerRow}>
        <p className={styles.headline} aria-live="polite">
          <span className={styles.count}>{count}</span> {tail}
        </p>
        <div className={styles.actions}>
          <button type="button" className={styles.action} onClick={handleCopy}>
            {copyLabel}
          </button>
          <button
            type="button"
            className={styles.action}
            onClick={handleDownload}
          >
            {downloadLabel}
          </button>
          <button type="button" className={styles.reset} onClick={onReset}>
            Choose a different file
          </button>
        </div>
      </div>
      {copyStatus.kind === "fallback" && (
        <FallbackCopyBox
          text={copyStatus.text}
          onClose={() => setCopyStatus({ kind: "idle" })}
        />
      )}
      {note && <p className={styles.zeroNote}>{note}</p>}
      <div className={styles.controls}>
        <div className={styles.search}>
          <input
            type="text"
            className={styles.searchInput}
            placeholder={`Search ${activeList.length} accounts`}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            aria-label="Search accounts"
          />
        </div>
        <div className={styles.seg}>
          <button
            type="button"
            className={styles.segButton}
            aria-pressed={mode === "nonFollowers"}
            onClick={() => setMode("nonFollowers")}
          >
            Doesn’t follow back
          </button>
          <button
            type="button"
            className={styles.segButton}
            aria-pressed={mode === "fans"}
            onClick={() => setMode("fans")}
          >
            Fans
          </button>
        </div>
      </div>
      {noMatches ? (
        <p className={styles.noMatch}>No accounts match “{trimmedQuery}”.</p>
      ) : (
        <ul className={styles.grid}>
          {filtered.map((account) => (
            <li key={account.handle} className={styles.card}>
              <a
                className={styles.link}
                href={account.href ?? undefined}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Avatar handle={account.handle} display={account.display} />
                <span className={styles.who}>
                  <span className={styles.username}>{account.display}</span>
                  <span className={styles.profile} aria-hidden="true">
                    instagram.com/{account.display}
                  </span>
                </span>
                <span className={styles.arrow} aria-hidden="true">
                  ↗
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
