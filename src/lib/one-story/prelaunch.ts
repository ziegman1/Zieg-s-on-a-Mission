/** Public landing with zero published parts — intentional prelaunch, not an empty catalog. */
export function isOneStoryPrelaunch(
  parts: readonly unknown[],
  mode: "public" | "preview" = "public",
): boolean {
  return mode === "public" && parts.length === 0;
}
