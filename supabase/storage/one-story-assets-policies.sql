-- ONE STORY private multimedia bucket
-- Apply ONLY on the development Supabase project after review.
-- Do NOT run against production until a separately authorized production storage change is approved.
--
-- Bucket is private: no public SELECT policy. App downloads use the service role
-- via authorized /api/one-story/* routes after publication / admin checks.
--
-- Supported object classes under prefix one-story/:
--   parts/{partId}/cover-*.{jpg,png,webp}
--   parts/{partId}/audio.{mp3,m4a,wav,ogg}
--   parts/{partId}/book.pdf
--   parts/{partId}/media-meta.json
--   devotions/{devotionId}/{uuid}.pdf

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'one-story-assets',
  'one-story-assets',
  false,
  83886080, -- 80 MB (complete book PDF ceiling; app enforces per-type limits)
  ARRAY[
    'application/pdf',
    'application/json',
    'image/jpeg',
    'image/png',
    'image/webp',
    'audio/mpeg',
    'audio/mp4',
    'audio/x-m4a',
    'audio/aac',
    'audio/wav',
    'audio/x-wav',
    'audio/ogg'
  ]::text[]
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Ensure any accidental public-read policies for this bucket are removed.
DROP POLICY IF EXISTS "one_story_assets_public_read" ON storage.objects;

-- Writes/reads use SUPABASE_SERVICE_ROLE_KEY on the server (bypasses RLS).
-- No anon/authenticated policies — storage paths alone must not grant access.
