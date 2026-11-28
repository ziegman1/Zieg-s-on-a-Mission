import Link from "next/link";
import { getNextDayNumber, listPartsForAdmin } from "@/lib/one-story/db";
import { DevotionEditorForm } from "../devotion-editor-form";

export const dynamic = "force-dynamic";

export default async function NewOneStoryDevotionPage() {
  let parts: Awaited<ReturnType<typeof listPartsForAdmin>> = [];
  let nextDayNumber = 1;
  let error: string | null = null;
  try {
    [parts, nextDayNumber] = await Promise.all([listPartsForAdmin(), getNextDayNumber()]);
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
  }

  return (
    <div className="space-y-6">
      <div>
        <Link href="/admin/one-story/devotions" className="text-sm text-zinc-500 hover:text-zinc-300">
          ← Manage Devotions
        </Link>
        <h1 className="font-serif text-3xl text-brand-primary tracking-wide mt-2">New devotion</h1>
      </div>
      {error ? <p className="text-amber-200 text-sm">{error}</p> : null}
      {parts.length === 0 ? (
        <p className="text-sm text-zinc-400">
          Create a{" "}
          <Link href="/admin/one-story/parts" className="text-brand-primary underline">
            part
          </Link>{" "}
          before adding a devotion.
        </p>
      ) : (
        <DevotionEditorForm devotion={null} parts={parts} nextDayNumber={nextDayNumber} />
      )}
    </div>
  );
}
