import "server-only";

import {
  easternCalendarDateKey,
  nextEasternFiveAm,
} from "@/lib/one-story/subscriptions/delivery";

export { easternCalendarDateKey, nextEasternFiveAm };

const TZ = "America/New_York";

/** Parts of an instant in America/New_York. */
export function easternParts(when: Date): {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
} {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "numeric",
    minute: "numeric",
    hour12: false,
  }).formatToParts(when);
  const get = (type: string) =>
    Number(parts.find((p) => p.type === type)?.value ?? "0");
  let hour = get("hour");
  if (hour === 24) hour = 0;
  return {
    year: get("year"),
    month: get("month"),
    day: get("day"),
    hour,
    minute: get("minute"),
  };
}

export function isAtOrAfterEasternFiveAm(when: Date): boolean {
  const p = easternParts(when);
  return p.hour > 5 || (p.hour === 5 && p.minute >= 0);
}

/**
 * Day 001 may send promptly after confirmation when delivery is enabled.
 * Subsequent days require nextEligibleAt (set to next Eastern 5:00 AM after Day 001)
 * and never share an Eastern calendar day with a prior accepted send.
 */
export function isEligibleBySchedule(input: {
  dayNumber: number;
  now: Date;
  lastDeliveredAt: Date | null;
  nextEligibleAt: Date | null;
}): { ok: true } | { ok: false; reason: string } {
  if (input.nextEligibleAt && input.nextEligibleAt.getTime() > input.now.getTime()) {
    return { ok: false, reason: "before_next_eligible" };
  }

  if (input.lastDeliveredAt) {
    const lastKey = easternCalendarDateKey(input.lastDeliveredAt);
    const nowKey = easternCalendarDateKey(input.now);
    if (lastKey === nowKey) {
      return { ok: false, reason: "already_sent_today_eastern" };
    }
  }

  if (input.dayNumber > 1 && !input.nextEligibleAt && !isAtOrAfterEasternFiveAm(input.now)) {
    return { ok: false, reason: "before_eastern_five_am" };
  }

  return { ok: true };
}
