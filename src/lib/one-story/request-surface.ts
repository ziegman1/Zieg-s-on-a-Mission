import "server-only";

import { headers } from "next/headers";
import {
  ONE_STORY_SURFACE_HEADER,
  type OneStorySurface,
  resolveOneStorySurfaceFromHeaders,
} from "@/lib/one-story/site";

export async function getOneStoryRequestSurface(): Promise<OneStorySurface> {
  const h = await headers();
  return resolveOneStorySurfaceFromHeaders(h.get(ONE_STORY_SURFACE_HEADER));
}
