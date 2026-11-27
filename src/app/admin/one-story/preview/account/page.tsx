import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireAdminSession } from "@/lib/admin-auth";
import { OneStoryAccountPanel } from "@/components/one-story/one-story-account-panel";
import { OneStoryPreviewBanner } from "@/components/one-story/one-story-preview-banner";
import {
  ACCOUNT_PREVIEW_CATALOG,
  ACCOUNT_PREVIEW_READER_ID,
  ACCOUNT_PREVIEW_SESSION_ID,
  seedAccountPreviewScenario,
  type AccountPreviewScenario,
} from "@/lib/one-story/account/preview-seed";
import { getReaderProfile } from "@/lib/one-story/account/profile";
import { listReaderSessions } from "@/lib/one-story/account/sessions";
import { oneStoryFontVariables } from "@/lib/one-story/fonts";
import "@/components/one-story/one-story.css";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "MY ACCOUNT preview (admin)",
  robots: { index: false, follow: false, nocache: true },
};

const SCENARIOS: Array<{ id: AccountPreviewScenario; label: string }> = [
  { id: "default", label: "Default" },
  { id: "empty", label: "Empty journal" },
  { id: "large", label: "Large journal" },
  { id: "export-failure", label: "Export failure" },
  { id: "expired-session", label: "Expired fresh-auth" },
];

export default async function OneStoryAccountPreviewPage({
  searchParams,
}: {
  searchParams: Promise<{ scenario?: string }>;
}) {
  const session = await requireAdminSession();
  if (!session) redirect("/admin/login");

  const { scenario: raw } = await searchParams;
  const scenario = (SCENARIOS.some((s) => s.id === raw) ? raw : "default") as AccountPreviewScenario;
  seedAccountPreviewScenario(scenario);

  const profile = await getReaderProfile({
    readerId: ACCOUNT_PREVIEW_READER_ID,
    forceMock: true,
  });
  const sessions = await listReaderSessions({
    readerId: ACCOUNT_PREVIEW_READER_ID,
    currentSessionId: ACCOUNT_PREVIEW_SESSION_ID,
    forceMock: true,
  });

  const partMap = new Map<string, string>();
  for (const d of ACCOUNT_PREVIEW_CATALOG) {
    if (!partMap.has(d.partId)) {
      partMap.set(d.partId, `Part ${d.partNumber}: ${d.partTitle}`);
    }
  }
  const parts = [...partMap.entries()].map(([id, label]) => ({ id, label }));

  return (
    <div className={`one-story-root ${oneStoryFontVariables}`}>
      <OneStoryPreviewBanner />
      <div style={{ maxWidth: "40rem", margin: "0 auto", padding: "1rem 1.25rem 0" }}>
        <p className="os-empty-note" style={{ marginBottom: "0.75rem" }}>
          Scenario:
        </p>
        <nav aria-label="Account preview scenarios" style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem 0.85rem", marginBottom: "1rem" }}>
          {SCENARIOS.map((s) => (
            <Link
              key={s.id}
              href={`/admin/one-story/preview/account?scenario=${s.id}`}
              style={{
                fontFamily: "var(--font-os-inter), Inter, system-ui, sans-serif",
                fontSize: "0.85rem",
                textDecoration: scenario === s.id ? "underline" : "none",
                color: scenario === s.id ? "#763B35" : "#8D9398",
              }}
            >
              {s.label}
            </Link>
          ))}
        </nav>
        {scenario === "export-failure" ? (
          <p className="os-sample-banner">
            Export failure scenario: journal export POST returns a simulated 500. Other actions use
            default seed data.
          </p>
        ) : null}
      </div>
      <OneStoryAccountPanel
        email={profile?.email ?? "reader.preview@example.local"}
        displayName={profile?.name ?? null}
        createdAt={profile?.createdAt ?? new Date().toISOString()}
        sessions={sessions}
        parts={parts}
        journeyHref="/admin/one-story/preview/journey"
        signInHref="/admin/login"
        privacyHref="/one-story/privacy"
        previewMode
        previewScenario={scenario}
        initialMessage={
          scenario === "expired-session"
            ? "Fresh-auth window expired — sensitive exports and deletion should require re-verification."
            : null
        }
      />
      <nav
        className="os-nav"
        aria-label="Preview navigation"
        style={{ maxWidth: "40rem", margin: "0 auto", padding: "0 1.25rem 3rem" }}
      >
        <Link href="/admin/one-story/preview">← ONE STORY admin preview</Link>
      </nav>
    </div>
  );
}
