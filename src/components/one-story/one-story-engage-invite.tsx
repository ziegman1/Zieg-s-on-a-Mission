import Link from "next/link";
import { ONE_STORY_ENGAGE_GUIDE } from "@/lib/one-story/engaging-with-the-story";

type Props = {
  guideHref: string;
  /** Optional heading level for page structure. */
  headingLevel?: "h2" | "h3";
};

/**
 * Soft invitation block for homepage / About — not a competing primary CTA.
 */
export function OneStoryEngageInvite({ guideHref, headingLevel = "h2" }: Props) {
  const { homepage } = ONE_STORY_ENGAGE_GUIDE;
  const Heading = headingLevel;

  return (
    <section className="os-engage-invite" aria-labelledby="os-engage-invite-heading">
      <Heading id="os-engage-invite-heading" className="os-section-heading">
        {homepage.heading}
      </Heading>
      <p className="os-engage-invite-body">{homepage.body}</p>
      <p className="os-engage-invite-link">
        <Link href={guideHref} className="os-inline-home">
          {homepage.linkLabel}
        </Link>
      </p>
    </section>
  );
}
