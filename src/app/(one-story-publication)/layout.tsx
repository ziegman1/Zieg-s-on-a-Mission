import type { Metadata } from "next";
import { OneStoryPublicationShell } from "@/components/one-story/one-story-publication-shell";
import { getAuthorizedOneStoryReader } from "@/lib/one-story/reader-auth/authorize";
import { isOneStoryReaderAuthEnabled } from "@/lib/one-story/reader-auth/config";
import { getOneStoryRequestSurface } from "@/lib/one-story/request-surface";
import {
  getOneStoryDefaultOgImageUrl,
  getOneStorySeoOrigin,
  getZoamPublicOrigin,
} from "@/lib/one-story/site";

const DESCRIPTION =
  "A biblical journey through Scripture — original music and daily devotionals exploring the one unfolding story of God.";

export async function generateMetadata(): Promise<Metadata> {
  const seoOrigin = getOneStorySeoOrigin();
  const base = new URL(seoOrigin ?? getZoamPublicOrigin());
  const ogImage = getOneStoryDefaultOgImageUrl();

  return {
    title: {
      default: "ONE STORY",
      template: "%s | ONE STORY",
    },
    description: DESCRIPTION,
    metadataBase: base,
    applicationName: "ONE STORY",
    authors: [{ name: "Zieg's on a Mission" }],
    openGraph: {
      title: "ONE STORY",
      description: DESCRIPTION,
      // Page-level generateMetadata must set openGraph.url (avoid forcing home on all routes).
      siteName: "ONE STORY",
      type: "website",
      locale: "en_US",
      ...(ogImage ? { images: [{ url: ogImage }] } : {}),
    },
    twitter: {
      card: "summary_large_image",
      title: "ONE STORY",
      description: DESCRIPTION,
      ...(ogImage ? { images: [ogImage] } : {}),
    },
    robots: {
      index: true,
      follow: true,
    },
    icons: {
      icon: [
        { url: "/favicon.ico", sizes: "any" },
        { url: "/icon.png", type: "image/png", sizes: "32x32" },
      ],
      apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
    },
  };
}

export default async function OneStoryPublicationLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const surface = await getOneStoryRequestSurface();
  const reader =
    isOneStoryReaderAuthEnabled()
      ? await getAuthorizedOneStoryReader().catch(() => null)
      : null;

  return (
    <OneStoryPublicationShell
      surface={surface}
      mode="public"
      readerSignedIn={Boolean(reader)}
    >
      {children}
    </OneStoryPublicationShell>
  );
}
