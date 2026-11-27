import type { Metadata } from "next";
import Link from "next/link";
import { isOneStoryReaderAuthEnabled } from "@/lib/one-story/reader-auth/config";
import { getOneStoryRequestSurface } from "@/lib/one-story/request-surface";
import { oneStoryFontVariables } from "@/lib/one-story/fonts";
import { oneStoryHomePath, oneStorySignInHref } from "@/lib/one-story/site";
import { redirect } from "next/navigation";
import "@/components/one-story/one-story.css";

export const metadata: Metadata = {
  title: "Check your email",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function OneStoryCheckEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ email?: string }>;
}) {
  const surface = await getOneStoryRequestSurface();
  if (!isOneStoryReaderAuthEnabled()) {
    redirect(oneStorySignInHref(surface));
  }

  const { email } = await searchParams;

  return (
    <div className={`one-story-root ${oneStoryFontVariables}`}>
      <div className="one-story-shell os-static-page">
        <header className="os-devotion-header">
          <p className="os-devotion-wordmark">ONE STORY</p>
          <h1 className="os-devotion-title">Check your email</h1>
        </header>
        <p
          className="os-empty-note"
          style={{ textAlign: "center", maxWidth: "36rem", margin: "0 auto" }}
        >
          {email
            ? `If ${email} works for ONE STORY, a sign-in link is on its way.`
            : "If that email address works for ONE STORY, a sign-in link is on its way."}
        </p>
        <p
          className="os-empty-note"
          style={{ textAlign: "center", maxWidth: "36rem", margin: "1rem auto 0" }}
        >
          The link expires soon and can be used once. Open it on this device, then confirm to
          enter your personal space. This does not subscribe you to daily emails.
        </p>
        <nav className="os-nav" aria-label="Check email navigation">
          <Link href={oneStorySignInHref(surface)}>← Back to sign in</Link>
          <Link href={oneStoryHomePath(surface)}>ONE STORY home</Link>
        </nav>
      </div>
    </div>
  );
}
