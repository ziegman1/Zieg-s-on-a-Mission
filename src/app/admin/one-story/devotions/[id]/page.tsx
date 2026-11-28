import Link from "next/link";
import { notFound } from "next/navigation";
import { formatDayNumber } from "@/lib/one-story/day-url";
import {
  getAdjacentAdminDevotionIds,
  getDevotionById,
  listPartsForAdmin,
} from "@/lib/one-story/db";
import { DevotionEditorForm } from "../devotion-editor-form";

export const dynamic = "force-dynamic";

export default async function EditOneStoryDevotionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [devotion, parts, adjacent] = await Promise.all([
    getDevotionById(id),
    listPartsForAdmin(),
    getAdjacentAdminDevotionIds(id),
  ]);
  if (!devotion) notFound();

  const listHref = devotion.partId
    ? `/admin/one-story/devotions?partId=${encodeURIComponent(devotion.partId)}`
    : "/admin/one-story/devotions";

  return (
    <div className="space-y-6">
      <div>
        <Link href={listHref} className="text-sm text-zinc-500 hover:text-zinc-300">
          ← Manage Devotions
        </Link>
        <h1 className="font-serif text-3xl text-brand-primary tracking-wide mt-2">
          Day {formatDayNumber(devotion.dayNumber)}
        </h1>
        <p className="text-zinc-500 text-sm mt-1">
          {devotion.title}
          {devotion.part ? (
            <span>
              {" "}
              · Part {devotion.part.partNumber}: {devotion.part.title}
            </span>
          ) : null}
          <span className="text-zinc-600"> · {devotion.status}</span>
        </p>
      </div>
      <DevotionEditorForm
        devotion={devotion}
        parts={parts}
        nextDayNumber={devotion.dayNumber}
        prevDevotionId={adjacent.prevId}
        nextDevotionId={adjacent.nextId}
        listHref={listHref}
      />
    </div>
  );
}
