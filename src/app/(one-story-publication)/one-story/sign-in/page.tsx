import type { Metadata } from "next";
import Link from "next/link";
import { OneStoryReaderAuthNav } from "@/components/one-story/one-story-reader-auth-nav";
import { OneStoryReaderSignInForm } from "@/components/one-story/one-story-reader-sign-in-form";
import { authorizeOneStoryOwnerTesting } from "@/lib/one-story/owner-testing/authorize";
import { getAuthorizedOneStoryReader } from "@/lib/one-story/reader-auth/authorize";
import { isOneStoryReaderAuthEnabled } from "@/lib/one-story/reader-auth/config";
import { oneStorySignInCheckEmailHref } from "@/lib/one-story/reader-auth/paths";
import { resolveOneStoryPostAuthHref } from "@/lib/one-story/reader-auth/post-auth-redirect";
import { getOneStoryRequestSurface } from "@/lib/one-story/request-surface";
import { oneStoryHomePath } from "@/lib/one-story/site";
import { oneStoryFontVariables } from "@/lib/one-story/fonts";
import "@/components/one-story/one-story.css";

export const metadata: Metadata = {
  title: "Sign In",
  robots: { index: false, follow: false },
  description: "Enter your personal ONE STORY space with a secure email link.",
};

export const dynamic = "force-dynamic";

export default async function OneStorySignInPage() {
  const surface = await getOneStoryRequestSurface();
  const enabled = isOneStoryReaderAuthEnabled();
  const reader = enabled ? await getAuthorizedOneStoryReader() : null;
  const ownerAuthz = reader ? authorizeOneStoryOwnerTesting(reader) : { ok: false as const };
  const continueHref = resolveOneStoryPostAuthHref(surface);

  return (
    <div className={`one-story-root ${oneStoryFontVariables}`}>
      <div className="one-story-shell os-static-page">
        <header className="os-devotion-header">
          <p className="os-devotion-wordmark">ONE STORY</p>
          <h1 className="os-devotion-title">Enter your journey</h1>
        </header>

        {!enabled ? (
          <div style={{ textAlign: "center", maxWidth: "36rem", margin: "0 auto" }}>
            <p className="os-empty-note">
              A free, optional reader space is being prepared — a quiet place for personal
              progress and private responses in a later phase.
            </p>
            <p className="os-empty-note" style={{ marginTop: "1rem" }}>
              Scripture and published devotionals remain freely readable without an account.
              Creating an account will never subscribe you to daily emails.
            </p>
          </div>
        ) : reader ? (
          <div style={{ textAlign: "center", maxWidth: "36rem", margin: "0 auto" }}>
            <OneStoryReaderAuthNav
              surface={surface}
              email={reader.email}
              showOwnerTestingHub={ownerAuthz.ok}
            />
            <p style={{ marginTop: "1.25rem" }}>
              <Link href={continueHref} className="os-cta">
                Continue
              </Link>
            </p>
          </div>
        ) : (
          <>
            <p
              className="os-empty-note"
              style={{ textAlign: "center", maxWidth: "36rem", margin: "0 auto 1.5rem" }}
            >
              Reader accounts are free and optional. We will email you a one-time link — no
              password. Published devotionals stay open without signing in, and creating an
              account does not subscribe you to daily emails. Personal journaling and progress
              features are forthcoming.
            </p>
            <OneStoryReaderSignInForm checkEmailHref={oneStorySignInCheckEmailHref(surface)} />
          </>
        )}

        <nav className="os-nav" aria-label="Sign-in navigation">
          <Link href={oneStoryHomePath(surface)}>← ONE STORY home</Link>
        </nav>
      </div>
    </div>
  );
}
