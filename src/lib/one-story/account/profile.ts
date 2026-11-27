import "server-only";

import { prisma } from "@/lib/db";
import {
  getOneStoryAccountPersistenceMode,
  isOneStoryAccountManagementEnabled,
  ONE_STORY_DISPLAY_NAME_MAX,
} from "@/lib/one-story/account/config";
import { shouldUseMockPersistence } from "@/lib/one-story/persistence-guards";
import {
  mockEnsureProfile,
  mockGetProfile,
  mockUpdateDisplayName,
} from "@/lib/one-story/account/mock-store";

function useMock(forceMock?: boolean): boolean {
  return shouldUseMockPersistence(
    forceMock,
    getOneStoryAccountPersistenceMode(),
  );
}

export async function getReaderProfile(input: {
  readerId: string;
  forceMock?: boolean;
}): Promise<{ id: string; email: string; name: string | null; createdAt: string } | null> {
  if (!isOneStoryAccountManagementEnabled() && !input.forceMock) return null;
  if (useMock(input.forceMock)) {
    const row = mockGetProfile(input.readerId);
    if (!row) return null;
    return {
      id: row.id,
      email: row.email,
      name: row.name,
      createdAt: row.createdAt.toISOString(),
    };
  }
  const row = await prisma.oneStoryReader.findUnique({
    where: { id: input.readerId },
    select: { id: true, email: true, name: true, createdAt: true },
  });
  if (!row) return null;
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function updateReaderDisplayName(input: {
  readerId: string;
  name: string | null;
  forceMock?: boolean;
}): Promise<
  | { ok: true; name: string | null }
  | { ok: false; error: string; status: number }
> {
  if (!isOneStoryAccountManagementEnabled() && !input.forceMock) {
    return { ok: false, error: "Account management is not available.", status: 503 };
  }
  let name = input.name?.trim() || null;
  if (name && name.length > ONE_STORY_DISPLAY_NAME_MAX) {
    return { ok: false, error: "Display name is too long.", status: 400 };
  }
  if (name === "") name = null;

  if (useMock(input.forceMock)) {
    mockEnsureProfile({ id: input.readerId, email: "preview@example.local" });
    mockUpdateDisplayName(input.readerId, name);
    return { ok: true, name };
  }

  await prisma.oneStoryReader.update({
    where: { id: input.readerId },
    data: { name },
  });
  return { ok: true, name };
}
