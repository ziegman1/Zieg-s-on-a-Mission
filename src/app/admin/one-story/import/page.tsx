import Link from "next/link";
import { listPartsForAdmin } from "@/lib/one-story/db";
import { ImportClient } from "./import-client";

export const dynamic = "force-dynamic";

export default async function OneStoryImportPage() {
  let parts: Awaited<ReturnType<typeof listPartsForAdmin>> = [];
  try {
    parts = await listPartsForAdmin();
  } catch {
    parts = [];
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <Link href="/admin/one-story" className="text-sm text-zinc-500 hover:text-zinc-300">
          ← ONE STORY
        </Link>
        <h1 className="font-serif text-3xl text-brand-primary tracking-wide mt-2">
          Import Markdown
        </h1>
        <p className="text-zinc-400 text-sm mt-2">
          Paste or upload canonical ONE STORY Markdown. Imports save as drafts by default and never
          overwrite existing day numbers. See{" "}
          <code className="text-zinc-300">src/lib/one-story/markdown-format.md</code>.
        </p>
      </div>
      <ImportClient parts={parts} />
    </div>
  );
}
