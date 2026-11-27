import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { OneStoryReaderVerifyForm } from "@/components/one-story/one-story-reader-verify-form";
import { isOneStoryReaderAuthEnabled } from "@/lib/one-story/reader-auth/config";
import { oneStoryAccountHref } from "@/lib/one-story/reader-auth/paths";
import { oneStoryFontVariables } from "@/lib/one-story/fonts";
import { getOneStoryRequestSurface } from "@/lib/one-story/request-surface";
import { oneStorySignInHref } from "@/lib/one-story/site";
import "@/components/one-story/one-story.css";

export const metadata: Metadata = {
  title: "Confirm sign-in",
  robots: { index: false, follow: false },
  // Keep magic-link tokens out of Referer headers when leaving this page.
  other: {
    referrer: "no-referrer",
  },
};

export const dynamic = "force-dynamic";

export default async function OneStoryVerifyPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const surface = await getOneStoryRequestSurface();
  if (!isOneStoryReaderAuthEnabled()) {
    redirect(oneStorySignInHref(surface));
  }

  const { token } = await searchParams;
  const safeToken = typeof token === "string" ? token : "";

  return (
    <div className={`one-story-root ${oneStoryFontVariables}`}>
      <meta name="referrer" content="no-referrer" />
      <div className="one-story-shell os-static-page">
        <header className="os-devotion-header">
          <p className="os-devotion-wordmark">ONE STORY</p>
          <h1 className="os-devotion-title">Confirm your entry</h1>
        </header>
        {safeToken ? (
          <OneStoryReaderVerifyForm
            token={safeToken}
            accountHref={oneStoryAccountHref(surface)}
            signInHref={oneStorySignInHref(surface)}
          />
        ) : (
          <p className="os-empty-note" style={{ textAlign: "center" }}>
            This sign-in link is invalid or has expired.{" "}
            <Link href={oneStorySignInHref(surface)} className="os-inline-home" referrerPolicy="no-referrer">
              Request a new link
            </Link>
          </p>
        )}
      </div>
    </div>
  );
}
