# ONE STORY — Phase 4D MY JOURNEY (local)

## Feature flags

| Variable | Default | Role |
|---|---|---|
| `ONE_STORY_JOURNEY_ENABLED` | off | Server gate for dashboard, progress, bookmarks |
| `NEXT_PUBLIC_ONE_STORY_JOURNEY_ENABLED` | off | Nav visibility only |
| `ONE_STORY_JOURNEY_PERSISTENCE_MODE` | `database` (test→mock) | `mock` for preview/tests |

Requires reader auth for personal data. Journal history also requires journal flags + encryption when using database mode.

## Migrations (not applied)

1. `20261127010000_add_one_story_readers` (4B.1)
2. `20261127030000_add_one_story_journal_entries` (4C)
3. `20261127040000_add_one_story_reader_progress_bookmarks` (4D)

## Continue My Journey

Earliest **incomplete** published devotion in global `dayNumber` order. Independent of opens, scroll, journal presence, and future email delivery.

## Journal search

Decrypt-in-process for the owning reader only, bounded to newest N entries (`ONE_STORY_JOURNAL_SEARCH_MAX_ENTRIES`). No plaintext DB indexes. No third-party search.

## Preview

`/admin/one-story/preview/journey?scenario=partial|new|complete|out-of-order|empty-journal`
