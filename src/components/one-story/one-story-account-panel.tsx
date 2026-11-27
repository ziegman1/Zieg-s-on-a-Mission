"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import type { SessionListItem } from "@/lib/one-story/account/sessions";
import type { JournalExportPreview } from "@/lib/one-story/account/export/types";
import { ONE_STORY_SUPPORT_EMAIL } from "@/lib/one-story/privacy/consent-copy";
import { OneStoryReaderSignOutButton } from "./one-story-reader-sign-out-button";

type PartOption = { id: string; label: string };

type Props = {
  email: string;
  displayName: string | null;
  createdAt: string;
  sessions: SessionListItem[];
  parts: PartOption[];
  /** Omit when MY JOURNEY is disabled so we do not advertise unavailable features. */
  journeyHref?: string | null;
  signInHref: string;
  privacyHref: string;
  /** When true, use preview API endpoints and never hit production mutations. */
  previewMode?: boolean;
  /** Admin preview scenario id forwarded to mock APIs. */
  previewScenario?: string;
  initialMessage?: string | null;
  journalConsentActive?: boolean;
  journalConsentAt?: string | null;
};

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function OneStoryAccountPanel({
  email,
  displayName: initialName,
  createdAt,
  sessions: initialSessions,
  parts,
  journeyHref,
  signInHref,
  privacyHref,
  previewMode = false,
  previewScenario = "default",
  initialMessage = null,
  journalConsentActive = false,
  journalConsentAt = null,
}: Props) {
  const router = useRouter();
  const [name, setName] = useState(initialName ?? "");
  const [sessions, setSessions] = useState(initialSessions);
  const [message, setMessage] = useState<string | null>(initialMessage);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const [newEmail, setNewEmail] = useState("");
  const [exportKind, setExportKind] = useState<"all" | "part" | "dayRange" | "dateRange">(
    "all",
  );
  const [partId, setPartId] = useState(parts[0]?.id ?? "");
  const [fromDay, setFromDay] = useState("1");
  const [toDay, setToDay] = useState("30");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [order, setOrder] = useState<"narrative" | "chronological">("narrative");
  const [preview, setPreview] = useState<JournalExportPreview | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState("");
  const [consentActive, setConsentActive] = useState(journalConsentActive);
  const [withdrawAcknowledged, setWithdrawAcknowledged] = useState(false);
  const [showWithdrawConfirm, setShowWithdrawConfirm] = useState(false);

  const journalConsentUrl = previewMode
    ? "/api/one-story/account/preview/journal-consent"
    : "/api/one-story/account/journal-consent";

  const profileUrl = previewMode
    ? "/api/one-story/account/preview/profile"
    : "/api/one-story/account/profile";
  const emailUrl = previewMode
    ? "/api/one-story/account/preview/email-change"
    : "/api/one-story/account/email-change";
  const sessionsUrl = previewMode
    ? "/api/one-story/account/preview/sessions"
    : "/api/one-story/account/sessions";
  const journalExportUrl = previewMode
    ? "/api/one-story/account/preview/export/journal"
    : "/api/one-story/account/export/journal";
  const dataExportUrl = previewMode
    ? "/api/one-story/account/preview/export/data"
    : "/api/one-story/account/export/data";
  const deleteUrl = previewMode
    ? "/api/one-story/account/preview/delete"
    : "/api/one-story/account/delete";

  const run = useCallback(async (fn: () => Promise<void>) => {
    setPending(true);
    setError(null);
    setMessage(null);
    try {
      await fn();
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setPending(false);
    }
  }, []);

  function buildScope() {
    if (exportKind === "part") return { kind: "part" as const, partId };
    if (exportKind === "dayRange") {
      return {
        kind: "dayRange" as const,
        fromDay: Number(fromDay) || 1,
        toDay: Number(toDay) || 1,
      };
    }
    if (exportKind === "dateRange") {
      return { kind: "dateRange" as const, from: fromDate, to: toDate };
    }
    return { kind: "all" as const };
  }

  return (
    <div className="one-story-shell os-account-page">
      <header className="os-journey-hero">
        <p className="os-devotion-wordmark">ONE STORY</p>
        <h1>MY ACCOUNT</h1>
        <p>Your journey. Your reflections.</p>
      </header>

      {previewMode ? (
        <p className="os-sample-banner">
          Admin preview · fictional data · no production database writes · no real email
        </p>
      ) : null}

      {message ? (
        <p className="os-account-banner os-account-banner--ok" role="status">
          {message}
        </p>
      ) : null}
      {error ? (
        <p className="os-account-banner os-account-banner--err" role="alert">
          {error}
        </p>
      ) : null}

      <section className="os-journey-section" aria-labelledby="os-profile-heading">
        <h2 id="os-profile-heading" className="os-section-heading">
          My identity
        </h2>
        <p className="os-empty-note">
          Optional display name only. We do not ask for legal name, date of birth, phone, or
          address.
        </p>
        <label className="os-account-label" htmlFor="os-display-name">
          Display name
        </label>
        <input
          id="os-display-name"
          className="os-account-input"
          value={name}
          maxLength={80}
          onChange={(e) => setName(e.target.value)}
          disabled={pending}
        />
        <p className="os-empty-note" style={{ marginTop: "0.75rem" }}>
          Signed-in email: <span className="os-account-mono">{email}</span>
        </p>
        <p className="os-empty-note">
          Reader since {new Date(createdAt).toISOString().slice(0, 10)}
        </p>
        <div className="os-account-actions">
          <button
            type="button"
            className="os-cta"
            disabled={pending}
            onClick={() =>
              run(async () => {
                const res = await fetch(profileUrl, {
                  method: "PATCH",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ name: name.trim() || null }),
                });
                const data = (await res.json().catch(() => ({}))) as { error?: string };
                if (!res.ok) throw new Error(data.error ?? "failed");
                setMessage("Display name saved.");
                router.refresh();
              })
            }
          >
            Save display name
          </button>
        </div>

        <hr className="os-account-rule" />

        <label className="os-account-label" htmlFor="os-new-email">
          Request email change
        </label>
        <p className="os-empty-note">
          Requires a recent sign-in. We verify the new address before switching. Your previous
          address is notified. This never merges or links Zieg&apos;s on a Mission accounts.
        </p>
        <input
          id="os-new-email"
          className="os-account-input"
          type="email"
          autoComplete="email"
          value={newEmail}
          onChange={(e) => setNewEmail(e.target.value)}
          disabled={pending}
          placeholder="new@email.example"
        />
        <div className="os-account-actions">
          <button
            type="button"
            className="os-cta os-cta-ghost"
            disabled={pending || !newEmail.trim()}
            onClick={() =>
              run(async () => {
                const res = await fetch(emailUrl, {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    newEmail: newEmail.trim(),
                    ...(previewMode ? { scenario: previewScenario } : {}),
                  }),
                });
                const data = (await res.json().catch(() => ({}))) as {
                  error?: string;
                  message?: string;
                };
                if (!res.ok) {
                  setError(data.error ?? "Unable to start email change.");
                  return;
                }
                setMessage(
                  data.message ??
                    "If that email can be used, a verification link is on its way.",
                );
                setNewEmail("");
              })
            }
          >
            Send verification
          </button>
        </div>
      </section>

      <section className="os-journey-section" aria-labelledby="os-sessions-heading">
        <h2 id="os-sessions-heading" className="os-section-heading">
          My devices and sessions
        </h2>
        <p className="os-empty-note">
          Sessions last up to 14 days. We show a coarse browser hint only — never fingerprints or
          precise location.
        </p>
        <ul className="os-account-session-list">
          {sessions.map((s) => (
            <li key={s.publicId} className="os-account-session">
              <div>
                <p className="os-account-session-title">
                  {s.userAgentHint ?? "Web browser"}
                  {s.isCurrent ? " · this device" : ""}
                </p>
                <p className="os-empty-note">
                  Started {s.createdAt.slice(0, 10)}
                  {s.lastSeenAt ? ` · last active ~${s.lastSeenAt.slice(0, 10)}` : ""}
                </p>
              </div>
              <button
                type="button"
                className="os-cta os-cta-ghost"
                disabled={pending}
                onClick={() =>
                  run(async () => {
                    const res = await fetch(sessionsUrl, {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        action: "revoke",
                        publicId: s.publicId,
                      }),
                    });
                    const data = (await res.json().catch(() => ({}))) as {
                      error?: string;
                      signedOutCurrent?: boolean;
                    };
                    if (!res.ok) {
                      setError(data.error ?? "Unable to revoke session.");
                      return;
                    }
                    if (data.signedOutCurrent) {
                      router.replace(signInHref);
                      return;
                    }
                    setSessions((prev) => prev.filter((x) => x.publicId !== s.publicId));
                    setMessage("Session signed out.");
                  })
                }
              >
                Sign out
              </button>
            </li>
          ))}
        </ul>
        <div className="os-account-actions">
          <button
            type="button"
            className="os-cta os-cta-ghost"
            disabled={pending}
            onClick={() =>
              run(async () => {
                const res = await fetch(sessionsUrl, {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ action: "revoke_others" }),
                });
                if (!res.ok) throw new Error("failed");
                setSessions((prev) => prev.filter((s) => s.isCurrent));
                setMessage("Signed out of all other sessions.");
              })
            }
          >
            Sign out of other sessions
          </button>
          <button
            type="button"
            className="os-cta os-cta-ghost"
            disabled={pending}
            onClick={() =>
              run(async () => {
                const res = await fetch(sessionsUrl, {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ action: "revoke_all" }),
                });
                if (!res.ok) throw new Error("failed");
                router.replace(signInHref);
              })
            }
          >
            Sign out everywhere
          </button>
        </div>
      </section>

      <section className="os-journey-section" aria-labelledby="os-export-heading">
        <h2 id="os-export-heading" className="os-section-heading">
          Export my journal
        </h2>
        <p className="os-empty-note">
          Your writing stays yours. Export PDF, Markdown, or JSON — free, forever. Full-journal
          export asks for a recent sign-in. Markdown and JSON preserve every character; PDF uses an
          embedded Unicode font and will warn if some glyphs are unavailable.
        </p>

        <fieldset className="os-account-fieldset" disabled={pending}>
          <legend className="os-account-label">Scope</legend>
          <label className="os-account-radio">
            <input
              type="radio"
              name="scope"
              checked={exportKind === "all"}
              onChange={() => setExportKind("all")}
            />
            Complete journal
          </label>
          <label className="os-account-radio">
            <input
              type="radio"
              name="scope"
              checked={exportKind === "part"}
              onChange={() => setExportKind("part")}
            />
            Selected part
          </label>
          {exportKind === "part" ? (
            <select
              className="os-account-input"
              value={partId}
              onChange={(e) => setPartId(e.target.value)}
              aria-label="Part"
            >
              {parts.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          ) : null}
          <label className="os-account-radio">
            <input
              type="radio"
              name="scope"
              checked={exportKind === "dayRange"}
              onChange={() => setExportKind("dayRange")}
            />
            Day range
          </label>
          {exportKind === "dayRange" ? (
            <div className="os-account-inline">
              <input
                className="os-account-input"
                value={fromDay}
                onChange={(e) => setFromDay(e.target.value)}
                aria-label="From day"
                inputMode="numeric"
              />
              <span>to</span>
              <input
                className="os-account-input"
                value={toDay}
                onChange={(e) => setToDay(e.target.value)}
                aria-label="To day"
                inputMode="numeric"
              />
            </div>
          ) : null}
          <label className="os-account-radio">
            <input
              type="radio"
              name="scope"
              checked={exportKind === "dateRange"}
              onChange={() => setExportKind("dateRange")}
            />
            Date range
          </label>
          {exportKind === "dateRange" ? (
            <div className="os-account-inline">
              <input
                className="os-account-input"
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                aria-label="From date"
              />
              <span>to</span>
              <input
                className="os-account-input"
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                aria-label="To date"
              />
            </div>
          ) : null}
        </fieldset>

        <fieldset className="os-account-fieldset" disabled={pending}>
          <legend className="os-account-label">Order</legend>
          <label className="os-account-radio">
            <input
              type="radio"
              name="order"
              checked={order === "narrative"}
              onChange={() => setOrder("narrative")}
            />
            Narrative
          </label>
          <label className="os-account-radio">
            <input
              type="radio"
              name="order"
              checked={order === "chronological"}
              onChange={() => setOrder("chronological")}
            />
            Chronological
          </label>
        </fieldset>

        {preview ? (
          <p className="os-empty-note" role="status">
            Preview: {preview.entryCount} reflection
            {preview.entryCount === 1 ? "" : "s"}
            {preview.exceedsLimit
              ? ` · journal exceeds safe single-export limit (${preview.limit}); use a segmented scope`
              : ""}
          </p>
        ) : null}

        <div className="os-account-actions">
          <button
            type="button"
            className="os-cta os-cta-ghost"
            disabled={pending}
            onClick={() =>
              run(async () => {
                const scope = buildScope();
                const params = new URLSearchParams({
                  kind: scope.kind,
                  order,
                });
                if (scope.kind === "part") params.set("partId", scope.partId);
                if (scope.kind === "dayRange") {
                  params.set("fromDay", String(scope.fromDay));
                  params.set("toDay", String(scope.toDay));
                }
                if (scope.kind === "dateRange") {
                  params.set("from", scope.from);
                  params.set("to", scope.to);
                }
                const res = await fetch(`${journalExportUrl}?${params.toString()}`);
                const data = (await res.json().catch(() => ({}))) as {
                  preview?: JournalExportPreview;
                  error?: string;
                };
                if (!res.ok) {
                  setError(data.error ?? "Unable to preview.");
                  return;
                }
                setPreview(data.preview ?? null);
              })
            }
          >
            Preview scope
          </button>
          {(["pdf", "markdown", "json"] as const).map((format) => (
            <button
              key={format}
              type="button"
              className="os-cta"
              disabled={pending}
              onClick={() =>
                run(async () => {
                  const res = await fetch(journalExportUrl, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      format,
                      order,
                      scope: buildScope(),
                      ...(previewMode ? { scenario: previewScenario } : {}),
                    }),
                  });
                  if (!res.ok) {
                    const data = (await res.json().catch(() => ({}))) as {
                      error?: string;
                    };
                    setError(data.error ?? "Export failed.");
                    return;
                  }
                  const blob = await res.blob();
                  const cd = res.headers.get("Content-Disposition") ?? "";
                  const match = /filename="([^"]+)"/.exec(cd);
                  const filename =
                    match?.[1] ??
                    `one-story-journal.${format === "markdown" ? "md" : format}`;
                  const fontWarning = res.headers.get("X-One-Story-Export-Warning");
                  downloadBlob(blob, filename);
                  setMessage(
                    fontWarning
                      ? `Downloaded ${filename}. ${fontWarning}`
                      : `Downloaded ${filename}.`,
                  );
                })
              }
            >
              Export {format.toUpperCase()}
            </button>
          ))}
        </div>
      </section>

      <section className="os-journey-section" aria-labelledby="os-data-heading">
        <h2 id="os-data-heading" className="os-section-heading">
          Download my personal data
        </h2>
        <p className="os-empty-note">
          A complete personal data package (account, journal, progress, bookmarks) as versioned
          JSON. Distinct from a journal-only export. Requires a recent sign-in.
        </p>
        <div className="os-account-actions">
          <button
            type="button"
            className="os-cta"
            disabled={pending}
            onClick={() =>
              run(async () => {
                const qs =
                  previewMode && previewScenario === "expired-session"
                    ? "?scenario=expired-session"
                    : "";
                const res = await fetch(`${dataExportUrl}${qs}`, { method: "POST" });
                if (!res.ok) {
                  const data = (await res.json().catch(() => ({}))) as {
                    error?: string;
                  };
                  setError(data.error ?? "Unable to download data.");
                  return;
                }
                const blob = await res.blob();
                const cd = res.headers.get("Content-Disposition") ?? "";
                const match = /filename="([^"]+)"/.exec(cd);
                downloadBlob(blob, match?.[1] ?? "one-story-my-data.json");
                setMessage("Personal data package downloaded.");
              })
            }
          >
            Download my data
          </button>
        </div>
      </section>

      <section className="os-journey-section" aria-labelledby="os-privacy-heading">
        <h2 id="os-privacy-heading" className="os-section-heading">
          Privacy
        </h2>
        <p className="os-empty-note">
          Journal content uses server-side encryption at rest — not end-to-end encryption.
          Infrastructure operators with key access could technically decrypt entries. Personal
          journal content and reading behavior are not used for fundraising, marketing,
          advertising, or third-party profiling.
        </p>
        <p className="os-empty-note">
          Questions or privacy requests:{" "}
          <a href={`mailto:${ONE_STORY_SUPPORT_EMAIL}`}>
            {ONE_STORY_SUPPORT_EMAIL}
          </a>
          . For privacy or personal-data requests, please use the subject line
          &ldquo;Privacy Request.&rdquo;
        </p>
        <p>
          <a href={privacyHref}>Read the ONE STORY Privacy Policy</a>
        </p>

        <hr className="os-account-rule" />

        <h3 className="os-section-heading" style={{ fontSize: "1.05rem" }}>
          Personal journal consent
        </h3>
        {consentActive ? (
          <>
            <p className="os-empty-note">
              You have active journal consent
              {journalConsentAt
                ? ` (recorded ${new Date(journalConsentAt).toISOString().slice(0, 10)})`
                : ""}
              . You may withdraw consent at any time. Withdrawal stops new journal saves. Existing
              entries remain until you export or delete them. Withdrawal does not delete your reader
              account or cancel a separate email subscription.
            </p>
            {!showWithdrawConfirm ? (
              <div className="os-account-actions">
                <button
                  type="button"
                  className="os-cta os-cta-ghost"
                  disabled={pending}
                  onClick={() => setShowWithdrawConfirm(true)}
                >
                  Withdraw journal consent
                </button>
              </div>
            ) : (
              <div>
                <p className="os-empty-note" role="status">
                  Before withdrawing: export your journal above if you want a copy, and delete
                  individual entries you no longer want stored. After withdrawal, ONE STORY will not
                  accept new journal writes. We may still process existing data only as needed to
                  complete deletion or export you request, or for security or legal obligations.
                </p>
                <label className="os-account-radio" style={{ alignItems: "flex-start" }}>
                  <input
                    type="checkbox"
                    checked={withdrawAcknowledged}
                    onChange={(e) => setWithdrawAcknowledged(e.target.checked)}
                    disabled={pending}
                    style={{ marginTop: "0.35rem" }}
                  />
                  <span>
                    I understand that withdrawing consent stops new journal saves, and that I should
                    export or delete existing entries first if I wish.
                  </span>
                </label>
                <div className="os-account-actions">
                  <button
                    type="button"
                    className="os-cta os-cta-danger"
                    disabled={pending || !withdrawAcknowledged}
                    onClick={() =>
                      run(async () => {
                        const res = await fetch(journalConsentUrl, {
                          method: "DELETE",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ withdraw: true, acknowledged: true }),
                        });
                        const data = (await res.json().catch(() => ({}))) as { error?: string };
                        if (!res.ok) {
                          setError(data.error ?? "Unable to withdraw consent.");
                          return;
                        }
                        setConsentActive(false);
                        setShowWithdrawConfirm(false);
                        setWithdrawAcknowledged(false);
                        setMessage(
                          "Journal consent withdrawn. Export or delete remaining entries anytime. New saves are paused.",
                        );
                        router.refresh();
                      })
                    }
                  >
                    Confirm withdrawal
                  </button>
                  <button
                    type="button"
                    className="os-cta os-cta-ghost"
                    disabled={pending}
                    onClick={() => {
                      setShowWithdrawConfirm(false);
                      setWithdrawAcknowledged(false);
                    }}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </>
        ) : (
          <p className="os-empty-note">
            You have not granted active journal consent, or you withdrew it. You can still export or
            delete existing entries. To write new reflections, open any day and complete the journal
            consent step when prompted.
          </p>
        )}
      </section>

      <section className="os-journey-section" aria-labelledby="os-delete-heading">
        <h2 id="os-delete-heading" className="os-section-heading">
          Delete my account
        </h2>
        <p className="os-empty-note">
          This action is permanent. Deleting your ONE STORY reader account removes your profile,
          journal entries, reading progress, bookmarks, sessions, and outstanding sign-in
          challenges from the application database. It does not delete Zieg&apos;s on a Mission
          accounts, commerce records, or published devotionals. Infrastructure backups may retain
          metadata for a limited retention window. Future daily email subscriptions are controlled
          separately — account deletion is not treated as unsubscribe.
        </p>
        <p className="os-empty-note">
          Export your journal or data above first if you wish. Export is optional.
        </p>
        <label className="os-account-label" htmlFor="os-delete-confirm">
          Type DELETE to confirm
        </label>
        <input
          id="os-delete-confirm"
          className="os-account-input"
          value={deleteConfirm}
          onChange={(e) => setDeleteConfirm(e.target.value)}
          disabled={pending}
          autoComplete="off"
        />
        <div className="os-account-actions">
          <button
            type="button"
            className="os-cta os-cta-danger"
            disabled={pending || deleteConfirm.trim().toUpperCase() !== "DELETE"}
            onClick={() =>
              run(async () => {
                const res = await fetch(deleteUrl, {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    confirmation: deleteConfirm,
                    ...(previewMode ? { scenario: previewScenario } : {}),
                  }),
                });
                const data = (await res.json().catch(() => ({}))) as { error?: string };
                if (!res.ok) {
                  setError(data.error ?? "Unable to delete account.");
                  return;
                }
                router.replace(signInHref);
              })
            }
          >
            Delete my account
          </button>
        </div>
      </section>

      <div className="os-account-actions" style={{ marginTop: "2rem" }}>
        {journeyHref ? (
          <a href={journeyHref} className="os-cta">
            Open My Journey
          </a>
        ) : null}
        <OneStoryReaderSignOutButton signInHref={signInHref} />
      </div>
    </div>
  );
}
