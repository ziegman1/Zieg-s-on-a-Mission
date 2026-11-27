-- ONE STORY isolated reader identity + magic-link challenges + durable rate limits
-- + revocable sessions (Phase 4B / 4B.1).
-- Do NOT apply until explicitly approved. Local shared DB must not receive this
-- migration during Phase 4B implementation.

-- CreateTable
CREATE TABLE "one_story_readers" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "email_normalized" TEXT NOT NULL,
    "name" TEXT,
    "email_verified_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "one_story_readers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "one_story_reader_sessions" (
    "id" TEXT NOT NULL,
    "reader_id" TEXT NOT NULL,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "revoked_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_ip_hash" TEXT,

    CONSTRAINT "one_story_reader_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "one_story_reader_auth_challenges" (
    "id" TEXT NOT NULL,
    "email_normalized" TEXT NOT NULL,
    "token_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "consumed_at" TIMESTAMPTZ(6),
    "blocked_reason" TEXT,
    "request_ip_hash" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "one_story_reader_auth_challenges_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "one_story_reader_auth_rate_buckets" (
    "bucket_key" TEXT NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0,
    "window_ends_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "one_story_reader_auth_rate_buckets_pkey" PRIMARY KEY ("bucket_key")
);

-- CreateIndex
CREATE UNIQUE INDEX "one_story_readers_email_normalized_key" ON "one_story_readers"("email_normalized");

-- CreateIndex
CREATE INDEX "one_story_readers_created_at_idx" ON "one_story_readers"("created_at");

-- CreateIndex
CREATE INDEX "one_story_reader_sessions_reader_id_revoked_at_idx" ON "one_story_reader_sessions"("reader_id", "revoked_at");

-- CreateIndex
CREATE INDEX "one_story_reader_sessions_expires_at_idx" ON "one_story_reader_sessions"("expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "one_story_reader_auth_challenges_token_hash_key" ON "one_story_reader_auth_challenges"("token_hash");

-- CreateIndex
CREATE INDEX "one_story_reader_auth_challenges_email_normalized_created_at_idx" ON "one_story_reader_auth_challenges"("email_normalized", "created_at");

-- CreateIndex
CREATE INDEX "one_story_reader_auth_challenges_expires_at_idx" ON "one_story_reader_auth_challenges"("expires_at");

-- CreateIndex
CREATE INDEX "one_story_reader_auth_rate_buckets_window_ends_at_idx" ON "one_story_reader_auth_rate_buckets"("window_ends_at");

-- AddForeignKey
ALTER TABLE "one_story_reader_sessions" ADD CONSTRAINT "one_story_reader_sessions_reader_id_fkey" FOREIGN KEY ("reader_id") REFERENCES "one_story_readers"("id") ON DELETE CASCADE ON UPDATE CASCADE;
