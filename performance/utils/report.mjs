import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { analyze, readSamples, schedule } from './analyze-jtl.mjs';

const fixed = value => value == null ? '—' : value.toFixed(2);
function table(rows) {
  return [
    '| Group | Samples | Failed | Error % | Mean | p50 | p90 | p95 | p99 | Max | Req/s | Peak VUs | Flags |',
    '|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|',
    ...rows.map(s => '| ' + [s.name, s.samples, s.failures, fixed(s.errorPct), fixed(s.mean),
      s.median, s.p90, s.p95, s.p99, s.max, fixed(s.rps), s.peak, s.flags.join(', ') || '—'].join(' | ') + ' |'),
  ].join('\n');
}

export function markdown(result) {
  const { run, total, stages, requests, intervals, reasons, findings, failures, duration, limits } = result;
  const lines = [
    '# ' + run.profile.toUpperCase() + ' · ' + run.mode.slice(2) + ' · ' + (result.passed ? 'PASS' : 'FAIL'),
    new Date(run.startMs).toISOString() + ' · ' + duration + ' scheduled seconds · ' + run.origin,
    run.localFixture ? 'Local fixture and generator share one host. These figures measure the local harness only.'
      : 'External target. Results include network and generator overhead.',
    run.mode === '--full' ? '' : '**Short validation run. Exclude from capacity estimates.**',
    'Latency in milliseconds, nearest-rank percentiles. Rates use scheduled seconds. Errors include failed assertions.',
    'Criteria for the overall run, each endpoint and each hold (combined and per endpoint) are p95 ≤ '
      + limits.p95Ms[run.profile] + ' ms and errors < ' + limits.maxErrorPercentExclusive + '%.',
    ...reasons.map(r => '**Failed** — ' + r),
    '## Requests', table([total, ...requests]),
    '## Schedule', 'Ramp flags are diagnostic. Recovery is compared with the first steady hold.',
    table(stages.map(s => ({ ...s, name: s.from + '–' + s.to + ' s · ' + s.name }))),
    ...findings, '## Endpoints by phase', table(stages.flatMap(s => s.byRequest)),
    '## Failure breakdown',
    failures.length ? ['| Endpoint / cause | Count | First offset (s) | VUs at first failure |', '|---|---:|---:|---:|',
      ...failures.map(f => '| ' + [f.key.replaceAll('|', '/'), f.count, fixed(f.first), f.users].join(' | ') + ' |')
    ].join('\n') : 'No HTTP, transport or assertion failures were recorded.',
    '## Time windows', 'Window flags identify transient breaches independently of phase verdicts.',
  ];
  for (const flag of ['p95', 'error rate']) {
    const first = intervals.find(s => s.flags.includes(flag));
    lines.push('First ' + flag + ' breach — ' + (first ? first.name + ' s' : 'none observed') + '.');
  }
  return [...lines, table(intervals)].filter(Boolean).join('\n\n') + '\n';
}

export function report(dir) {
  const file = name => join(dir, name);
  const run = JSON.parse(readFileSync(file('run.json')));
  if (!run.startMs) {
    // Capture the scheduler clock before archiving, while still in JMeter's local time zone.
    const log = readFileSync(file('jmeter.log'), 'utf8');
    const match = log.match(/^(\d{4}-\d\d-\d\d \d\d:\d\d:\d\d,\d{3}).*Starting ThreadGroup: 1 :/m);
    if (!match) throw new Error('Missing JMeter scheduler start');
    run.startMs = Date.parse(match[1].replace(' ', 'T').replace(',', '.'));
    writeFileSync(file('run.json'), JSON.stringify(run, null, 2) + '\n');
  }
  const csv = existsSync(file('samples.jtl')) ? readFileSync(file('samples.jtl'))
    : gunzipSync(readFileSync(file('samples.jtl.gz')));
  const result = analyze(readSamples(csv), schedule(readFileSync(file('plan.jmx'), 'utf8')), run);
  writeFileSync(file('analysis.json'), JSON.stringify(result, null, 2) + '\n');
  writeFileSync(file('RESULTS.md'), markdown(result));
  console.table([result.total, ...result.requests].map(({ name, samples, failures, p95, p99, rps }) =>
    ({ name, samples, failures, p95, p99, rps: fixed(rps) })));
  console.log(result.passed ? 'PASS' : 'FAIL', file('RESULTS.md'), ...result.reasons);
  return result;
}

if (import.meta.main) {
  if (process.argv.length !== 3) throw new Error('Usage: npm run perf:report -- <run-directory>');
  if (!report(process.argv[2]).passed) process.exitCode = 1;
}
