import type { Metadata } from "next";
import Link from "next/link";
import { OneStorySubscribeConfirmForm } from "@/components/one-story/one-story-subscribe-confirm-form";
import { oneStoryFontVariables } from "@/lib/one-story/fonts";
import { getOneStoryRequestSurface } from "@/lib/one-story/request-surface";
import { isOneStorySubscriptionsEnabled } from "@/lib/one-story/subscriptions/config";
import { peekSubscriptionConfirmToken } from "@/lib/one-story/subscriptions/service";
import {
  oneStoryHomePath,
  oneStorySubscribeHref,
} from "@/lib/one-story/site";
import "@/components/one-story/one-story.css";

export const metadata: Metadata = {
  title: "Confirm subscription",
  robots: { index: false, follow: false },
  other: { referrer: "no-referrer" },
};

export const dynamic = "force-dynamic";

export default async function OneStorySubscribeConfirmPage({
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
            <h1 className="os-devotion-title">Confirm subscription</h1>
          </header>
          <p className="os-empty-note" style={{ textAlign: "center" }}>
            Subscriptions are not available yet.
          </p>
          <nav className="os-nav">
            <Link href={oneStoryHomePath(surface)}>← ONE STORY home</Link>
          </nav>
        </div>
      </div>
    );
  }

  const peek = safeToken
    ? await peekSubscriptionConfirmToken({ token: safeToken })
    : { ok: false as const, error: "This confirmation link is invalid or has expired." };

  return (
    <div className={`one-story-root ${oneStoryFontVariables}`}>
      <meta name="referrer" content="no-referrer" />
      <div className="one-story-shell os-static-page">
        <header className="os-devotion-header">
          <p className="os-devotion-wordmark">ONE STORY</p>
          <h1 className="os-devotion-title">Confirm your journey</h1>
        </header>
        {peek.ok ? (
          <OneStorySubscribeConfirmForm
            token={safeToken}
            emailHint={peek.emailHint}
            homeHref={oneStoryHomePath(surface)}
            subscribeHref={oneStorySubscribeHref(surface)}
          />
        ) : (
          <div style={{ textAlign: "center", maxWidth: "36rem", margin: "0 auto" }}>
            <p className="os-empty-note">{peek.error}</p>
            <p style={{ marginTop: "1.25rem" }}>
              <Link href={oneStorySubscribeHref(surface)} className="os-cta">
                Request a new confirmation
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
