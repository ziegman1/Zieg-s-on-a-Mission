"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { OneStorySurface } from "@/lib/one-story/site";
import { oneStoryHomePath } from "@/lib/one-story/site";
import {
  defaultOneStoryNavItems,
  inferOneStoryActiveNavId,
  type OneStoryNavItem,
} from "@/lib/one-story/nav-items";

export type { OneStoryNavItem };
export { defaultOneStoryNavItems };

type Props = {
  surface?: OneStorySurface;
  mode?: "public" | "preview";
  /** Optional override; when omitted, active item is inferred from the pathname. */
  active?: string;
  /** Override nav items (admin preview of future destinations). */
  items?: OneStoryNavItem[];
  /** When true, nav shows My Account instead of Sign In. */
  readerSignedIn?: boolean;
};

export function OneStorySiteHeader({
  surface = "zoam",
  mode = "public",
  active,
  items,
  readerSignedIn = false,
}: Props) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const nav = items ?? defaultOneStoryNavItems(surface, mode, { readerSignedIn });
  const publicItems = nav.filter((i) => i.available && i.href);
  const homeHref = oneStoryHomePath(surface);
  const activeId = active ?? inferOneStoryActiveNavId(pathname);

  // Close mobile menu after navigation — do not hide the menu mid-click via Link onClick.
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  return (
    <header className="os-site-header">
      <div className="os-site-header-inner">
        <Link href={homeHref} className="os-site-wordmark">
          ONE STORY
        </Link>
        <button
          type="button"
          className="os-site-menu-toggle"
          aria-expanded={open}
          aria-controls="os-site-nav"
          onClick={() => setOpen((v) => !v)}
        >
          {open ? "Close" : "Menu"}
        </button>
        <nav
          id="os-site-nav"
          className={`os-site-nav${open ? " is-open" : ""}`}
          aria-label="ONE STORY"
        >
          {nav.map((item) => {
            if (!item.available || !item.href) {
              if (mode !== "preview") return null;
              return (
                <span key={item.id} className="os-nav-disabled">
                  {item.label}{" "}
                  {item.note ? <span className="os-nav-future">{item.note}</span> : null}
                </span>
              );
            }
            const isActive = activeId === item.id;
            const href = item.href;
            const className = [
              isActive ? "is-active" : null,
              item.emphasis === "gold-cta" ? "os-nav-subscribe-cta" : null,
            ]
              .filter(Boolean)
              .join(" ");
            return (
              <Link
                key={item.id}
                href={href}
                className={className || undefined}
                aria-current={isActive ? "page" : undefined}
                onClick={(e) => {
                  // Ensure client navigation even when soft Link activation is flaky
                  // (observed in some embedded browser hosts). Keep default Link behavior
                  // for modifier-clicks / new-tab.
                  if (
                    e.defaultPrevented ||
                    e.button !== 0 ||
                    e.metaKey ||
                    e.ctrlKey ||
                    e.shiftKey ||
                    e.altKey
                  ) {
                    return;
                  }
                  e.preventDefault();
                  setOpen(false);
                  if (href !== pathname) {
                    router.push(href);
                  }
                }}
              >
                {item.label}
                {item.note && mode === "preview" ? (
                  <span className="os-nav-future"> {item.note}</span>
                ) : null}
              </Link>
            );
          })}
        </nav>
        <span className="sr-only">{publicItems.length} navigation destinations</span>
      </div>
    </header>
  );
}
