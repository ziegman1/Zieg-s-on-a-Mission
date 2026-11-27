import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireAdminSession } from "@/lib/admin-auth";
import { OneStoryPreviewBanner } from "@/components/one-story/one-story-preview-banner";
import { OneStorySubscribeForm } from "@/components/one-story/one-story-subscribe-form";
import { OneStorySubscribeConfirmForm } from "@/components/one-story/one-story-subscribe-confirm-form";
import { oneStoryFontVariables } from "@/lib/one-story/fonts";
import {
  clearOneStorySubscriptionEmailMockOutbox,
  getOneStorySubscriptionEmailMockOutbox,
} from "@/lib/one-story/subscriptions/email";
import {
  mockStoreConfirm,
  seedSubscriptionPreviewScenario,
} from "@/lib/one-story/subscriptions/mock-store";
import { generateReaderAuthToken, hashReaderAuthToken } from "@/lib/one-story/reader-auth/tokens";
import { requestOneStorySubscription } from "@/lib/one-story/subscriptions/service";
import "@/components/one-story/one-story.css";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "Subscribe preview (admin)",
  robots: { index: false, follow: false, nocache: true },
};

const SCENARIOS = [
  { id: "new", label: "New subscriber" },
  { id: "pending", label: "Pending confirmation" },
  { id: "duplicate", label: "Duplicate request" },
  { id: "expired", label: "Expired confirmation" },
  { id: "delivery-failure", label: "Email delivery failure (form still works mocked)" },
];

export default async function OneStorySubscribePreviewPage({
  searchParams,
}: {
  searchParams: Promise<{ scenario?: string }>;
}) {
  const session = await requireAdminSession();
  if (!session) redirect("/admin/login");

  const { scenario: raw } = await searchParams;
  const scenario = SCENARIOS.some((s) => s.id === raw) ? raw! : "new";

  clearOneStorySubscriptionEmailMockOutbox();
  const subId = seedSubscriptionPreviewScenario(scenario);

  let confirmToken = "";
  if (scenario === "pending" || scenario === "new") {
    await requestOneStorySubscription({
      email: "subscriber.preview@example.local",
      firstName: "Jordan",
      consent: true,
      forceMock: true,
    });
    const outbox = getOneStorySubscriptionEmailMockOutbox();
    const latest = outbox[outbox.length - 1];
    confirmToken = latest
      ? new URL(latest.confirmUrl).searchParams.get("token") ?? ""
      : "";
  } else if (scenario === "expired") {
    confirmToken = generateReaderAuthToken();
    mockStoreConfirm(hashReaderAuthToken(confirmToken), {
      subscriptionId: subId,
      expiresAt: new Date(Date.now() - 60_000),
    });
  }

  return (
    <div className={`one-story-root ${oneStoryFontVariables}`}>
      <OneStoryPreviewBanner />
      <div className="one-story-shell os-static-page">
        <header className="os-devotion-header">
          <p className="os-devotion-wordmark">ONE STORY</p>
          <h1 className="os-devotion-title">Begin Your Journey.</h1>
          <p className="os-empty-note" style={{ textAlign: "center" }}>
            One story. One day at a time.
          </p>
        </header>
        <p className="os-sample-banner">
          Admin preview · fictional subscribers · mock persistence · mock email · no production
          writes
        </p>
        <nav
          aria-label="Subscribe preview scenarios"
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
              href={`/admin/one-story/preview/subscribe?scenario=${s.id}`}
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

        <div style={{ maxWidth: "36rem", margin: "0 auto" }}>
          <p style={{ textAlign: "center", marginBottom: "1.75rem" }}>
            Journey through the unfolding story of Scripture, beginning before the foundations of
            the world, with a daily devotion delivered directly to your inbox.
          </p>
          <OneStorySubscribeForm
            checkEmailHref="/admin/one-story/preview/subscribe?scenario=pending"
            previewMode
          />
        </div>

        {confirmToken ? (
          <div style={{ marginTop: "3rem" }}>
            <h2 className="os-section-heading" style={{ textAlign: "center" }}>
              Simulated confirmation
            </h2>
            <OneStorySubscribeConfirmForm
              token={confirmToken}
              emailHint="s•••@example.local"
              homeHref="/admin/one-story/preview"
              subscribeHref="/admin/one-story/preview/subscribe"
              manageHref="/admin/one-story/preview/subscription-management?scenario=active"
              previewMode
            />
          </div>
        ) : null}

        <nav className="os-nav" style={{ marginTop: "2rem" }}>
          <Link href="/admin/one-story/preview">← ONE STORY admin preview</Link>
          {" · "}
          <Link href="/admin/one-story/preview/subscription-management">
            Subscription management preview
          </Link>
        </nav>
      </div>
    </div>
  );
}
