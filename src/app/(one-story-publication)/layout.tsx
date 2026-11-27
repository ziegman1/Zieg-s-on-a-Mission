import type { Metadata } from "next";
import { OneStoryPublicationShell } from "@/components/one-story/one-story-publication-shell";
import { getOneStoryRequestSurface } from "@/lib/one-story/request-surface";
import {
  absoluteOneStoryCanonicalHomeUrl,
  getOneStorySeoOrigin,
  getZoamPublicOrigin,
} from "@/lib/one-story/site";

const DESCRIPTION =
  "A biblical journey through Scripture — original music and daily devotionals exploring the one unfolding story of God.";

export async function generateMetadata(): Promise<Metadata> {
  const seoOrigin = getOneStorySeoOrigin();
  const base = new URL(seoOrigin ?? getZoamPublicOrigin());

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
      url: absoluteOneStoryCanonicalHomeUrl(),
      siteName: "ONE STORY",
      type: "website",
      locale: "en_US",
    },
    twitter: {
      card: "summary_large_image",
      title: "ONE STORY",
      description: DESCRIPTION,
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
    alternates: {
      canonical: absoluteOneStoryCanonicalHomeUrl(),
    },
  };
}

export default async function OneStoryPublicationLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const surface = await getOneStoryRequestSurface();

  return (
    <OneStoryPublicationShell surface={surface} mode="public">
      {children}
    </OneStoryPublicationShell>
  );
}
