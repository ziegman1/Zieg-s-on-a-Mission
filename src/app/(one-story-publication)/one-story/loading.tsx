import { oneStoryFontVariables } from "@/lib/one-story/fonts";
import "@/components/one-story/one-story.css";

export default function OneStoryLoading() {
  return (
    <div className={`one-story-root ${oneStoryFontVariables}`}>
      <div className="one-story-shell os-static-page" style={{ textAlign: "center" }}>
        <p className="os-devotion-wordmark">ONE STORY</p>
        <p className="os-empty-note">Loading…</p>
      </div>
    </div>
  );
}
