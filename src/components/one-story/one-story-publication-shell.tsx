import { oneStoryFontVariables } from "@/lib/one-story/fonts";
import type { OneStorySurface } from "@/lib/one-story/site";
import {
  OneStorySiteFooter,
} from "@/components/one-story/one-story-site-footer";
import {
  OneStorySiteHeader,
  type OneStoryNavItem,
} from "@/components/one-story/one-story-site-header";
import "./one-story.css";

type Props = {
  children: React.ReactNode;
  surface?: OneStorySurface;
  mode?: "public" | "preview";
  active?: string;
  navItems?: OneStoryNavItem[];
  /** Hide site chrome (rare). */
  bare?: boolean;
};

export function OneStoryPublicationShell({
  children,
  surface = "zoam",
  mode = "public",
  active = "home",
  navItems,
  bare = false,
}: Props) {
  if (bare) {
    return (
      <div className={`one-story-publication ${oneStoryFontVariables}`}>{children}</div>
    );
  }

  return (
    <div className={`one-story-publication ${oneStoryFontVariables}`}>
      <OneStorySiteHeader
        surface={surface}
        mode={mode}
        active={active}
        items={navItems}
      />
      <main className="os-publication-main">{children}</main>
      <OneStorySiteFooter surface={surface} showFutureLinks={mode === "preview"} />
    </div>
  );
}
