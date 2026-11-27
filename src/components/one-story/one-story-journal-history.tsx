"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { formatDayNumber } from "@/lib/one-story/day-url";
import type { JournalHistoryItem } from "@/lib/one-story/journey/journal-history";
import { buildOneStoryDayHref } from "@/lib/one-story/nav-routes";

type PartOption = { partId: string; label: string };

type Props = {
  items: JournalHistoryItem[];
  totalMatched: number;
  searchScopeLimit: number;
  partOptions: PartOption[];
  /** Serializable day URL base (avoids server→client function props). */
  dayBase: string;
  journeyHref: string;
  initialQuery?: string;
  initialPartId?: string;
  initialSort?: "recent" | "narrative";
};

/**
 * Client-memory filter/search over the already-decrypted page payload.
 * Server also supports query/part/sort; this layer helps refine without re-fetch for small sets.
 */
export function OneStoryJournalHistory({
  items: initialItems,
  totalMatched,
  searchScopeLimit,
  partOptions,
  dayBase,
  journeyHref,
  initialQuery = "",
  initialPartId = "",
  initialSort = "recent",
}: Props) {
  const [query, setQuery] = useState(initialQuery);
  const [partId, setPartId] = useState(initialPartId);
  const [sort, setSort] = useState<"recent" | "narrative">(initialSort);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [items, setItems] = useState(initialItems);
  const [error, setError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    let list = [...items];
    if (partId) list = list.filter((i) => i.partId === partId);
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      list = list.filter((i) => i.plaintext.toLowerCase().includes(q));
    }
    if (sort === "narrative") {
      list.sort((a, b) => (a.dayNumber ?? 999999) - (b.dayNumber ?? 999999));
    } else {
      list.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    }
    return list;
  }, [items, partId, query, sort]);

  async function onDelete(devotionId: string) {
    if (confirmDelete !== devotionId) {
      setConfirmDelete(devotionId);
      return;
    }
    setError(null);
    try {
      const res = await fetch(`/api/one-story/journal/${devotionId}`, {
        method: "DELETE",
        credentials: "same-origin",
        cache: "no-store",
      });
      if (!res.ok) {
        setError("Unable to delete right now.");
        return;
      }
      setItems((prev) => prev.filter((i) => i.devotionId !== devotionId));
      setConfirmDelete(null);
      setExpanded(null);
    } catch {
      setError("Unable to delete right now.");
    }
  }

  return (
    <div className="one-story-shell os-journey-page">
      <header className="os-journey-hero">
        <p className="os-devotion-wordmark">ONE STORY</p>
        <h1>My Journal</h1>
        <p>A record of what you are discovering along the way.</p>
      </header>

      <p className="os-empty-note" style={{ marginBottom: "1.25rem" }}>
        Search runs only on your reflections (up to {searchScopeLimit} newest). Nothing is sent to
        third-party search or analytics. Matched on server load: {totalMatched}.
      </p>

      <div className="os-journey-tools" aria-label="Journal filters">
        <input
          type="search"
          placeholder="Search my reflections"
          aria-label="Search my reflections"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          autoComplete="off"
        />
        <select
          aria-label="Filter by part"
          value={partId}
          onChange={(e) => setPartId(e.target.value)}
        >
          <option value="">All parts</option>
          {partOptions.map((p) => (
            <option key={p.partId} value={p.partId}>
              {p.label}
            </option>
          ))}
        </select>
        <select
          aria-label="Sort"
          value={sort}
          onChange={(e) => setSort(e.target.value as "recent" | "narrative")}
        >
          <option value="recent">Most recent</option>
          <option value="narrative">Story order</option>
        </select>
      </div>

      {error ? <p className="os-reader-error">{error}</p> : null}

      {filtered.length === 0 ? (
        <p className="os-empty-note">No reflections match.</p>
      ) : (
        <ol className="os-journal-list">
          {filtered.map((entry) => (
            <li key={entry.id}>
              <p className="os-meta-line">
                {entry.dayNumber != null
                  ? `Day ${formatDayNumber(entry.dayNumber)}`
                  : "Reflection"}
                {entry.title ? ` — ${entry.title}` : ""}
                {entry.partTitle ? ` · ${entry.partTitle}` : ""}
              </p>
              <p>
                {expanded === entry.id
                  ? entry.plaintext
                  : entry.plaintext.length > 220
                    ? `${entry.plaintext.slice(0, 219).trimEnd()}…`
                    : entry.plaintext}
              </p>
              <div className="os-journal-actions">
                <button
                  type="button"
                  className="os-journal-save"
                  onClick={() =>
                    setExpanded((id) => (id === entry.id ? null : entry.id))
                  }
                >
                  {expanded === entry.id ? "Collapse" : "View full"}
                </button>
                {entry.devotionAvailable && entry.dayNumber != null ? (
                  <Link
                    href={buildOneStoryDayHref(dayBase, entry.dayNumber)}
                    className="os-inline-home"
                  >
                    Open devotion / edit
                  </Link>
                ) : (
                  <span className="os-empty-note">Devotion archived · your words remain</span>
                )}
                <button
                  type="button"
                  className="os-journal-delete"
                  onClick={() => onDelete(entry.devotionId)}
                >
                  {confirmDelete === entry.devotionId ? "Confirm delete" : "Delete"}
                </button>
              </div>
            </li>
          ))}
        </ol>
      )}

      <nav className="os-nav" aria-label="Journal navigation">
        <Link href={journeyHref}>← My Journey</Link>
      </nav>
    </div>
  );
}
