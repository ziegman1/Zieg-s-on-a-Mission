"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { OneStoryAgeGate } from "./one-story-age-gate";

type Props = {
  needsAgeEligibility: boolean;
  children: React.ReactNode;
};

/**
 * Wraps signed-in personal surfaces. Existing readers without recorded eligibility
 * must confirm once before continuing; public reading is unaffected.
 */
export function OneStoryAgeGateShell({ needsAgeEligibility, children }: Props) {
  const router = useRouter();
  const [blocked, setBlocked] = useState(needsAgeEligibility);

  if (blocked) {
    return (
      <OneStoryAgeGate
        onConfirmed={() => {
          setBlocked(false);
          router.refresh();
        }}
      />
    );
  }

  return <>{children}</>;
}
