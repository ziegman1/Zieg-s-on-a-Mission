/**
 * Fictional sample data for MY JOURNEY design preview only.
 * Not loaded from the database and not persisted.
 */
export const JOURNEY_SAMPLE = {
  currentPart: {
    partNumber: 1,
    title: "WHERE ARE YOU?",
  },
  daysCompleted: 7,
  daysInPart: 42,
  journalEntryCount: 5,
  continueHref: "/admin/one-story/preview/day/008",
  continueLabel: "Continue with Day 008",
  entries: [
    {
      id: "sample-1",
      dayNumber: 1,
      title: "Before the Beginning",
      excerpt:
        "I am struck that God does not begin with my need, but with His own fullness. Dependence is not a defect — it is the starting place of worship.",
      updatedAtLabel: "Sample · Day 001",
    },
    {
      id: "sample-2",
      dayNumber: 3,
      title: "Beyond the Beginning",
      excerpt:
        "If God is not confined to the timeline He created, then my anxiety about unfinished chapters may be misplaced trust in my own chronology.",
      updatedAtLabel: "Sample · Day 003",
    },
    {
      id: "sample-3",
      dayNumber: 5,
      title: "Speak",
      excerpt:
        "Obedience does not wait for comprehension. I want to listen for the voice that spoke light into the dark — and answer without demanding a map.",
      updatedAtLabel: "Sample · Day 005",
    },
    {
      id: "sample-4",
      dayNumber: 6,
      title: "The Obedient Abyss",
      excerpt:
        "Creation obeys. I resist. Today I named one place where I still argue with the boundaries God has set for my good.",
      updatedAtLabel: "Sample · Day 006",
    },
    {
      id: "sample-5",
      dayNumber: 7,
      title: "A Shoreline for Chaos",
      excerpt:
        "Limits are not cruelty. The shoreline that holds back chaos is also the place where life can begin.",
      updatedAtLabel: "Sample · Day 007",
    },
  ],
  bookmarks: [
    { dayNumber: 1, title: "Before the Beginning" },
    { dayNumber: 31, title: "Where Are You?" },
  ],
} as const;
