export type OneStoryPublicationStatus = "DRAFT" | "PUBLISHED" | "ARCHIVED";

export type OneStoryScripturePassage = {
  reference: string;
  text: string;
  translation?: string;
  order: number;
};

export type OneStoryPartInput = {
  partNumber: number;
  title: string;
  slug?: string;
  description?: string;
  introduction?: string;
  coverImageUrl?: string | null;
  coverImagePath?: string | null;
  songTitle?: string | null;
  audioUrl?: string | null;
  musicVideoUrl?: string | null;
  sortOrder?: number;
  status?: OneStoryPublicationStatus;
  publishedAt?: string | null;
};

export type OneStoryPartRecord = {
  id: string;
  partNumber: number;
  title: string;
  slug: string;
  description: string;
  introduction: string;
  coverImageUrl: string | null;
  coverImagePath: string | null;
  songTitle: string | null;
  audioUrl: string | null;
  musicVideoUrl: string | null;
  sortOrder: number;
  status: OneStoryPublicationStatus;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  devotionCount?: number;
  publishedDevotionCount?: number;
};

export type OneStoryDevotionInput = {
  partId: string;
  dayNumber: number;
  title: string;
  slug?: string;
  lyrics?: string;
  thought?: string;
  scripture?: OneStoryScripturePassage[];
  reflection?: string;
  response?: string;
  prayer?: string;
  status?: OneStoryPublicationStatus;
  publishedAt?: string | null;
  pdfUrl?: string | null;
  pdfPath?: string | null;
};

export type OneStoryDevotionRecord = {
  id: string;
  partId: string;
  dayNumber: number;
  slug: string;
  title: string;
  lyrics: string;
  thought: string;
  scripture: OneStoryScripturePassage[];
  reflection: string;
  response: string;
  prayer: string;
  status: OneStoryPublicationStatus;
  publishedAt: string | null;
  pdfUrl: string | null;
  pdfPath: string | null;
  contentVersion: number;
  createdAt: string;
  updatedAt: string;
  part?: Pick<OneStoryPartRecord, "id" | "partNumber" | "title" | "slug" | "status">;
};

export type OneStoryDashboardStats = {
  totalParts: number;
  publishedParts: number;
  totalDevotions: number;
  publishedDevotions: number;
  draftDevotions: number;
  nextDayNumber: number;
  recentlyEdited: OneStoryDevotionRecord[];
};
