import type { Metadata } from "next";
import Link from "next/link";
import { getOneStoryRequestSurface } from "@/lib/one-story/request-surface";
import { oneStoryHomePath } from "@/lib/one-story/site";
import { oneStoryFontVariables } from "@/lib/one-story/fonts";
import "@/components/one-story/one-story.css";

export const metadata: Metadata = {
  title: "Daily Devotions",
  robots: { index: false, follow: true },
  description: "Daily ONE STORY email subscription is not available yet.",
};

export default async function OneStorySubscribePage() {
  const surface = await getOneStoryRequestSurface();

  return (
    <div className={`one-story-root ${oneStoryFontVariables}`}>
      <div className="one-story-shell os-static-page">
        <header className="os-devotion-header">
          <p className="os-devotion-wordmark">ONE STORY</p>
          <h1 className="os-devotion-title">Daily Devotions</h1>
        </header>
        <p className="os-empty-note" style={{ textAlign: "center", maxWidth: "36rem", margin: "0 auto" }}>
          A free daily email journey is planned for a later phase. You can read published devotionals
          on the site now — no subscription or account required.
        </p>
        <nav className="os-nav" aria-label="Subscribe navigation">
          <Link href={oneStoryHomePath(surface)}>← ONE STORY home</Link>
        </nav>
      </div>
    </div>
  );
}
