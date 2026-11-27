import type { Metadata } from "next";
import Link from "next/link";
import { getOneStoryRequestSurface } from "@/lib/one-story/request-surface";
import {
  getOneStorySeoOrigin,
  getZoamPublicOrigin,
  oneStoryHomePath,
  oneStoryPrivacyHref,
} from "@/lib/one-story/site";
import { oneStoryFontVariables } from "@/lib/one-story/fonts";
import "@/components/one-story/one-story.css";

export async function generateMetadata(): Promise<Metadata> {
  const origin = getOneStorySeoOrigin();
  const canonical = origin
    ? `${origin}/privacy`
    : `${getZoamPublicOrigin()}${oneStoryPrivacyHref("zoam")}`;
  return {
    title: "Privacy",
    description: "Privacy information for the ONE STORY publication.",
    alternates: { canonical },
    openGraph: {
      title: "Privacy | ONE STORY",
      description: "Privacy information for the ONE STORY publication.",
      url: canonical,
      siteName: "ONE STORY",
      type: "website",
    },
  };
}

export default async function OneStoryPrivacyPage() {
  const surface = await getOneStoryRequestSurface();
  const zoamPrivacy = `${getZoamPublicOrigin()}/privacy`;

  return (
    <div className={`one-story-root ${oneStoryFontVariables}`}>
      <div className="one-story-shell os-static-page">
        <header className="os-devotion-header">
          <p className="os-devotion-wordmark">ONE STORY</p>
          <h1 className="os-devotion-title">Privacy</h1>
        </header>
        <div className="os-intro" style={{ maxWidth: "40rem", margin: "0 auto" }}>
          <p>
            ONE STORY is a publication of Zieg&apos;s on a Mission. Until a dedicated ONE STORY
            privacy statement is approved, please refer to the ministry privacy policy for general
            site practices.
          </p>
          <p>
            <a href={zoamPrivacy} rel="noopener noreferrer">
              View the Zieg&apos;s on a Mission privacy policy
            </a>
          </p>
          <p className="os-empty-note">
            A publication-specific privacy page (including future account and journal handling) will
            be published here after owner and legal review. No invented policies are stated on this
            page.
          </p>
        </div>
        <nav className="os-nav" aria-label="Privacy navigation">
          <Link href={oneStoryHomePath(surface)}>← ONE STORY home</Link>
        </nav>
      </div>
    </div>
  );
}
