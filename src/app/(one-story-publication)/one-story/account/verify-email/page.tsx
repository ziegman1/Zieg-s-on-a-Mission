import type { Metadata } from "next";
import Link from "next/link";
import { confirmReaderEmailChange } from "@/lib/one-story/account/email-change";
import { isOneStoryAccountManagementEnabled } from "@/lib/one-story/account/config";
import { oneStoryFontVariables } from "@/lib/one-story/fonts";
import { getOneStoryRequestSurface } from "@/lib/one-story/request-surface";
import {
  oneStoryAccountHref,
  oneStoryHomePath,
  oneStorySignInHref,
} from "@/lib/one-story/site";
import "@/components/one-story/one-story.css";

export const metadata: Metadata = {
  title: "Verify email",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function OneStoryVerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const surface = await getOneStoryRequestSurface();
  const { token } = await searchParams;

  if (!isOneStoryAccountManagementEnabled()) {
    return (
      <div className={`one-story-root ${oneStoryFontVariables}`}>
        <div className="one-story-shell os-static-page">
          <header className="os-devotion-header">
            <p className="os-devotion-wordmark">ONE STORY</p>
            <h1 className="os-devotion-title">Email change</h1>
          </header>
          <p className="os-empty-note" style={{ textAlign: "center" }}>
            Account management is not available yet.
          </p>
          <nav className="os-nav">
            <Link href={oneStoryHomePath(surface)}>← ONE STORY home</Link>
          </nav>
        </div>
      </div>
    );
  }

  if (!token?.trim()) {
    return (
      <div className={`one-story-root ${oneStoryFontVariables}`}>
        <div className="one-story-shell os-static-page">
          <header className="os-devotion-header">
            <p className="os-devotion-wordmark">ONE STORY</p>
            <h1 className="os-devotion-title">Email change</h1>
          </header>
          <p className="os-empty-note" style={{ textAlign: "center" }}>
            This verification link is missing or incomplete.
          </p>
          <p style={{ textAlign: "center", marginTop: "1.5rem" }}>
            <Link href={oneStorySignInHref(surface)} className="os-cta">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    );
  }

  const result = await confirmReaderEmailChange({ token: token.trim() });

  return (
    <div className={`one-story-root ${oneStoryFontVariables}`}>
      <div className="one-story-shell os-static-page">
        <header className="os-devotion-header">
          <p className="os-devotion-wordmark">ONE STORY</p>
          <h1 className="os-devotion-title">
            {result.ok ? "Email updated" : "Unable to verify"}
          </h1>
        </header>
        <div style={{ maxWidth: "36rem", margin: "0 auto", textAlign: "center" }}>
          {result.ok ? (
            <>
              <p>
                Your ONE STORY reader email is now{" "}
                <strong style={{ fontWeight: 600 }}>{result.email}</strong>.
              </p>
              <p className="os-empty-note" style={{ marginTop: "1rem" }}>
                Your previous address was notified. This change does not affect any
                Zieg&apos;s on a Mission community or commerce account.
              </p>
              <p style={{ marginTop: "1.5rem" }}>
                <Link href={oneStoryAccountHref(surface)} className="os-cta">
                  Open My Account
                </Link>
              </p>
            </>
          ) : (
            <>
              <p className="os-empty-note">{result.error}</p>
              <p style={{ marginTop: "1.5rem" }}>
                <Link href={oneStoryAccountHref(surface)} className="os-cta">
                  Return to My Account
                </Link>
              </p>
            </>
          )}
        </div>
        <nav className="os-nav" aria-label="Email verification navigation">
          <Link href={oneStoryHomePath(surface)}>← ONE STORY home</Link>
        </nav>
      </div>
    </div>
  );
}
