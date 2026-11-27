import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireAdminSession } from "@/lib/admin-auth";
import { OneStoryPreviewBanner } from "@/components/one-story/one-story-preview-banner";
import { OneStoryDeliveryPreviewClient } from "@/components/one-story/one-story-delivery-preview-client";
import { oneStoryFontVariables } from "@/lib/one-story/fonts";
import {
  seedDeliveryPreviewScenario,
  type DeliveryPreviewScenario,
} from "@/lib/one-story/delivery/preview-seed";
import { getDeliveryDashboardSnapshot } from "@/lib/one-story/delivery/dashboard";
import "@/components/one-story/one-story.css";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "Delivery preview (admin)",
  robots: { index: false, follow: false, nocache: true },
};

const SCENARIOS: Array<{ id: DeliveryPreviewScenario; label: string }> = [
  { id: "day001", label: "Day 001" },
  { id: "multi-position", label: "Multi position" },
  { id: "morning-run", label: "Morning run" },
  { id: "duplicate-run", label: "Duplicate invocation" },
  { id: "rate-limit", label: "Rate limit" },
  { id: "temporary-failure", label: "Temporary failure" },
  { id: "permanent-bounce", label: "Permanent bounce" },
  { id: "spam-complaint", label: "Spam complaint" },
  { id: "ambiguous", label: "Ambiguous send" },
  { id: "expired-lease", label: "Expired lease" },
  { id: "paused", label: "Paused" },
  { id: "unsub-during", label: "Unsubscribed" },
  { id: "waiting", label: "Waiting for content" },
  { id: "new-content", label: "Newly published" },
  { id: "missed-run", label: "Missed run" },
  { id: "dst", label: "DST / missed" },
];

export default async function OneStoryDeliveryPreviewPage({
  searchParams,
}: {
  searchParams: Promise<{ scenario?: string }>;
}) {
  const session = await requireAdminSession();
  if (!session) redirect("/admin/login");

  const { scenario: raw } = await searchParams;
  const scenario = (SCENARIOS.some((s) => s.id === raw) ? raw : "day001") as DeliveryPreviewScenario;
  const seed = seedDeliveryPreviewScenario(scenario);
  const snapshot = await getDeliveryDashboardSnapshot({
    forceMock: true,
    maxPublishedDay: seed.maxPublishedDay,
  });

  return (
    <div className={`one-story-root ${oneStoryFontVariables}`}>
      <OneStoryPreviewBanner />
      <div className="one-story-shell os-static-page">
        <header className="os-devotion-header">
          <p className="os-devotion-wordmark">ONE STORY</p>
          <h1 className="os-devotion-title">Delivery engine preview</h1>
        </header>
        <p className="os-sample-banner">
          Admin preview · fictional subscribers · mock persistence · mock email · no production
          cursor advances
        </p>
        <p className="os-empty-note" style={{ textAlign: "center", marginBottom: "1rem" }}>
          {seed.note}
        </p>
        <nav
          aria-label="Delivery scenarios"
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "0.5rem 0.85rem",
            marginBottom: "1.5rem",
            justifyContent: "center",
          }}
        >
          {SCENARIOS.map((s) => (
            <Link
              key={s.id}
              href={`/admin/one-story/preview/delivery?scenario=${s.id}`}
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

        <OneStoryDeliveryPreviewClient
          scenario={scenario}
          initialSnapshot={snapshot}
        />

        <nav className="os-nav" style={{ marginTop: "2rem" }}>
          <Link href="/admin/one-story/delivery">← Delivery admin</Link>
          {" · "}
          <Link href="/admin/one-story/preview">Preview home</Link>
        </nav>
      </div>
    </div>
  );
}
