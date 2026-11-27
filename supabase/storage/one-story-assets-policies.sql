-- ONE STORY private multimedia bucket
-- STATUS: APPLIED 2026-11-27 on shared production Supabase (ejzjzezrqhghoprdrtxt)
-- after owner authorization. Safe to re-run (idempotent ON CONFLICT / DROP IF EXISTS).
--
-- Scope: creates/updates ONLY bucket id `one-story-assets`.
-- Does NOT modify newsletter-assets or community-media.
--
-- Bucket is private (public = false): no public SELECT policy.
-- App downloads use SUPABASE_SERVICE_ROLE_KEY via authorized
-- /api/one-story/media/* and /api/one-story/pdf/[id] routes.
-- Draft/archived parts return 404 to anonymous callers (app authorization).
--
-- Object classes under prefix one-story/:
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
    'audio/m4a',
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
-- No anon/authenticated policies — storage object URLs must not grant access.
