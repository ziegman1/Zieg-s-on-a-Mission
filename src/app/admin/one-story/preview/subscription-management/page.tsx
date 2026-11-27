import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireAdminSession } from "@/lib/admin-auth";
import { OneStoryPreviewBanner } from "@/components/one-story/one-story-preview-banner";
import { OneStorySubscriptionManagePanel } from "@/components/one-story/one-story-subscription-manage-panel";
import { OneStoryUnsubscribeForm } from "@/components/one-story/one-story-unsubscribe-form";
import { oneStoryFontVariables } from "@/lib/one-story/fonts";
import { seedSubscriptionPreviewScenario } from "@/lib/one-story/subscriptions/mock-store";
import {
  createSubscriptionManageToken,
  getSubscriptionAdminSummary,
  getSubscriptionView,
} from "@/lib/one-story/subscriptions/service";
import "@/components/one-story/one-story.css";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "Subscription management preview (admin)",
  robots: { index: false, follow: false, nocache: true },
};

const SCENARIOS = [
  { id: "active", label: "Active" },
  { id: "paused", label: "Paused" },
  { id: "resumed", label: "Resumed" },
  { id: "unsubscribed", label: "Unsubscribed" },
  { id: "suppressed", label: "Suppressed" },
  { id: "waiting", label: "Waiting for content" },
];

export default async function OneStorySubscriptionManagementPreviewPage({
  searchParams,
}: {
  searchParams: Promise<{ scenario?: string }>;
}) {
  const session = await requireAdminSession();
  if (!session) redirect("/admin/login");

  const { scenario: raw } = await searchParams;
  const scenario = SCENARIOS.some((s) => s.id === raw) ? raw! : "active";
  process.env.ONE_STORY_PREVIEW_MAX_PUBLISHED_DAY =
    scenario === "waiting" ? "3" : "999";

  const subId = seedSubscriptionPreviewScenario(scenario);
  const manage = await createSubscriptionManageToken({
    subscriptionId: subId,
    purpose: "MANAGE",
    forceMock: true,
  });
  const unsub = await createSubscriptionManageToken({
    subscriptionId: subId,
    purpose: "UNSUBSCRIBE",
    forceMock: true,
  });
  const subscription = await getSubscriptionView({
    subscriptionId: subId,
    forceMock: true,
  });
  const summary = await getSubscriptionAdminSummary(true);

  return (
    <div className={`one-story-root ${oneStoryFontVariables}`}>
      <OneStoryPreviewBanner />
      <div className="one-story-shell os-static-page">
        <header className="os-devotion-header">
          <p className="os-devotion-wordmark">ONE STORY</p>
          <h1 className="os-devotion-title">Subscription management</h1>
        </header>
        <p className="os-sample-banner">
          Admin preview · fictional data · mock persistence · no production subscription records
        </p>
        <nav
          aria-label="Management scenarios"
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "0.5rem 0.85rem",
            marginBottom: "1.5rem",
            justifyContent: "center",
          }}
        >
          {SCENARIOS.map((s) => (
            <Link
              key={s.id}
              href={`/admin/one-story/preview/subscription-management?scenario=${s.id}`}
              style={{
                fontFamily: "var(--font-os-inter), Inter, system-ui, sans-serif",
                fontSize: "0.85rem",
                textDecoration: scenario === s.id ? "underline" : "none",
                color: scenario === s.id ? "#763B35" : "#8D9398",
              }}
            >
              {s.label}
            </Link>
          ))}
        </nav>

        <section className="os-journey-section">
          <h2 className="os-section-heading">Aggregate counts (mock)</h2>
          <ul className="os-empty-note" style={{ listStyle: "none", padding: 0 }}>
            {Object.entries(summary.counts).map(([k, v]) => (
              <li key={k}>
                {k}: {v}
              </li>
            ))}
          </ul>
        </section>

        {subscription && manage ? (
          <OneStorySubscriptionManagePanel
            token={manage.rawToken}
            initial={subscription}
            previewMode
          />
        ) : null}

        {subscription && unsub ? (
          <div style={{ marginTop: "2.5rem" }}>
            <h2 className="os-section-heading" style={{ textAlign: "center" }}>
              Unsubscribe confirm (scanner-safe)
            </h2>
            <OneStoryUnsubscribeForm
              token={unsub.rawToken}
              email={subscription.email}
              alreadyUnsubscribed={subscription.status === "UNSUBSCRIBED"}
              homeHref="/admin/one-story/preview"
              subscribeHref="/admin/one-story/preview/subscribe"
              previewMode
            />
          </div>
        ) : null}

        <nav className="os-nav" style={{ marginTop: "2rem" }}>
          <Link href="/admin/one-story/preview/subscribe">← Subscribe preview</Link>
          {" · "}
          <Link href="/admin/one-story/subscriptions">Admin subscriptions</Link>
        </nav>
      </div>
    </div>
  );
}
