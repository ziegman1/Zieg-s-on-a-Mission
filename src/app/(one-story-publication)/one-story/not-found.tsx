import Link from "next/link";
import { oneStoryFontVariables } from "@/lib/one-story/fonts";
import "@/components/one-story/one-story.css";

export default function OneStoryNotFound() {
  return (
    <div className={`one-story-root ${oneStoryFontVariables}`}>
      <div className="one-story-shell os-static-page" style={{ textAlign: "center" }}>
        <p className="os-devotion-wordmark">ONE STORY</p>
        <h1 className="os-devotion-title">Page not found</h1>
        <p className="os-empty-note">
          This page is not part of the ONE STORY publication, or the devotion has not been
          published.
        </p>
        <nav className="os-nav" style={{ justifyContent: "center" }}>
          <Link href="/one-story">ONE STORY home</Link>
        </nav>
      </div>
    </div>
  );
}
