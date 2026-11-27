"use client";

import Link from "next/link";
import { useState } from "react";
import type { OneStorySurface } from "@/lib/one-story/site";
import {
  oneStoryAboutHref,
  oneStoryHomePath,
  oneStoryJourneyHref,
  oneStorySignInHref,
  oneStorySubscribeHref,
} from "@/lib/one-story/site";

export type OneStoryNavItem = {
  id: string;
  label: string;
  href?: string;
  available: boolean;
  note?: string;
};

type Props = {
  surface?: OneStorySurface;
  mode?: "public" | "preview";
  active?: string;
  /** Override nav items (admin preview of future destinations). */
  items?: OneStoryNavItem[];
};

export function defaultOneStoryNavItems(
  surface: OneStorySurface,
  mode: "public" | "preview",
): OneStoryNavItem[] {
  const home = oneStoryHomePath(surface);
  const explore = home;
  const isPreview = mode === "preview";

  return [
    { id: "home", label: "ONE STORY Home", href: home, available: true },
    { id: "explore", label: "Explore the Story", href: explore, available: true },
    {
      id: "journey",
      label: "My Journey",
      href: isPreview ? "/admin/one-story/preview/journey" : oneStoryJourneyHref(surface),
      available: isPreview,
      note: isPreview ? "Preview" : "Coming later",
    },
    {
      id: "subscribe",
      label: "Daily Devotions",
      href: isPreview ? oneStorySubscribeHref(surface) : undefined,
      available: isPreview,
      note: "Coming later",
    },
    {
      id: "about",
      label: "About",
      href: oneStoryAboutHref(surface),
      available: true,
    },
    {
      id: "signin",
      label: "Sign In",
      href: isPreview ? oneStorySignInHref(surface) : undefined,
      available: isPreview,
      note: "Coming later",
    },
  ];
}

export function OneStorySiteHeader({
  surface = "zoam",
  mode = "public",
  active = "home",
  items,
}: Props) {
  const [open, setOpen] = useState(false);
  const nav = items ?? defaultOneStoryNavItems(surface, mode);
  const publicItems = nav.filter((i) => i.available && i.href);
  const homeHref = oneStoryHomePath(surface);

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
            const isActive = active === item.id;
            return (
              <Link
                key={item.id}
                href={item.href}
                className={isActive ? "is-active" : undefined}
                aria-current={isActive ? "page" : undefined}
                onClick={() => setOpen(false)}
              >
                {item.label}
                {item.note && mode === "preview" ? (
                  <span className="os-nav-future"> {item.note}</span>
                ) : null}
              </Link>
            );
          })}
        </nav>
        {/* Ensure at least home+explore exist for a11y when filtering */}
        <span className="sr-only">{publicItems.length} navigation destinations</span>
      </div>
    </header>
  );
}
