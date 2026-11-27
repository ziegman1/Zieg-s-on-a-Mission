export type PublishedCatalogDevotion = {
  id: string;
  dayNumber: number;
  title: string;
  partId: string;
  partNumber: number;
  partTitle: string;
  partSlug: string;
};

export type PartProgressSummary = {
  partId: string;
  partNumber: number;
  partTitle: string;
  partSlug: string;
  publishedCount: number;
  completedCount: number;
};

export type ContinueTarget = {
  devotionId: string;
  dayNumber: number;
  title: string;
  partNumber: number;
  partTitle: string;
  partSlug: string;
} | null;

export type JourneyDashboard = {
  simulated: boolean;
  place: {
    partNumber: number | null;
    partTitle: string | null;
    partSlug: string | null;
    completedInPart: number;
    publishedInPart: number;
  };
  continueTarget: ContinueTarget;
  allPublishedComplete: boolean;
  hasStarted: boolean;
  partProgress: PartProgressSummary[];
  recentJournal: Array<{
    id: string;
    devotionId: string;
    dayNumber: number | null;
    title: string | null;
    excerpt: string;
    updatedAt: string;
    devotionAvailable: boolean;
  }>;
  bookmarks: Array<{
    devotionId: string;
    dayNumber: number | null;
    title: string | null;
    partTitle: string | null;
    createdAt: string;
    devotionAvailable: boolean;
  }>;
  journalEntryCount: number;
};

export type ProgressState = {
  devotionId: string;
  completed: boolean;
  completedAt: string | null;
  firstOpenedAt: string | null;
  lastOpenedAt: string | null;
};
