import Link from "next/link";
import { notFound } from "next/navigation";
import { formatDayNumber } from "@/lib/one-story/day-url";
import { getDevotionById, listPartsForAdmin } from "@/lib/one-story/db";
import { DevotionEditorForm } from "../devotion-editor-form";

export const dynamic = "force-dynamic";

export default async function EditOneStoryDevotionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [devotion, parts] = await Promise.all([getDevotionById(id), listPartsForAdmin()]);
  if (!devotion) notFound();

  return (
    <div className="space-y-6">
      <div>
        <Link href="/admin/one-story/devotions" className="text-sm text-zinc-500 hover:text-zinc-300">
          ← Devotions
        </Link>
        <h1 className="font-serif text-3xl text-brand-primary tracking-wide mt-2">
          Day {formatDayNumber(devotion.dayNumber)}
        </h1>
        <p className="text-zinc-500 text-sm mt-1">{devotion.title}</p>
      </div>
      <DevotionEditorForm
        devotion={devotion}
        parts={parts}
        nextDayNumber={devotion.dayNumber}
      />
    </div>
  );
}
