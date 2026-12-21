# Catalogue and search performance

The two JMeter plans exercise the product API journey. [Measured results](RESULTS.md)
include a reproducible local baseline. The [fixture](server.mjs) validates the request
shape and filters a two-item catalogue in memory. It shares the generator's host
and has no production database, network path, authentication or rate limiter.
Use these measurements to check the harness and compare repeat runs on the same host.

## Run locally

Install Node.js 22.18+, dependencies with `npm ci`, Apache JMeter 5.6.3 and Java.
Set `JMETER_BIN` to the executable if it is outside PATH and
`~/Tools/apache-jmeter-5.6.3/bin/jmeter`. Run from the repository root.

| Command | Purpose |
| --- | --- |
| `npm run perf:check` | Check the plan schedule, parser, statistics and decision rules without network requests |
| `npm run perf -- load --smoke` | Two users, one second ramp, ten seconds total |
| `npm run perf -- stress --smoke` | All three groups start together, two users each, ten seconds total |
| `npm run perf -- load --pilot` | Local rehearsal, 120 users, 15 seconds ramp and 30 seconds hold |
| `npm run perf -- load` | Full 17-minute [load plan](plans/load-test.jmx) |
| `npm run perf -- stress` | Full 18-minute [stress plan](plans/stress-test.jmx) |
| `npm run perf:report -- performance/results/<run-directory>` | Recompute JSON and Markdown from a completed run using current budgets |

The runner starts and closes the local fixture on 127.0.0.1 port 9095. Run one
profile at a time. Leave PERF_ORIGIN unset for local runs. Only set it to the
origin of a dedicated service authorized for this load. It must support the
same requests and test data. Never target a public demo with these profiles.
Check generator CPU, memory, JVM pauses, open connections and target health.
Stop if either side becomes unhealthy. Smoke and pilot results only validate wiring.

For GUI inspection, start `node performance/server.mjs`, open either plan in
JMeter and inspect the Thread Groups, HTTP Request Defaults, timer and assertions.
Use CLI mode for measurements. Each plan is self-contained and defaults to loopback.
Host, protocol and port are JMeter properties. A plan opened directly uses its full schedule.

## Journey and checks

Each closed-loop virtual user waits a uniformly random 1–3 seconds before
**each** request. The loop alternates the following operations with keep-alive
enabled, no redirects, 3-second connection and 5-second response timeouts.

| Order | Request | Checks |
| --- | --- | --- |
| 1 | GET /api/productsList | HTTP 200, JSON responseCode 200 and a positive first product ID |
| 2 | POST /api/searchProduct with form field search_product=tshirt | Same checks plus first product category Tshirts |

A user may stop between requests, so the mix is approximately 1:1. The
[functional API suite](../tests/api/features/search.feature) compares every
matching product. The JMeter assertions keep per-request overhead small.
For average response time R seconds, estimated total requests per second
are users / (2 + R). At R = 0.5 s, expect about 48 req/s at 120 users and
180 req/s at 450. Each endpoint receives roughly half. Slow responses reduce
the offered rate in this closed model.

## Scenario catalogue

The workload and thresholds are engineering assumptions. Calibrate them against
observed traffic and service objectives before using them for release decisions.

| Scenario | Schedule | Evaluation |
| --- | --- | --- |
| Baseline · design | 5 users, ramp 5 s and hold 55 s | Establish median, p95, p99 and req/s before a campaign. Investigate any error. |
| Load · implemented | Ramp 0 → 120 over 2 min, hold 15 min | Check sustained latency and failures at expected load. |
| Stress · implemented | Add 100, 150 and 200 users at minutes 0, 4 and 8. Ramp each group for 60 s. Remove both additions at minute 14. End at minute 18. | Identify the first failing hold, detect a throughput plateau and compare recovery with the initial 100-user hold. |
| Spike · design | Ramp to 40 in 30 s. At minute 2 add 360 in 5 s, hold 60 s, return to 40 until minute 7. | Burst p95 ≤ 2 s, recovery p95 ≤ 1 s within 2 min of the drop. |
| Soak · design | Ramp for 3 min, hold 80 users for 4 h | Compare first and last steady 30 min. Investigate p95 growth above 20%, resource growth and connection leaks. |
| Capacity · design | Start at 50, add 50 per stage to 450. Each stage has a 1 min ramp and 4 min hold. | Stop at the first hold with p95 above 1 s or errors ≥ 1%. Recheck the last passing stage before treating it as sustainable. |

## How a run is judged

The [analyzer](utils/analyze-jtl.mjs) reads the archived JMX schedule and JTL
start timestamps, anchored to JMeter's first Thread Group start. The runner
stores the epoch in run.json so reports can be replayed across time zones.
Thresholds live in [config/thresholds.json](config/thresholds.json).

- Overall, each endpoint, each hold and each endpoint within that hold must
  have samples, error rate below 1% and p95 ≤ 1,000 ms for load or 2,000 ms
  for stress. Holds must reach their target user count. A duration mismatch
  beyond the sample coverage tolerance also fails the run.
- For full stress, throughput must grow at least 5% between successive
  increasing holds. Recovery at 100 users must deliver at least 90% of initial
  steady throughput. Recovery p95 may grow by at most 20% or 5 ms, whichever
  allows more room. The absolute allowance accommodates millisecond rounding
  on loopback. These are configurable local budgets.
- Ramp and 30-second window flags are diagnostic. Read the first p95 breach
  separately from the first error-rate breach. A brief spike can disappear
  in an aggregate. Inspect failed requests alongside latency because a fast
  HTTP error can lower response percentiles.
- The report uses nearest-rank percentiles across all attempts, including
  failures. Req/s uses scheduled seconds, including think time before the
  first request. JMeter dashboard figures may differ due to percentile
  interpolation or the observation interval. Compare reports using one method.

## Evidence

Each timestamped results directory contains plan.jmx, run.json, samples.jtl,
jmeter.log, dashboard/index.html, analysis.json and RESULTS.md. A failed
performance check returns a nonzero exit code after writing the reports.
An execution error may leave incomplete artifacts. Review dashboards locally
and remove sensitive URLs before sharing any external run. The curated local
evidence uses compressed JTL files and omits the generated dashboard assets.
