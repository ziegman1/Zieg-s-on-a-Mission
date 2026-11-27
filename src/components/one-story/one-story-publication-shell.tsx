import { oneStoryFontVariables } from "@/lib/one-story/fonts";
import type { OneStorySurface } from "@/lib/one-story/site";
import {
  OneStorySiteFooter,
} from "@/components/one-story/one-story-site-footer";
import { OneStorySiteHeader } from "@/components/one-story/one-story-site-header";
import type { OneStoryNavItem } from "@/lib/one-story/nav-items";
import "./one-story.css";

type Props = {
  children: React.ReactNode;
  surface?: OneStorySurface;
  mode?: "public" | "preview";
  active?: string;
  navItems?: OneStoryNavItem[];
  /** When true, header shows My Account instead of Sign In. */
  readerSignedIn?: boolean;
  /** Hide site chrome (rare). */
  bare?: boolean;
};

export function OneStoryPublicationShell({
  children,
  surface = "zoam",
  mode = "public",
  active,
  navItems,
  readerSignedIn = false,
  bare = false,
}: Props) {
  if (bare) {
    return (
      <div className={`one-story-publication ${oneStoryFontVariables}`}>{children}</div>
    );
  }

  const subscriptionsPublic =
    mode === "preview" ||
    process.env.NEXT_PUBLIC_ONE_STORY_SUBSCRIPTIONS_ENABLED?.trim() === "1";

  return (
    <div className={`one-story-publication ${oneStoryFontVariables}`}>
      <OneStorySiteHeader
        surface={surface}
        mode={mode}
        // Only pass active when explicitly set — defaulting to "home" blocked pathname inference.
        active={active}
        items={navItems}
        readerSignedIn={readerSignedIn}
      />
      <main className="os-publication-main">{children}</main>
      <OneStorySiteFooter
        surface={surface}
        mode={mode}
        showSubscribe={subscriptionsPublic}
      />
    </div>
  );
}
