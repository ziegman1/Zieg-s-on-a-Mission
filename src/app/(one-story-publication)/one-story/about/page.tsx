import type { Metadata } from "next";
import Link from "next/link";
import { getOneStoryRequestSurface } from "@/lib/one-story/request-surface";
import {
  getOneStorySeoOrigin,
  getZoamPublicOrigin,
  oneStoryAboutHref,
  oneStoryEngagingHref,
  oneStoryHomePath,
} from "@/lib/one-story/site";
import { oneStoryFontVariables } from "@/lib/one-story/fonts";
import { OneStoryEngageInvite } from "@/components/one-story/one-story-engage-invite";
import "@/components/one-story/one-story.css";

export async function generateMetadata(): Promise<Metadata> {
  const origin = getOneStorySeoOrigin();
  const canonical = origin
    ? `${origin}/about`
    : `${getZoamPublicOrigin()}${oneStoryAboutHref("zoam")}`;
  return {
    title: "About",
    description:
      "About ONE STORY — a publication of Zieg's on a Mission exploring Scripture through music and daily devotion.",
    alternates: { canonical },
    openGraph: {
      title: "About | ONE STORY",
      description:
        "About ONE STORY — a publication of Zieg's on a Mission exploring Scripture through music and daily devotion.",
      url: canonical,
      siteName: "ONE STORY",
      type: "website",
    },
  };
}

export default async function OneStoryAboutPage() {
  const surface = await getOneStoryRequestSurface();
  const zoam = getZoamPublicOrigin();

  return (
    <div className={`one-story-root ${oneStoryFontVariables}`}>
      <div className="one-story-shell os-static-page">
        <header className="os-devotion-header">
          <p className="os-devotion-wordmark">ONE STORY</p>
          <h1 className="os-devotion-title">About</h1>
        </header>
        <div className="os-intro" style={{ maxWidth: "40rem", margin: "0 auto" }}>
          <p>
            ONE STORY is a publication of{" "}
            <a href={zoam} rel="noopener noreferrer">
              Zieg&apos;s on a Mission
            </a>
            . Through original music and daily devotionals, it invites readers into the unfolding
            narrative of Scripture — beginning before the foundations of the world.
          </p>
          <p>
            Published devotionals are freely available to read. Personal accounts, journaling, and
            daily email delivery are planned for later phases and are not required to begin.
          </p>
          <p className="os-empty-note">
            Extended about copy and contact details await owner approval.
          </p>
        </div>
        <OneStoryEngageInvite guideHref={oneStoryEngagingHref(surface)} />
        <nav className="os-nav" aria-label="About navigation">
          <Link href={oneStoryHomePath(surface)}>← ONE STORY home</Link>
        </nav>
      </div>
    </div>
  );
}
