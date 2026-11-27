import Link from "next/link";

function previewStatusLabel(status?: string): string | null {
  if (!status?.trim()) return null;
  const key = status.trim().toUpperCase();
  if (key === "PUBLISHED") return "Published record · staff preview only";
  if (key === "DRAFT" || key === "ARCHIVED") return "Unpublished content";
  return status.trim();
}

export function OneStoryPreviewBanner({
  status,
  editHref,
}: {
  status?: string;
  editHref?: string;
}) {
  const statusLabel = previewStatusLabel(status);
  return (
    <div className="os-preview-banner" role="status">
      Staff preview
      {statusLabel ? ` · ${statusLabel}` : ""}
      {" · "}
      <Link href="/admin/one-story">Admin</Link>
      {editHref ? (
        <>
          {" · "}
          <Link href={editHref}>Edit</Link>
        </>
      ) : null}
      {" · Not indexed · Not publicly shareable"}
    </div>
  );
}
