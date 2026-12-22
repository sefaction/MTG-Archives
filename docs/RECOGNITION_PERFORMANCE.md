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

Count pending/unclaimed work separately at the boundaries. Compare wall time from
durable input to first and last reviewable results, CPU usage deltas per completed
card, connection peaks, query volume, worker restarts, memory peaks and throttle
counters over the same interval. Include canceled and still waiting jobs in the
denominator. Never infer a wait from two unrelated median values.
