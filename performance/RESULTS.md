# Catalogue and search · 20 December 2026

**Both full local runs passed.** The 450-user hold sustained 225.24 requests/s.
After reducing concurrency to 100 users, throughput returned to 50.07 requests/s
versus 49.96 initially. No failing hold or throughput plateau was observed.
These results verify the local journey, scheduler and reporting pipeline.
Capacity of the public API remains unknown.

## Recorded runs

| Run | Duration | Peak VUs | GET | POST | Failures | Overall req/s | p95 | p99 | Max |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| [Load](evidence/load/RESULTS.md) | 17 min | 120 | 28,836 | 28,775 | 0 | 56.48 | 2 ms | 2 ms | 20 ms |
| [Stress](evidence/stress/RESULTS.md) | 18 min | 450 | 64,206 | 63,968 | 0 | 118.68 | 1 ms | 2 ms | 21 ms |

The linked reports include the two endpoints by phase, 30-second windows,
first breaches, failure categories and measured concurrency. Neither run
exceeded the p95 or error-rate budgets in any 30-second window.

## Steady periods and recovery

| Profile | Scheduled seconds | Users | Samples | Req/s | p95 | Error % |
|---|---:|---:|---:|---:|---:|---:|
| Load | 120–1020 | 120 | 54,049 | 60.05 | 1 ms | 0 |
| Stress initial | 60–240 | 100 | 8,992 | 49.96 | 2 ms | 0 |
| Stress second | 300–480 | 250 | 22,492 | 124.96 | 1 ms | 0 |
| Stress peak | 540–840 | 450 | 67,571 | 225.24 | 1 ms | 0 |
| Stress recovery | 840–1080 | 100 | 12,016 | 50.07 | 1 ms | 0 |

Throughput grew by 150.1% and 80.3% on the two increases in concurrency.
At peak it closely followed the closed-model estimate of 450 / 2 ≈ 225 req/s,
because the two-second mean pause dominates the short loopback response time.
The 100-user recovery period cleared both the 44.96 req/s floor and the 7 ms
p95 ceiling. This measures a return to baseline after a scheduled reduction.
No outage occurred, so the run cannot establish recovery from an actual failure.

## Method and limitations

JMeter 5.6.3, OpenJDK 25.0.4.1 and Node.js 22.22.1 ran on Ubuntu 26.04 LTS.
Load and Stress ran sequentially against the local in-memory fixture.
A separate ten-second negative check ran on another loopback port during Load.
Its 14 HTTP 503 responses and 9 invalid-category responses were correctly
classified and failed that check. Those samples are excluded from both runs.
The extra process briefly shared generator resources.

The sample counts and failures match JMeter's dashboard totals. Time windows
use the first scheduler start and include the shutdown boundary in the last
window. Each run was measured once. Millisecond rounding, shared CPU and the
small catalogue limit interpretation. No claim about an external service,
its bottleneck or a maximum sustainable user count follows from this campaign.

## Reproduce the analysis

After npm ci, run the following from the project root. Each command reads the
archived plan, run metadata and compressed raw JTL, then rewrites the Markdown
and JSON reports with the current [thresholds](config/thresholds.json).

```sh
npm run perf:check
npm run perf:report -- performance/evidence/load
npm run perf:report -- performance/evidence/stress
```

See the [workload design and execution guide](README.md) to start a new campaign.
