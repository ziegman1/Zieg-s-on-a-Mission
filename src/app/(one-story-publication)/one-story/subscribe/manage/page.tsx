import type { Metadata } from "next";
import Link from "next/link";
import { OneStorySubscriptionManagePanel } from "@/components/one-story/one-story-subscription-manage-panel";
import { oneStoryFontVariables } from "@/lib/one-story/fonts";
import { getOneStoryRequestSurface } from "@/lib/one-story/request-surface";
import { isOneStorySubscriptionsEnabled } from "@/lib/one-story/subscriptions/config";
import {
  getSubscriptionView,
  resolveManageToken,
} from "@/lib/one-story/subscriptions/service";
import { oneStoryHomePath, oneStorySubscribeHref } from "@/lib/one-story/site";
import "@/components/one-story/one-story.css";

export const metadata: Metadata = {
  title: "Manage subscription",
  robots: { index: false, follow: false },
  other: { referrer: "no-referrer" },
};

export const dynamic = "force-dynamic";

export default async function OneStorySubscribeManagePage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const surface = await getOneStoryRequestSurface();
  const { token } = await searchParams;
  const safeToken = typeof token === "string" ? token.trim() : "";

  if (!isOneStorySubscriptionsEnabled()) {
    return (
      <div className={`one-story-root ${oneStoryFontVariables}`}>
        <div className="one-story-shell os-static-page">
          <header className="os-devotion-header">
            <p className="os-devotion-wordmark">ONE STORY</p>
            <h1 className="os-devotion-title">Manage subscription</h1>
          </header>
          <p className="os-empty-note" style={{ textAlign: "center" }}>
            Subscription management is not available yet.
          </p>
          <nav className="os-nav">
            <Link href={oneStoryHomePath(surface)}>← ONE STORY home</Link>
          </nav>
        </div>
      </div>
    );
  }

  const resolved = safeToken
    ? await resolveManageToken({
        token: safeToken,
        purpose: ["MANAGE", "UNSUBSCRIBE", "REACTIVATE"],
      })
    : null;
  const subscription = resolved
    ? await getSubscriptionView({ subscriptionId: resolved.subscriptionId })
    : null;

  return (
    <div className={`one-story-root ${oneStoryFontVariables}`}>
      <meta name="referrer" content="no-referrer" />
      <div className="one-story-shell os-static-page">
        <header className="os-devotion-header">
          <p className="os-devotion-wordmark">ONE STORY</p>
          <h1 className="os-devotion-title">Manage subscription</h1>
          <p className="os-empty-note" style={{ textAlign: "center" }}>
            Your journey. Your inbox preferences.
          </p>
        </header>
        {subscription && safeToken ? (
          <OneStorySubscriptionManagePanel token={safeToken} initial={subscription} />
        ) : (
          <div style={{ textAlign: "center", maxWidth: "36rem", margin: "0 auto" }}>
            <p className="os-empty-note">
              This management link is invalid or has expired. Use the link from a recent ONE STORY
              email, or subscribe again to renew consent.
            </p>
            <p style={{ marginTop: "1.25rem" }}>
              <Link href={oneStorySubscribeHref(surface)} className="os-cta">
                Begin Your Journey
              </Link>
            </p>
          </div>
        )}
        <nav className="os-nav">
          <Link href={oneStoryHomePath(surface)}>← ONE STORY home</Link>
        </nav>
      </div>
    </div>
  );
}
