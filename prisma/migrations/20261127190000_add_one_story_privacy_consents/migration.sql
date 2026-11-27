-- ONE STORY privacy: age eligibility + journal consent (additive).
-- Does not invent consent for existing rows — new columns remain NULL until recorded.

ALTER TABLE "one_story_readers"
  ADD COLUMN IF NOT EXISTS "age_confirmed_at" TIMESTAMPTZ(6),
  ADD COLUMN IF NOT EXISTS "age_confirmation_version" TEXT,
  ADD COLUMN IF NOT EXISTS "age_confirmation_wording" TEXT,
  ADD COLUMN IF NOT EXISTS "journal_consent_at" TIMESTAMPTZ(6),
  ADD COLUMN IF NOT EXISTS "journal_consent_version" TEXT,
  ADD COLUMN IF NOT EXISTS "journal_consent_wording" TEXT,
  ADD COLUMN IF NOT EXISTS "journal_consent_withdrawn_at" TIMESTAMPTZ(6);

ALTER TABLE "one_story_reader_auth_challenges"
  ADD COLUMN IF NOT EXISTS "age_confirmed_pending" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "one_story_subscriptions"
  ADD COLUMN IF NOT EXISTS "age_confirmed_at" TIMESTAMPTZ(6),
  ADD COLUMN IF NOT EXISTS "age_confirmation_version" TEXT,
  ADD COLUMN IF NOT EXISTS "age_confirmation_wording" TEXT;
