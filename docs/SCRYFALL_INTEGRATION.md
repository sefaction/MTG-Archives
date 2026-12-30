# Scryfall Integration Notes

## Audit findings

- The previous Scryfall client used raw `fetch` calls against hardcoded `https://api.scryfall.com` URLs without an application `User-Agent`, `Accept` header, timeout, retry policy, or shared throttling.
- Automatic import matching treated every unresolved CSV row independently, so repeated copies of the same card could trigger repeated external lookups instead of reusing the local catalog or an in-request match cache.
- Name-only rows were fuzzy-matched and accepted automatically, which could silently choose a printing that the user did not identify in the CSV.
- Manual resolution searched Scryfall and then fetched the selected Scryfall ID again; failures were collapsed into a generic “could not be found” error and locally cached results were not consistently reused.
- The `Card` table stored only a subset of Scryfall metadata, which made the local database less useful as a durable printing catalog.

## Current architecture

- All live Scryfall calls go through `lib/scryfall.ts`, a server-side client with shared configuration, headers, timeout handling, retry handling, and in-process request spacing.
- Import, manual-resolution, inventory-correction, and API search paths use local card records first and only contact Scryfall for cache misses or explicit broader searches.
- Scryfall cards are persisted through `upsertScryfallCard`, which stores normalized searchable fields plus the raw Scryfall JSON and a stable fingerprint.
- Inventory browsing, trade display, exports, and dashboards read card details from PostgreSQL and do not call Scryfall during normal rendering.

## Request policy

- Default base URL: `https://api.scryfall.com`.
- Default user agent: `MTG-Archives/1.0`.
- Card searches, name lookups, random cards and card collections are at least 550 ms apart, and every other request at least 110 ms. That is slightly slower than [Scryfall asks](https://scryfall.com/docs/api/rate-limits). `SCRYFALL_MIN_REQUEST_INTERVAL_MS` can only make this slower.
- After a `429`, everything waits for as long as `Retry-After` says, or 30 seconds without one. A request that would wait more than 35 seconds fails with a clear message instead.
- Retryable statuses: `429`, `500`, `502`, `503`, and `504`.
- Permanent statuses such as `400` and `404` are returned as structured errors and are not retried aggressively.
- `Retry-After` is honored when Scryfall supplies it; otherwise the client uses exponential backoff with jitter.

The website and the workers share one schedule, kept in the `ScryfallPace` table (`lib/scryfall-pace.ts`), so together they stay within the limits. If the database cannot be reached, each process keeps to the limits by itself.

## Cache-first matching sequence

1. Scryfall ID in the import row.
2. Set code plus collector number, preserving collector number as a string.
3. Exact card name plus set code.
4. Exact card name in the local catalog.
5. Scryfall exact-name lookup only to confirm existence; name-only rows still require manual printing selection when the CSV does not identify a printing.
6. Manual search for fuzzy or broader candidates.

## New printings in Quick add

Choosing a card in Quick add shows the site's own printings at once, then asks Scryfall for that exact card and adds any paper printing the site does not have (`lib/new-printings.ts`). Each card is checked at most once every six hours. If Scryfall cannot be reached, the site's own printings still work and the page says so.

## Card images

Pages load card images from this site at `/card-images/…`, not from Scryfall (`cardImageSrc` in `lib/card-image-url.ts`). Copies are kept in `card-images` inside `SCRYFALL_CONTAINER_DATA_PATH`. They arrive in two ways:

- **Owned cards.** The web server goes through every printing that any player owns and saves the front and back (`lib/owned-card-images.ts`). It downloads one image at a time with two seconds between them, then looks for newly added cards every hour. Images already saved are skipped, so a restart carries on where it stopped. Progress is under Scryfall on the Admin page.
- **Everything else.** Other images, such as cards in a deck list or search, are saved the first time a signed-in member sees them.

Rules:

- A saved copy is always shown first. When Scryfall's version number says there is a newer picture, the saved one is shown while the new one downloads.
- When nothing is saved and the server cannot get the image, another saved size stands in. Without one, the browser is sent to Scryfall. Visitors who are not signed in never cause a download.
- After an error the server leaves Scryfall alone for a minute, or ten minutes when refused (429 or 403), or as long as `Retry-After` asks. The owned-card job waits at least 15 minutes. Scryfall's [rate limits](https://scryfall.com/docs/api/rate-limits) cover `api.scryfall.com` and not its image files, so this pace is a courtesy.
- Saving stops when the disk has less than 5 GB free. Images are left out of application backups. The folder can be deleted at any time.

## Every paper card

The web server keeps the site's card list complete by itself (`lib/paper-cards.ts`).

- Once a day it reads Scryfall's list of sets. When a set is new or has more cards than before, it downloads Scryfall's [default cards file](https://scryfall.com/docs/api/bulk-data) (about 56 MB) and adds the paper cards the site does not have. Scryfall rebuilds that file about every 12 hours, so the server waits for one built after the set grew.
- The first time, it adds every paper card. That starts 10 minutes after the web server does. A test copy went from 17,866 to 112,032 cards and grew by about 0.75 GB; its compressed backup grew by about 80 MB. That took 20 minutes without pauses, so expect about an hour or more with them.
- Cards the site already has are never changed. Digital-only cards are left out. Tokens and art cards are included.
- Added cards are marked `catalogOnly` until someone owns them, wants them or puts them in a deck. Price history and **Refresh all card metadata** skip marked cards, so their price stays as it was on the day they were added.
- One process looks at a time, using the `PaperCardUpdate` table. After an error or a restart it tries again within the hour, or later if Scryfall asks. It stops when the Scryfall data folder's disk has less than 5 GB free.
- Progress is under Scryfall on the Admin page. `SCRYFALL_BULK_DATA_ENABLED=false` turns it off, and `SCRYFALL_BULK_REFRESH_HOURS` can only make it less frequent than daily.

Scanning by picture uses its own image library, which this does not update.

## Import resolution jobs

The old “Deep resolve unresolved rows” action exposed the internal chunk size to users: it selected up to 50 rows, processed that one slice, and then stopped. The replacement workflow stores an `ImportResolutionJob` in PostgreSQL, starts or resumes one active job per import batch, and processes chunks internally until no automatically eligible rows remain.

Job statuses are `QUEUED`, `RUNNING`, `COMPLETED`, `COMPLETED_WITH_REVIEW`, `FAILED`, `CANCELLED`, and `STALE`. Each job records row totals, processed/resolved counts, cache hits, Scryfall matches, manual-review rows, not-found rows, transient/failed rows, Scryfall request counts, chunk number, heartbeat, completion time, and an error summary.

Automatic eligibility is intentionally conservative. Rows are skipped by the crawler when they are already linked to a card, already committed/skipped, ambiguous and requiring printing selection, missing deterministic data, or permanently classified as not found. The import commit step remains separate: resolution only links import rows to cached card printings and updates row status.

The server loop uses `IMPORT_RESOLVE_BATCH_SIZE` for each internal chunk and `IMPORT_RESOLVE_MAX_BATCHES_PER_RUN=0` to continue until exhaustion. If a nonzero max is configured, the job stops as `STALE` with a resumable message after that many chunks. The progress endpoint marks old `RUNNING` jobs stale using `IMPORT_RESOLVE_STALE_JOB_TIMEOUT_MINUTES` so an interrupted container can resume remaining rows safely.
