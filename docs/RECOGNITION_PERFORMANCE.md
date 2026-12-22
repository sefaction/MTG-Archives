# Scan performance workstream (#1386)

## Protocol fixed before tuning

Use identical ordered inputs, index, model, CPU/memory limits, background conditions and
worker allocation. Bind each run to its commit and observation policy. Repeat cold and
warm trials at least three times and retain failures. Separate repeated-input reuse from
fresh inference. Compare like-for-like one-face, broad, mixed and overlapping-owner jobs.

For the 19.08 s median final comparison observed in #1386, target at least 20% less
median wall and CPU time on fresh broad jobs. For the initial search backlog target
at least 20% lower median time to visual completion under matched bursts. Require
p95 end-to-end time, memory peak, web response p95 and cards per minute to stay
within 5% of baseline or improve, with no added failures, OOM or evidence changes.
Require zero additional card page reads during unchanged steady catalog refreshes.
Use the larger of inter-run variation and 5% for timing noise and repeat inconclusive
runs. A synthetic microbenchmark alone cannot qualify rollout.

## Worker diagnostics

Set ACQUISITION_TIMINGS=1 for the isolated workers under comparison. Pipe their
plain JSON lines for a fixed interval into `python tools/acquisition-eval/scan_timings.py`.
Only a finite set of numeric fields and categories is reported. No extra database
queries. Measure logging on/off separately. Timings are milliseconds. Eligible wait
is the age since the later of creation and availability at claim start, only for
first attempts. This can include the current admission poll. Admission measures
the worker's current scan of upstream work and is never additive. Native time is
nested inside handler time. Handler also includes input checks and database work.
Publication includes the final lease transaction. Retry scheduling, stale attempts
and supersession are counted separately. Missing numbers are unknown.

On a disposable database, take an aggregate queue snapshot at both boundaries.

```sh
psql -X -v ON_ERROR_STOP=1 -v start_utc='2026-12-22 04:00:00' \
  -v end_utc='2026-12-22 04:30:00' -f tools/acquisition-eval/recognition_window.sql
```

Choose the half-open UTC creation window of the workload. Linked handoff time
starts at completion of the specific upstream job in the request. Older rows
without provenance stay unknown. Elapsed job time includes waiting and execution.
The photo-ready interval can include later manual reprocessing. Inspect first
attempts and retries separately in the worker report. Pending age covers jobs
already available at sampling. Jobs that never reached admission have no row.

Count pending/unclaimed work separately at the boundaries. Compare wall time from
durable input to first and last reviewable results, CPU usage deltas per completed
card, connection peaks, query volume, worker restarts, memory peaks and throttle
counters over the same interval. Include canceled and still waiting jobs in the
denominator. Never infer a wait from two unrelated median values.

## Optional maintenance and recovery (#1388, #1389, #1391)

Use the same visual image, CPU capabilities and public reference generation for
the builder and workers. Existing installations keep their ordinary stop →
pull/update → start path. The reader computes features from verified pixels
when a file is missing or incompatible. No extra disk allocation, change to
worker counts or startup rebuild is required. Work saved by prepared features
depends on the coverage of the local store. **Both build budgets default to
zero.** A software update alone does not populate the store.

For a local pilot, first check free space on the index filesystem, any share
minimum, maintenance overlap and rollback needs. With only the existing public
reference, model, index and maintenance mounts available to the maintenance
container, a bounded offline example is

```sh
python /eval/catalog_refresh.py --references /visual/references \
  --index /visual/index --state /visual/maintenance --models /visual/models \
  --features-only --printing-features-mib 512 --visual-features-mib 256
```

These example budgets are separate and expressed in MiB. The command needs a
published complete index and uses no network or uploads. No edits to installed
Compose files are implied. With the normal maintenance command, including
the two budgets without `--features-only` prepares features after any successful
refresh, including an unchanged one. The index writer lock serializes passes.
Keep the feature pass on demand until its measured resource cost fits the host.
Do not schedule it during an interactive scan session.

The builder verifies public inputs. It writes sibling files below the index
in `printing-sift-v1` and `visual-sift-v1`. Each file covers one face, image
digest and extractor. The binary format stores float32 coordinates in original
order and exactly representable byte descriptors. The reader checks length,
identity, integrity and coordinate bounds before rebuilding float32 descriptors.
Printing uses 1,000 × 1,397 registration with a 2,500-feature target. Visual
search uses up to 1,400 pixels on the long edge and a 1,000-feature target.
They cannot consume each other's entries. Keep writes limited to trusted
maintenance processes. The checksum detects corruption and does not authenticate
an untrusted writer. Workers keep the public data mounts read-only.

Budget accounting includes existing files and room for one worst-case temporary
entry. Filesystem overhead and retained previous generations need extra space.
The writer also leaves at least 1 GiB of free space at its last preflight.
Partial coverage is valid. Repeat to resume. Unpublished scratch files are
retired under the writer lock. Existing generations remain readable and count
against the budget. A full budget stops new work. Reclaim obsolete optional
files only after checking reader and rollback references.

A failed feature pass never replaces the index. A preceding successful
catalog publication remains independently valid. For recovery, stop optional
maintenance and use the verified original index and references without these
two optional directories. An older reader ignores them. No private photo
features are persisted by this mechanism.

## Reproduce the comparisons

Use the visual worker dependencies and the project's Keyrune assets. Run one
workload at a time from a checkout. The benchmark scripts build temporary
synthetic fixtures. Warm means a repeat with the in-process LRU retained.
Operating-system filesystem caches are not flushed. No production inputs are
needed. Python's Unix resource module is used by the Linux evaluation entrypoint.

```sh
python tools/acquisition-eval/benchmark_printing_features.py --faces 1
python tools/acquisition-eval/benchmark_printing_features.py --faces 12
python tools/acquisition-eval/benchmark_printing_features.py --faces 24 --repeats 1
python tools/acquisition-eval/benchmark_visual_queue.py --jobs 100 --repeats 3
python tools/acquisition-eval/benchmark_visual_queue.py --width 672 --jobs 4 --repeats 1
python tools/acquisition-eval/printing_scope_replay.py
```

The comparison fails if evidence differs, including ranking and abstentions.
The visual fixture holds embeddings and geometry constant, rotates four groups
of 40 public-style synthetic faces through a 128-entry cache and times completion
from a shared starting point. This deliberately exposes misses. It does not
measure encoder latency, database admission or live user wait.

## Candidate selection decision (#1392)

Keep the full current fallback. The two archived reports cover the same 124
development scans with 123 identified labels. Copy grouping is unknown. Even
with access to the *final* reordered ranks, keeping only the first result
would drop four correct candidates. Keeping two loses two. Keeping eleven
still loses one. In the earlier ordering, five nonconflicting readable stamp
observations had the correct answer beyond first place. A stamp alone cannot
select a printing. The replay checks pairing, label version and descriptor
before comparing counts. Never use a label or final rank to route a live job.

No new narrowing rule meets the independent evidence gate. Existing exact
identifier checks, broad fallback, manual review and all visible alternatives
stay unchanged. Revisit only with independently grouped difficult examples
and a prospective policy that preserves all correct alternatives, including
shared art, stamps, languages, manual crops, unusual layouts and second faces.
The savings measured here come from feature reuse alone.

## Worker allocation experiment (#1393)

Only on a disposable local PostgreSQL database named `recognition_capacity_1386`
on 127.0.0.1, apply migrations and run
`MTG_LOCAL_QUEUE_REPLAY=1 npx tsx scripts/benchmark-recognition-capacity.ts`.
The fixture requires zero existing processing jobs. It exercises real fair
claims, transactions and publications across four owners with 70/10/10/10
work items. The service times are delays scaled to 1/100 using #1386 medians
and a separate sensitivity scenario halving image service time. It compares
the existing allocation with moving one OCR slot to visual, catalog or
printing. Each condition requires 400 successful publications on first
attempts, progress for all owners, zero stock creation and cleanup.

These simulated delays cannot measure native CPU, container memory, web tail
latency or scanner accuracy. The session-count probe is only a concurrent
database read. Preserve installed worker counts until a comparable full
runtime with representative inputs, normal web traffic and resource counters
meets the predeclared gates. Retain the prior settings for rollback if an
individually authorized change degrades the queue or site. Do not infer
production acceptance from a merge or a replay.

## Local results, December 21, 2026

The first paired printing run used 6048a44b, Python 3.10.6 on Windows,
OpenCV 4.12.0, NumPy 2.2.6, Pillow 11.3.0 and one OpenCV thread. There were
zero evidence mismatches in 28 observations. Each pair used the same pixels,
full registration and review logic, toggling only the feature directory.

| Faces | Paired cold runs | Fresh wall median | Prepared wall median | Fresh CPU median | Prepared CPU median |
|---|---:|---:|---:|---:|---:|
| 1 | 3 | 1.198 s | 0.817 s | 1.203 s | 0.828 s |
| 12 | 3 | 8.485 s | 3.965 s | 8.469 s | 3.906 s |
| 24 | 1 | 15.682 s | 6.476 s | 15.562 s | 6.438 s |

For 12 faces, the repeat medians with the LRU retained were 8.298 and
4.325 seconds. The repeated set exceeded the 64 MiB array budget. The
12-face build took 4.688 seconds and used 4,081,313 bytes including its
lock file. At this sample's density, 112,474 faces (a historical library
size) would require roughly 35.6 GiB for printing plus 14.2 GiB for visual
features, excluding filesystem overhead. Keeping two sets could require
about 100 GiB. This is a sizing illustration based on synthetic textures.
Measure a pilot before selecting coverage. Generating every descriptor
moves work into maintenance and may increase total CPU for rarely used
references. A high cache hit rate inside a small batch reduces the benefit.

The first two 100-job visual trials on 1e7ae928 used a deterministic
144-pixel-wide input and a fixed encoder, reversing the order for the second
trial. Both returned identical candidate observations across the two paths.
The Windows harness supplied an empty import for the unused Unix resource
module. Linux CI exercises the worker imports directly.

| Trial | Prepared | First | Completion median | Completion p95 | Last | CPU total |
|---|---|---:|---:|---:|---:|---:|
| 1 | No | 2.45 s | 122.44 s | 247.28 s | 261.02 s | 259.52 s |
| 1 | Yes | 1.21 s | 60.15 s | 114.21 s | 120.30 s | 119.78 s |
| 2 | Yes | 1.23 s | 60.73 s | 115.20 s | 121.32 s | 120.70 s |
| 2 | No | 2.82 s | 137.08 s | 259.00 s | 272.40 s | 270.91 s |

See [PR #1395](https://github.com/sefaction/MTG-Archives/pull/1395) for
subsequent run evidence and limits. The timing gates apply separately to
local comparisons and any later full-stack acceptance. These observations
cannot establish deployment, sustained memory headroom or review latency
on a different machine.
