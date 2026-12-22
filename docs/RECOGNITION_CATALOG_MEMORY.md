# Recognition catalogue memory

## Refreshing unchanged catalogs (#1390)

The additive migration `20261222100000_recognition_catalog_signal` signals changes
to the projected Card columns, including bulk inserts, deletes and truncation.
The sequence is a hint. A successful probe before a full snapshot can only be
reused with that snapshot and client. The repeatable-read loader remains the
source of the content digest. A committed write after the probe advances the
signal and forces a read at the next ordinary refresh. Writers share an advisory
transaction lock. Probes cannot cache an uncommitted generation, and retry
brief reader collisions for at most three additional probes. A writer that
rolls back can cause a harmless extra read.

An unavailable probe, old schema, disabled trigger or standby uses the full
loader. The snapshot generation also includes server start and sequence identity.
Restart workers after out-of-band restores. Never reset the sequence or bypass
the trigger while workers are live. No new services, worker settings or one-off
migration commands are needed. Older workers can continue doing full reads.

On disposable PostgreSQL 16 with 4,096 synthetic cards, six simultaneous loads
read 54 pages in 342 ms including terminal empty pages. Four further six-way
unchanged rounds read zero pages in 22, 32, 17 and 33 ms (10-12 probes per
round). Without bounded retries the same overlapping probes still caused
45-54 page reads per round. These local observations measure query count and
elapsed time, not production CPU savings. The disposable database verifier
also covers an uncommitted direct SQL edit, rollback, irrelevant updates,
digest parity and concurrent paging.

The scanner OCR worker and catalogue reconciliation share an exact recognition catalogue: ordered card IDs, public IDs, names, printed names, face names, set, collector, language and digital status. Refreshing it previously allocated all database rows, transformed cards, a large serialized JSON value and another lookup index alongside the current snapshot. The ordinary67-input source-footer workflow reached the unchanged2GiB OCR limit, with memory reclamation and modest swap but no failed jobs or OOM restart. [#760](https://github.com/sefaction/MTG-Archives/issues/760) records that observation; it does not establish a native OCR leak or a source-footer regression.

The loader now reads512-row pages inside one PostgreSQL REPEATABLE_READ transaction. Concurrent updates, inserts and deletes cannot mix generations across those pages. It incrementally hashes the exact previous canonical JSON representation. If the exact content digest is unchanged, callers retain the existing lookup structures. A changed catalogue receives a new index; counts, timestamps and bulk-import IDs do not substitute for content identity. The transaction closes before index construction/reuse and is bounded to60seconds. Errors propagate without mutating the previous snapshot.

Both OCR and catalogue reconciliation pass their current snapshot to the loader. Native model bytes, image dimensions, OCR/reference geometry, resolver policy, job versions, source/human authority and Inventory behavior are unchanged. Visual and printing workers do not execute this loader and retain their qualified images.

## Validation

All1052 core tests, type checking, production build and client gates pass. The full disposable acquisition/import integrity suite passes. New real-PostgreSQL controls cover1025 owned card records, the exact legacy digest/index/proposals, empty catalogues, Unicode and multiple-face/digital records, unchanged reuse, concurrent cursor deletion plus a later edit/insert, equal-count generation changes, irrelevant-field changes and later-page failure preservation. Owned records are cleaned. Exact implementation head ef2ededbca940721fca224a502d6a17a31efc95e passes all three required checks in run38325561717.

A comparable read-only five-load probe uses the same approximately118k public catalogue and1GiB container limit. Previous peak849985536bytes becomes294133760bytes, with the same catalogue digest and retained index identity, and zero max/OOM events. Initial load takes14299ms; later loads9908..11415ms. The earlier probe's loads9341..10396ms were slightly faster. This demonstrates lower memory use, not faster refreshes. Both probes omit native OCR, so combined worker qualification is separate.

The affected web/OCR images are loaded in isolated local review on port13011, with all seven services running and the prior source-footer/refinement/symbol/printing features included. The web image f6d543bec6f522377c90fd236b61629fe0ac99551d34017012edc47d3732910f matches615 application inputs, source digest06d2d1fdcbd38850b9a2b4976cf91dbbf6f4bade95630b4fd5844160747b9c70. OCR image c061d8b95777c52b11aaeccd8e6079932e78345be8f74dbcb90fb6aba5624314 retains model78ed1f6a51018faf59a8172bf580d54bce0e5345aeb685b32be4c6a95036c548 and catalogue a2d0cf94e6be578dcc6aa59d40519112ff56b25bbdfdcd5e37d81f9d0d5c90ec. Qualified visual/printing image6a784f3351f2db1d5fab54dfe5393d6a75f3a07054add02839226672829b3d63 is unchanged. Public installer0.4.3 is preserved.

The actual single-scan desktop/320px workflow passes alongside the67-scan batch, retaining exact additional footer text, downloaded original hashes, null human review/receipt and zero Inventory. The full67-input ordinary browser/native workflow passes in1094268ms. All primary OCR, visual, catalogue and printing stages complete; every printing attempt is on attempt one. First and offered exact printings remain67/67, matching the preceding source-footer run. Every localized native field and printing native field, excluding measured times, and every printing proposal match that run exactly. Originals are preserved, human reviews/receipts remain null, no Inventory is created, and all owned fixture users/sessions/photos/independent accounts/files clean to zero. No completed reference rereads occur in this collection. Previous workflow reports are retained separately before new output is written. No processing/memory limits, deadlines, pixel resolution or acceptance thresholds were relaxed.

Initial failures include a missing projected public-ID type annotation and concurrent Windows Prisma-client generation/file locking. They are retained; corrected annotations and a serialized required-check retry pass. Read-only probes and disposable validation containers finish and clean normally. Sixteen primary container identities/configuration/post-stall lifetimes remain conserved so far. No physical scanner feed, primary activation or merge occurs in this batch.

[Draft #761](https://github.com/sefaction/MTG-Archives/pull/761) is based on [draft #759](https://github.com/sefaction/MTG-Archives/pull/759) to preserve an independently reviewable resource change. Parent integration, final qualification, exact-head checks and separate individual approval still govern readiness/merge. Fresh independently labelled boundaries/exact printings and larger sustained scanner operation remain outside this bounded resource measurement.

## Combined native resource qualification

The OCR worker peaks at1853030400bytes under its unchanged2147483648-byte limit, with zero max/OOM events and no container restart or lifetime change. The preceding source-footer run reached that limit with854max events. Swap peak is25116672bytes; do not describe the workflow as swap-free or infer that all host memory pressure is solved. The unchanged printing worker peaks at1041690624bytes under its1073741824-byte limit, with zero max/OOM events and no restart. Larger images and longer/more varied sustained loads remain unqualified.

Native localized OCR takes5719..15392ms. The complete workflow takes18.3minutes versus16.0minutes for the preceding source-footer run. Those ordinary runs include shared worker/cache/host timing and a concurrent one-case UI check, so they are observational comparisons rather than a controlled latency experiment. The paged loader has more database round trips. No speed improvement is claimed and no deadlines were relaxed.

One optional whole-photo fallback completes its fourth direction where the previous run retained three and TIME_BUDGET/PARTIAL. All common fallback readings are identical, and final printing proposals remain unchanged. The whole-photo code and its25-second extra-direction guard/32-second transport budget are unchanged. The initial comparison incorrectly required identical time-dependent fallback completion; that assertion failure and its raw snapshot are retained. The revised comparison continues to require exact localized/printing fields and common fallback readings, explicitly records the bounded completion difference, and rejects unexplained changes. No product guard or expected printing assertion was weakened.

The actual one-scan desktop/320px assertion sequence passes in63739ms alongside the batch, retaining the exact extra footer observation, original downloads and zero Inventory, followed by complete fixture cleanup. Sixteen primary container identities/configuration/post-stall lifetimes are conserved; all local build/test/probe handles are terminal. Only the affected isolated web/OCR images changed; visual/printing execution source and native model descriptors remain unchanged. The user-approved scanner installation remains unactivated by this work.

This is bounded resource and regression qualification on reused development originals, with unknown physical-copy independence. It establishes neither independent99% recognition nor general scanner geometry. Reusable scanner placement calibration, broader layout extraction and independently labelled physical boundaries/exact printings remain separate work.
