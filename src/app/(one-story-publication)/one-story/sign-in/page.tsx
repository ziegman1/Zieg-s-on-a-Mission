import type { Metadata } from "next";
import Link from "next/link";
import { getOneStoryRequestSurface } from "@/lib/one-story/request-surface";
import { oneStoryHomePath } from "@/lib/one-story/site";
import { oneStoryFontVariables } from "@/lib/one-story/fonts";
import "@/components/one-story/one-story.css";

export const metadata: Metadata = {
  title: "Sign In",
  robots: { index: false, follow: false },
  description: "ONE STORY reader sign-in is not available yet.",
};

export default async function OneStorySignInPage() {
  const surface = await getOneStoryRequestSurface();

  return (
    <div className={`one-story-root ${oneStoryFontVariables}`}>
      <div className="one-story-shell os-static-page">
        <header className="os-devotion-header">
          <p className="os-devotion-wordmark">ONE STORY</p>
          <h1 className="os-devotion-title">Sign In</h1>
        </header>
        <p className="os-empty-note" style={{ textAlign: "center", maxWidth: "36rem", margin: "0 auto" }}>
          Personal accounts will invite readers to preserve a private journey — journaling and
          progress — in a later phase. Scripture and published devotionals remain freely readable
          without signing in.
        </p>
        <nav className="os-nav" aria-label="Sign-in navigation">
          <Link href={oneStoryHomePath(surface)}>← ONE STORY home</Link>
        </nav>
      </div>
    </div>
  );
}
