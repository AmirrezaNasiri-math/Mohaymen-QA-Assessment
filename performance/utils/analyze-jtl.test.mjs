import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { analyze, readSamples, schedule, summarize } from './analyze-jtl.mjs';
import { markdown } from './report.mjs';

const plan = profile => schedule(readFileSync(new URL('../plans/' + profile + '-test.jmx', import.meta.url), 'utf8'));
const run = { profile: 'stress', mode: '--full', startMs: 0, localFixture: true, origin: 'http://localhost' };
const phases = plan('stress');
const requests = ['GET /api/productsList', 'POST /api/searchProduct'];

function samples() {
  return phases.flatMap(({ from, to, users }) =>
    Array.from({ length: (to - from) * users / 50 }, (_, i) => ({
      start: from * 1000 + i * 50000 / users, users, label: requests[i % 2], ms: 10, error: null,
    })));
}

test('the two plans preserve load, stepped stress and recovery schedules', () => {
  const tuples = rows => rows.map(s => [s.from, s.to, s.users, s.ramp]);
  assert.deepEqual(tuples(plan('load')), [[0, 120, 120, true], [120, 1020, 120, false]]);
  assert.deepEqual(tuples(phases), [
    [0, 60, 100, true], [60, 240, 100, false], [240, 300, 250, true],
    [300, 480, 250, false], [480, 540, 450, true], [540, 840, 450, false], [840, 1080, 100, false],
  ]);
  const result = analyze(samples(), phases, run);
  assert.deepEqual(result.reasons, []);
  assert.equal(result.intervals.length, 36);
  assert.equal(result.intervals[1].samples, 60);
});

test('parse quoted messages and distinguish assertion, server and transport failures', () => {
  const rows = readSamples([
    'timeStamp,elapsed,label,responseCode,success,allThreads,failureMessage',
    '2000,5,GET /api/productsList,503,false,80,unavailable',
    '1000,7,POST /api/searchProduct,200,false,20,"wrong, category"',
    '3000,10,GET /api/productsList,Non HTTP response code: java.net.SocketTimeoutException,false,100,',
  ].join('\n'));
  assert.deepEqual(rows.map(r => r.error), ['Assertion failure', 'HTTP 503', 'java.net.SocketTimeoutException']);
  assert.throws(() => readSamples('timeStamp,elapsed\n100,abc'));
  assert.throws(() => readSamples(''));
});

test('nearest rank and scheduled throughput', () => {
  const stats = summarize(Array.from({ length: 100 }, (_, ms) => ({ ms, users: 1 })), 50);
  assert.equal(stats.p95, 94);
  assert.equal(stats.p99, 98);
  assert.equal(stats.rps, 2);
});

test('first window breach and first error are distinct from aggregate verdict', () => {
  const rows = samples();
  rows[61].error = 'HTTP 503';
  const result = analyze(rows, phases, run);
  assert.equal(result.passed, true);
  assert.equal(result.failures[0].first, 30.5);
  assert.match(markdown(result), /First error rate breach — 30–60 s/);
});

test('phase and endpoint gates detect a masked regression at exactly 1% errors', () => {
  const rows = samples();
  const subset = rows.filter(r => r.start >= 300000 && r.start < 480000 && r.label === requests[0]);
  subset.splice(400).forEach(r => { r.label = requests[1]; });
  subset.slice(0, 4).forEach(r => { r.error = 'HTTP 503'; });
  const result = analyze(rows, phases, run);
  assert.deepEqual(result.total.flags, []);
  assert.ok(result.reasons.includes('Hold at 250 / GET /api/productsList — error rate'));
});

test('missing samples, insufficient throughput and slower recovery fail independently', () => {
  const rows = samples().filter(r => r.users !== 450 || r.start % 1000 < 200);
  rows.filter(r => r.start >= 840000).forEach(r => { r.ms = 30; });
  const result = analyze(rows, phases, run);
  assert.ok(result.reasons.includes('Recovery outside budget'));
  assert.ok(result.reasons.includes('Hold at 450 — throughput plateau'));
  assert.equal(analyze(rows.slice(0, 100), phases, run).passed, false);
});

test('a sample starting exactly at shutdown belongs to the final interval and phase', () => {
  const rows = samples();
  rows.push({ ...rows.at(-1), start: 1080000 });
  const result = analyze(rows, phases, run);
  for (const groups of [result.intervals, result.stages]) {
    assert.equal(groups.reduce((sum, group) => sum + group.samples, 0), rows.length);
  }
});
