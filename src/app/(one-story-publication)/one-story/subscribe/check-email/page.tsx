import type { Metadata } from "next";
import Link from "next/link";
import { oneStoryFontVariables } from "@/lib/one-story/fonts";
import { getOneStoryRequestSurface } from "@/lib/one-story/request-surface";
import { oneStoryHomePath, oneStorySubscribeHref } from "@/lib/one-story/site";
import "@/components/one-story/one-story.css";

export const metadata: Metadata = {
  title: "Check your email",
  robots: { index: false, follow: false },
};

export default async function OneStorySubscribeCheckEmailPage() {
  const surface = await getOneStoryRequestSurface();

  return (
    <div className={`one-story-root ${oneStoryFontVariables}`}>
      <div className="one-story-shell os-static-page">
        <header className="os-devotion-header">
          <p className="os-devotion-wordmark">ONE STORY</p>
          <h1 className="os-devotion-title">Check your email</h1>
        </header>
        <div style={{ maxWidth: "36rem", margin: "0 auto", textAlign: "center" }}>
          <p>
            If that address can receive ONE STORY, a confirmation link is on its way. Open the link
            and choose Confirm — simply viewing the message will not activate your subscription.
          </p>
          <p className="os-empty-note" style={{ marginTop: "1rem" }}>
            Didn&apos;t receive it? Wait a few minutes, check spam, then{" "}
            <Link href={oneStorySubscribeHref(surface)}>request again</Link>. We limit how often
            confirmation emails are sent.
          </p>
        </div>
        <nav className="os-nav">
          <Link href={oneStoryHomePath(surface)}>← ONE STORY home</Link>
        </nav>
      </div>
    </div>
  );
}
