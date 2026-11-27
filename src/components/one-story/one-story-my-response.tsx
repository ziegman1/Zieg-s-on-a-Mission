"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { JournalEntryView } from "@/lib/one-story/journal/types";
import { OneStoryAgeGate } from "./one-story-age-gate";
import { OneStoryJournalConsent } from "./one-story-journal-consent";

export type MyResponseMode = "editor" | "guest" | "preview";

type Props = {
  devotionId: string;
  dayLabel: string;
  mode: MyResponseMode;
  signInHref?: string;
  privacyHref?: string;
  /** Initial entry from server (editor/preview). */
  initialEntry?: JournalEntryView | null;
  apiBasePath?: string;
  /** When true, show one-time journal consent before the editor. */
  needsJournalConsent?: boolean;
  /** Existing signed-in readers without recorded 18+ confirmation. */
  needsAgeEligibility?: boolean;
};

type SaveStatus =
  | "idle"
  | "unsaved"
  | "saving"
  | "saved"
  | "error"
  | "conflict"
  | "session";

function PrivacyLockIcon() {
  return (
    <svg
      className="os-privacy-lock"
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M7 11V8a5 5 0 0 1 10 0v3"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      <rect
        x="5"
        y="11"
        width="14"
        height="10"
        rx="2"
        stroke="currentColor"
        strokeWidth="1.75"
      />
    </svg>
  );
}

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

function formatSavedAt(iso: string | null): string | null {
  if (!iso) return null;
  try {
    return new Date(iso).toLocaleString([], {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  } catch {
    return null;
  }
}

export function OneStoryMyResponse({
  devotionId,
  dayLabel,
  mode,
  signInHref = "/one-story/sign-in",
  privacyHref = "/one-story/privacy",
  initialEntry = null,
  apiBasePath,
  needsJournalConsent = false,
  needsAgeEligibility = false,
}: Props) {
  const [consentNeeded, setConsentNeeded] = useState(needsJournalConsent);
  const [ageNeeded, setAgeNeeded] = useState(needsAgeEligibility);

  useEffect(() => {
    function onRequired() {
      setConsentNeeded(true);
    }
    window.addEventListener("one-story:journal-consent-required", onRequired);
    return () => {
      window.removeEventListener("one-story:journal-consent-required", onRequired);
    };
  }, []);

  if (mode === "guest") {
    return (
      <section className="os-section os-my-response" aria-labelledby="os-my-response-heading">
        <h2 id="os-my-response-heading" className="os-section-label">
          MY RESPONSE
        </h2>
        <p className="os-my-response-intro">Make this journey your own.</p>
        <p className="os-my-response-guest">
          Create a free reader account to keep your personal reflections and return to them as you
          journey through Scripture.
        </p>
        <p className="os-my-response-guest-actions">
          <Link href={signInHref} className="os-cta">
            Sign in or create a free account
          </Link>
        </p>
        <p className="os-journal-privacy os-font-ui">
          <PrivacyLockIcon /> Published devotionals remain free to read without an account. Creating
          an account does not subscribe you to daily emails.{" "}
          <Link href={privacyHref} className="os-inline-home">
            Learn how we protect your privacy.
          </Link>
        </p>
      </section>
    );
  }

  if (ageNeeded && mode === "editor") {
    return (
      <OneStoryAgeGate
        variant="inline"
        onConfirmed={() => {
          setAgeNeeded(false);
        }}
      />
    );
  }

  if (consentNeeded && mode === "editor") {
    return (
      <OneStoryJournalConsent
        privacyHref={privacyHref}
        onConsented={() => setConsentNeeded(false)}
      />
    );
  }

  return (
    <MyResponseEditor
      devotionId={devotionId}
      dayLabel={dayLabel}
      mode={mode}
      initialEntry={initialEntry}
      privacyHref={privacyHref}
      apiBasePath={
        apiBasePath ??
        (mode === "preview"
          ? `/api/one-story/journal/preview/${devotionId}`
          : `/api/one-story/journal/${devotionId}`)
      }
    />
  );
}

function MyResponseEditor({
  devotionId,
  dayLabel,
  mode,
  initialEntry,
  privacyHref,
  apiBasePath,
}: {
  devotionId: string;
  dayLabel: string;
  mode: "editor" | "preview";
  initialEntry: JournalEntryView | null;
  privacyHref: string;
  apiBasePath: string;
}) {
  const [text, setText] = useState(initialEntry?.plaintext ?? "");
  const [revision, setRevision] = useState(initialEntry?.revision ?? 0);
  const [status, setStatus] = useState<SaveStatus>(initialEntry ? "saved" : "idle");
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(
    initialEntry?.updatedAt ?? null,
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [conflictServer, setConflictServer] = useState<JournalEntryView | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const dirtyRef = useRef(false);
  const textRef = useRef(text);
  const revisionRef = useRef(revision);
  const debounceRef = useRef<number | null>(null);
  const chainRef = useRef<Promise<void>>(Promise.resolve());
  const flushQueuedRef = useRef(false);

  textRef.current = text;
  revisionRef.current = revision;

  const wordCount = useMemo(() => countWords(text), [text]);
  const isPreview = mode === "preview";

  const runFlush = useCallback(async () => {
    const plaintext = textRef.current;
    const expectedRevision = revisionRef.current;
    setStatus("saving");
    setErrorMessage(null);

    try {
      const res = await fetch(apiBasePath, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ plaintext, expectedRevision }),
        credentials: "same-origin",
        cache: "no-store",
      });
      const data = (await res.json().catch(() => ({}))) as {
        entry?: JournalEntryView;
        error?: string;
        code?: string;
        current?: JournalEntryView | null;
      };

      if (res.status === 401) {
        setStatus("session");
        setErrorMessage("Your session ended. Sign in again to keep writing.");
        return;
      }

      if (res.status === 409) {
        setStatus("conflict");
        setConflictServer(data.current ?? null);
        setErrorMessage(
          data.error ||
            "This response was updated elsewhere. Your current writing is still on this screen.",
        );
        return;
      }

      if (res.status === 403 && data.code === "journal_consent_required") {
        setStatus("error");
        setErrorMessage(data.error || "Journal consent is required before saving.");
        // Surface handled by parent via refresh; keep draft text local.
        window.dispatchEvent(new CustomEvent("one-story:journal-consent-required"));
        return;
      }

      if (!res.ok || !data.entry) {
        setStatus("error");
        setErrorMessage(data.error || "Unable to save right now.");
        return;
      }

      // Always adopt the server revision after an acknowledged write so a later
      // overlapping flush cannot false-conflict against our own successful save.
      setRevision(data.entry.revision);
      revisionRef.current = data.entry.revision;
      setLastSavedAt(data.entry.updatedAt);
      setConflictServer(null);

      if (textRef.current === plaintext) {
        dirtyRef.current = false;
        setStatus("saved");
        setErrorMessage(null);
      } else {
        // Text changed while this request was in flight — queue another flush.
        dirtyRef.current = true;
        setStatus("unsaved");
        flushQueuedRef.current = true;
      }
    } catch {
      setStatus("error");
      setErrorMessage("Unable to save right now. Your words remain on this screen.");
    }
  }, [apiBasePath]);

  const enqueueFlush = useCallback(() => {
    chainRef.current = chainRef.current
      .then(async () => {
        await runFlush();
        while (flushQueuedRef.current) {
          flushQueuedRef.current = false;
          await runFlush();
        }
      })
      .catch(() => {
        /* errors surfaced via status */
      });
  }, [runFlush]);

  function scheduleAutosave() {
    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    debounceRef.current = window.setTimeout(() => {
      enqueueFlush();
    }, 1200);
  }

  function onChange(value: string) {
    setText(value);
    dirtyRef.current = true;
    setStatus("unsaved");
    setConfirmDelete(false);
    setConflictServer(null);
    scheduleAutosave();
  }

  function onManualSave() {
    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    enqueueFlush();
  }

  async function onRetryWithMine() {
    if (conflictServer) {
      setRevision(conflictServer.revision);
      revisionRef.current = conflictServer.revision;
    }
    setConflictServer(null);
    setErrorMessage(null);
    enqueueFlush();
  }

  function onLoadServerCopy() {
    if (!conflictServer) return;
    setText(conflictServer.plaintext);
    textRef.current = conflictServer.plaintext;
    setRevision(conflictServer.revision);
    revisionRef.current = conflictServer.revision;
    setLastSavedAt(conflictServer.updatedAt);
    dirtyRef.current = false;
    setConflictServer(null);
    setErrorMessage(null);
    setStatus("saved");
  }

  async function onCopyMine() {
    try {
      await navigator.clipboard.writeText(textRef.current);
    } catch {
      setErrorMessage("Unable to copy. Select and copy your writing manually.");
    }
  }

  async function onDelete() {
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    setStatus("saving");
    try {
      const res = await fetch(apiBasePath, {
        method: "DELETE",
        credentials: "same-origin",
        cache: "no-store",
      });
      if (!res.ok) {
        setStatus("error");
        setErrorMessage("Unable to delete right now.");
        return;
      }
      dirtyRef.current = false;
      setText("");
      textRef.current = "";
      setRevision(0);
      revisionRef.current = 0;
      setLastSavedAt(null);
      setConflictServer(null);
      setStatus("idle");
      setConfirmDelete(false);
    } catch {
      setStatus("error");
      setErrorMessage("Unable to delete right now.");
    }
  }

  useEffect(() => {
    function onBeforeUnload(e: BeforeUnloadEvent) {
      if (!dirtyRef.current) return;
      e.preventDefault();
      e.returnValue = "";
    }
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      if (debounceRef.current) window.clearTimeout(debounceRef.current);
    };
  }, []);

  const statusLabel = (() => {
    switch (status) {
      case "saving":
        return "Saving…";
      case "saved":
        return `Saved${formatSavedAt(lastSavedAt) ? ` · ${formatSavedAt(lastSavedAt)}` : ""}`;
      case "unsaved":
        return "Unsaved changes";
      case "error":
        return "Save failed";
      case "conflict":
        return "Newer copy exists";
      case "session":
        return "Session ended";
      default:
        return "Not saved yet";
    }
  })();

  return (
    <section className="os-section os-my-response" aria-labelledby="os-my-response-heading">
      <h2 id="os-my-response-heading" className="os-section-label">
        MY RESPONSE
      </h2>
      <p className="os-my-response-intro">
        A space to reflect, wrestle, remember, and respond.
      </p>
      <label className="os-sr-only" htmlFor={`os-journal-${dayLabel}`}>
        Journal response for day {dayLabel}
      </label>
      <textarea
        id={`os-journal-${dayLabel}`}
        className="os-journal-area"
        rows={10}
        value={text}
        onChange={(e) => onChange(e.target.value)}
        placeholder="What is God revealing to you through today's devotion?"
        spellCheck
        autoComplete="off"
        autoCorrect="on"
        enterKeyHint="enter"
        aria-invalid={errorMessage ? true : undefined}
        aria-describedby={errorMessage ? "os-my-response-error" : undefined}
      />
      <div className="os-journal-meta os-font-ui" aria-live="polite">
        <span>{statusLabel}</span>
        <span>
          {wordCount} {wordCount === 1 ? "word" : "words"}
        </span>
      </div>
      {errorMessage ? (
        <p id="os-my-response-error" className="os-reader-error" role="alert">
          {errorMessage}
        </p>
      ) : null}
      {status === "conflict" ? (
        <div className="os-journal-conflict os-font-ui" role="alert">
          <p>
            Your writing on this screen was preserved. Choose how to continue — nothing was
            discarded.
          </p>
          {conflictServer?.plaintext ? (
            <details className="os-journal-conflict-server">
              <summary>Review the other saved copy</summary>
              <pre className="os-journal-conflict-pre">{conflictServer.plaintext}</pre>
            </details>
          ) : null}
          <div className="os-journal-actions">
            <button type="button" className="os-journal-save" onClick={onRetryWithMine}>
              Keep my writing and save
            </button>
            <button type="button" className="os-journal-cancel" onClick={onLoadServerCopy}>
              Load saved copy
            </button>
            <button type="button" className="os-journal-cancel" onClick={onCopyMine}>
              Copy my writing
            </button>
          </div>
        </div>
      ) : null}
      <div className="os-journal-actions os-font-ui">
        <button
          type="button"
          className="os-journal-save"
          onClick={onManualSave}
          disabled={status === "saving"}
        >
          Save now
        </button>
        <button
          type="button"
          className="os-journal-delete"
          onClick={onDelete}
          disabled={status === "saving" || (!text.trim() && revision === 0)}
        >
          {confirmDelete ? "Confirm delete" : "Delete response"}
        </button>
        {confirmDelete ? (
          <button
            type="button"
            className="os-journal-cancel"
            onClick={() => setConfirmDelete(false)}
          >
            Cancel
          </button>
        ) : null}
      </div>
      <p className="os-journal-privacy os-font-ui">
        <PrivacyLockIcon />{" "}
        {isPreview
          ? "Admin preview stores reflections in isolated simulated memory for this session — not encrypted database persistence."
          : "Your reflections are private to your account and encrypted at rest. They are never used for marketing, fundraising, or profiling."}{" "}
        <Link href={privacyHref} className="os-inline-home">
          Learn how we protect your privacy.
        </Link>
      </p>
      {isPreview ? (
        <p className="os-prototype-badge os-font-ui">
          Admin preview · simulated persistence · not written to the shared database
        </p>
      ) : null}
      <span className="os-sr-only" data-devotion={devotionId} />
    </section>
  );
}
