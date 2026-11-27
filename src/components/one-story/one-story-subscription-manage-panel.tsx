"use client";

import { useState } from "react";
import type { SubscriptionPublicView } from "@/lib/one-story/subscriptions/types";

type Props = {
  token: string;
  initial: SubscriptionPublicView;
  previewMode?: boolean;
};

export function OneStorySubscriptionManagePanel({
  token,
  initial,
  previewMode = false,
}: Props) {
  const [sub, setSub] = useState(initial);
  const [firstName, setFirstName] = useState(initial.firstName ?? "");
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const endpoint = previewMode
    ? "/api/one-story/subscribe/preview/manage"
    : "/api/one-story/subscribe/manage";

  async function run(action: string, extra?: Record<string, unknown>) {
    setPending(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, token, ...extra }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        subscription?: SubscriptionPublicView;
      };
      if (!res.ok) {
        setError(data.error ?? "Unable to update.");
        return;
      }
      if (data.subscription) setSub(data.subscription);
      setMessage("Saved.");
    } catch {
      setError("Unable to update.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="os-account-page" style={{ margin: "0 auto" }}>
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

      <section className="os-journey-section">
        <h2 className="os-section-heading">Status</h2>
        <p>
          {sub.status}
          {sub.deliveryReadiness === "waiting_for_content"
            ? " · waiting for additional published content"
            : ""}
        </p>
        <p className="os-empty-note">
          Email: <span className="os-account-mono">{sub.email}</span>
        </p>
        <p className="os-empty-note">
          Delivery position: Day {String(sub.nextDayNumber).padStart(3, "0")}
          {sub.lastDeliveredDay != null
            ? ` · last delivered Day ${String(sub.lastDeliveredDay).padStart(3, "0")}`
            : " · not yet delivered"}
        </p>
        <p className="os-empty-note">
          This subscription is independent of any ONE STORY reader account. Pausing or unsubscribing
          does not delete an account; deleting an account does not cancel this subscription.
        </p>
      </section>

      <section className="os-journey-section">
        <h2 className="os-section-heading">First name</h2>
        <label className="os-account-label" htmlFor="os-sub-manage-name">
          Optional
        </label>
        <input
          id="os-sub-manage-name"
          className="os-account-input"
          value={firstName}
          maxLength={80}
          onChange={(e) => setFirstName(e.target.value)}
          disabled={pending}
        />
        <div className="os-account-actions">
          <button
            type="button"
            className="os-cta"
            disabled={pending}
            onClick={() => run("update_name", { firstName: firstName.trim() || null })}
          >
            Save name
          </button>
        </div>
        <p className="os-empty-note" style={{ marginTop: "0.75rem" }}>
          Email address changes are not available here. Contact support through the monitored reply
          mailbox once it is established.
        </p>
      </section>

      <section className="os-journey-section">
        <h2 className="os-section-heading">Delivery</h2>
        <div className="os-account-actions">
          {sub.status === "ACTIVE" ? (
            <button
              type="button"
              className="os-cta os-cta-ghost"
              disabled={pending}
              onClick={() => run("pause")}
            >
              Pause daily delivery
            </button>
          ) : null}
          {sub.status === "PAUSED" ? (
            <button
              type="button"
              className="os-cta"
              disabled={pending}
              onClick={() => run("resume")}
            >
              Resume from Day {String(sub.nextDayNumber).padStart(3, "0")}
            </button>
          ) : null}
          {sub.status !== "UNSUBSCRIBED" && sub.status !== "SUPPRESSED" ? (
            <button
              type="button"
              className="os-cta os-cta-danger"
              disabled={pending}
              onClick={() => run("unsubscribe")}
            >
              Unsubscribe
            </button>
          ) : null}
        </div>
        {sub.status === "UNSUBSCRIBED" ? (
          <p className="os-empty-note" style={{ marginTop: "1rem" }}>
            You are unsubscribed. Reactivation requires a new explicit consent from the subscribe
            page — we will not silently restart delivery.
          </p>
        ) : null}
        {sub.status === "SUPPRESSED" ? (
          <p className="os-empty-note" style={{ marginTop: "1rem" }}>
            This address is suppressed. Contact the monitored mailbox for help; administrators
            cannot silently reactivate suppressed or unsubscribed recipients.
          </p>
        ) : null}
      </section>
    </div>
  );
}
