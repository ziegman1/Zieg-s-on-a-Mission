import Link from "next/link";

export function OneStoryPreviewBanner({
  status,
  editHref,
}: {
  status?: string;
  editHref?: string;
}) {
  return (
    <div className="os-preview-banner" role="status">
      Unpublished preview
      {status ? ` · ${status}` : ""}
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
