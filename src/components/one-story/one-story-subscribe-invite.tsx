import Link from "next/link";
import type { OneStorySurface } from "@/lib/one-story/site";
import { oneStorySubscribeHref } from "@/lib/one-story/site";

export const ONE_STORY_SUBSCRIBE_HEADING = "One Story. One Day at a Time.";
export const ONE_STORY_SUBSCRIBE_BODY =
  "Journey through the biblical narrative with a free daily devotion delivered directly to your inbox. Begin with Day 001, regardless of when you subscribe.";
export const ONE_STORY_SUBSCRIBE_CTA = "Begin My Daily Journey";

type Props = {
  surface?: OneStorySurface;
  /** Visual density for page context. */
  variant?: "prominent" | "inline";
  /** Override heading element for document outline. */
  headingLevel?: "h2" | "h3";
  className?: string;
};

/** Shared public subscription invitation — always links to the subscribe page. */
export function OneStorySubscribeInvite({
  surface = "zoam",
  variant = "prominent",
  headingLevel = "h2",
  className,
}: Props) {
  const Heading = headingLevel;
  const href = oneStorySubscribeHref(surface);
  const rootClass = [
    "os-subscribe-invite",
    variant === "inline" ? "os-subscribe-invite-inline" : null,
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <aside className={rootClass} aria-labelledby="os-subscribe-invite-heading">
      <Heading id="os-subscribe-invite-heading" className="os-subscribe-invite-heading">
        {ONE_STORY_SUBSCRIBE_HEADING}
      </Heading>
      <p className="os-subscribe-invite-body">{ONE_STORY_SUBSCRIBE_BODY}</p>
      <p className="os-subscribe-invite-actions">
        <Link href={href} className="os-cta os-subscribe-invite-cta">
          {ONE_STORY_SUBSCRIBE_CTA}
        </Link>
      </p>
      <p className="os-subscribe-invite-note">No reader account required.</p>
    </aside>
  );
}

export function isOneStorySubscribeNavEnabled(): boolean {
  return process.env.NEXT_PUBLIC_ONE_STORY_SUBSCRIPTIONS_ENABLED?.trim() === "1";
}
