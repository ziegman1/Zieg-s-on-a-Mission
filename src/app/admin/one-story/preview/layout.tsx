import { OneStoryPublicationShell } from "@/components/one-story/one-story-publication-shell";

/**
 * Authenticated preview of the standalone ONE STORY publication chrome
 * (no ZOAM storefront header/footer) without requiring a purchased domain.
 */
export default function OneStoryAdminPreviewLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <OneStoryPublicationShell surface="zoam" mode="preview" active="home">
      {children}
    </OneStoryPublicationShell>
  );
}
