import type { Metadata } from "next";
import Link from "next/link";
import { OneStorySubscribeForm } from "@/components/one-story/one-story-subscribe-form";
import { oneStoryFontVariables } from "@/lib/one-story/fonts";
import { getOneStoryRequestSurface } from "@/lib/one-story/request-surface";
import { isOneStorySubscriptionsEnabled } from "@/lib/one-story/subscriptions/config";
import {
  oneStoryHomePath,
  oneStorySubscribeCheckEmailHref,
} from "@/lib/one-story/site";
import "@/components/one-story/one-story.css";

export const metadata: Metadata = {
  title: "Begin Your Journey",
  description:
    "Journey through the unfolding story of Scripture with a free daily devotion by email.",
  robots: { index: true, follow: true },
};

export default async function OneStorySubscribePage() {
  const surface = await getOneStoryRequestSurface();
  const enabled = isOneStorySubscriptionsEnabled();

  return (
    <div className={`one-story-root ${oneStoryFontVariables}`}>
      <div className="one-story-shell os-static-page">
        <header className="os-devotion-header">
          <p className="os-devotion-wordmark">ONE STORY</p>
          <h1 className="os-devotion-title">Begin Your Journey.</h1>
          <p className="os-empty-note" style={{ textAlign: "center" }}>
            One story. One day at a time.
          </p>
        </header>

        <div style={{ maxWidth: "36rem", margin: "0 auto" }}>
          <p style={{ textAlign: "center", marginBottom: "1.75rem" }}>
            Journey through the unfolding story of Scripture, beginning before the foundations of
            the world, with a daily devotion delivered directly to your inbox.
          </p>

          {enabled ? (
            <OneStorySubscribeForm
              checkEmailHref={oneStorySubscribeCheckEmailHref(surface)}
            />
          ) : (
            <p className="os-empty-note" style={{ textAlign: "center" }}>
              Daily email subscription is prepared and remains disabled until owner activation. You
              can read published devotionals on the site now — no subscription or account required.
              The public journey still begins soon.
            </p>
          )}
        </div>

        <nav className="os-nav" aria-label="Subscribe navigation">
          <Link href={oneStoryHomePath(surface)}>← ONE STORY home</Link>
        </nav>
      </div>
    </div>
  );
}
