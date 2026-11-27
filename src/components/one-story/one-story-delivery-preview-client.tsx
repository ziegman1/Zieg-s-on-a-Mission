"use client";

import { useState } from "react";
import type { DeliveryDashboardSnapshot, SchedulerRunResult } from "@/lib/one-story/delivery/types";

type Props = {
  scenario: string;
  initialSnapshot: DeliveryDashboardSnapshot;
};

export function OneStoryDeliveryPreviewClient({ scenario, initialSnapshot }: Props) {
  const [snapshot, setSnapshot] = useState(initialSnapshot);
  const [result, setResult] = useState<SchedulerRunResult | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    setPending(true);
    setError(null);
    try {
      const res = await fetch("/api/one-story/delivery/preview/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scenario }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        note?: string;
        result?: SchedulerRunResult;
        snapshot?: DeliveryDashboardSnapshot;
      };
      if (!res.ok) {
        setError(data.error ?? "Run failed.");
        return;
      }
      setNote(data.note ?? null);
      setResult(data.result ?? null);
      if (data.snapshot) setSnapshot(data.snapshot);
    } catch {
      setError("Run failed.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div>
      <div className="os-account-actions" style={{ justifyContent: "center" }}>
        <button type="button" className="os-cta" disabled={pending} onClick={run}>
          {pending ? "Running…" : "Run simulated delivery batch"}
        </button>
      </div>
      {error ? (
        <p className="os-account-banner os-account-banner--err" role="alert">
          {error}
        </p>
      ) : null}
      {note ? <p className="os-empty-note" style={{ textAlign: "center" }}>{note}</p> : null}
      {result ? (
        <p className="os-empty-note" style={{ textAlign: "center" }}>
          claimed {result.claimed} · accepted {result.accepted} · failed {result.failed} · skipped{" "}
          {result.skipped} · ambiguous {result.ambiguous} · {result.durationMs}ms
        </p>
      ) : null}

      <section className="os-journey-section">
        <h2 className="os-section-heading">Snapshot</h2>
        <ul className="os-empty-note" style={{ listStyle: "none", padding: 0 }}>
          <li>Active: {snapshot.activeSubscribers}</li>
          <li>Eligible now: {snapshot.eligibleNow}</li>
          <li>Waiting for content: {snapshot.waitingForContent}</li>
          <li>Accepted today (provider): {snapshot.acceptedToday}</li>
          <li>Confirmed delivered today: {snapshot.deliveredToday}</li>
          <li>Retryable failures: {snapshot.retryableFailures}</li>
          <li>Permanent failures: {snapshot.permanentFailures}</li>
          <li>Ambiguous: {snapshot.ambiguous}</li>
          <li>Backlog: {snapshot.backlog}</li>
        </ul>
      </section>

      <section className="os-journey-section">
        <h2 className="os-section-heading">Recent ledger (mock)</h2>
        {snapshot.recent.length === 0 ? (
          <p className="os-empty-note">No deliveries yet — run a batch.</p>
        ) : (
          <ul className="os-empty-note" style={{ listStyle: "none", padding: 0 }}>
            {snapshot.recent.map((r) => (
              <li key={r.id}>
                Day {String(r.dayNumber).padStart(3, "0")} · {r.state}
                {r.failureCategory ? ` · ${r.failureCategory}` : ""}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
