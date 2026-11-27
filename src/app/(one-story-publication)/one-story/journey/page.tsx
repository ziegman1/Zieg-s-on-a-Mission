import type { Metadata } from "next";
import Link from "next/link";
import { getOneStoryRequestSurface } from "@/lib/one-story/request-surface";
import { oneStoryHomePath } from "@/lib/one-story/site";
import { oneStoryFontVariables } from "@/lib/one-story/fonts";
import "@/components/one-story/one-story.css";

export const metadata: Metadata = {
  title: "My Journey",
  robots: { index: false, follow: false },
  description: "ONE STORY personal journey dashboard is not available yet.",
};

export default async function OneStoryJourneyPage() {
  const surface = await getOneStoryRequestSurface();

  return (
    <div className={`one-story-root ${oneStoryFontVariables}`}>
      <div className="one-story-shell os-static-page">
        <header className="os-devotion-header">
          <p className="os-devotion-wordmark">ONE STORY</p>
          <h1 className="os-devotion-title">My Journey</h1>
        </header>
        <p className="os-empty-note" style={{ textAlign: "center", maxWidth: "36rem", margin: "0 auto" }}>
          My Journey — reading progress, bookmarks, and private responses — will arrive with reader
          accounts in a later phase. Design previews are available to administrators today.
        </p>
        <nav className="os-nav" aria-label="Journey navigation">
          <Link href={oneStoryHomePath(surface)}>← ONE STORY home</Link>
        </nav>
      </div>
    </div>
  );
}
