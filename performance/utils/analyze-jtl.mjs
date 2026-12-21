import { parse } from 'csv-parse/sync';
import budgets from '../config/thresholds.json' with { type: 'json' };

const endpoints = ['GET /api/productsList', 'POST /api/searchProduct'];

export function readSamples(csv) {
  const rows = parse(csv, { columns: true, bom: true, skip_empty_lines: true });
  if (!rows.length) throw new Error('Empty JTL');
  return rows.map((row, i) => {
    const { timeStamp, elapsed, allThreads, label, success, responseCode } = row;
    if (![timeStamp, elapsed, allThreads].every(n => /^\d+$/.test(n))
        || !responseCode || !endpoints.includes(label) || !['true', 'false'].includes(success)) {
      throw new Error('Invalid JTL sample ' + (i + 1));
    }
    const error = success === 'true' && responseCode === '200' ? null
      : responseCode === '200' ? 'Assertion failure'
      : /^\d+$/.test(responseCode) ? 'HTTP ' + responseCode
      : responseCode.replace(/^Non HTTP response code: /, '');
    return { start: Number(timeStamp), ms: Number(elapsed), users: Number(allThreads), label, error };
  }).sort((a, b) => a.start - b.start);
}

export function summarize(rows, seconds) {
  const times = rows.map(r => r.ms).sort((a, b) => a - b);
  const n = rows.length;
  const percentile = p => times[Math.ceil(n * p / 100) - 1] ?? null;
  const failures = rows.filter(r => r.error).length;
  return {
    samples: n, failures, errorPct: n ? 100 * failures / n : null,
    mean: n ? times.reduce((a, b) => a + b, 0) / n : null,
    median: percentile(50), p90: percentile(90), p95: percentile(95), p99: percentile(99),
    max: times.at(-1) ?? null, rps: n / seconds,
    peak: rows.reduce((max, r) => Math.max(max, r.users), 0),
  };
}

// Read the actual schedule from the archived plan, including smoke and pilot overrides.
export function schedule(plan) {
  const groups = [...plan.matchAll(/<ThreadGroup [^>]*>([\s\S]*?)<\/ThreadGroup>/g)].map(([, xml]) => {
    const get = key => Number(xml.split('name="ThreadGroup.' + key + '">')[1]?.split('<')[0]);
    const start = get('delay');
    return { start, ready: start + get('ramp_time'), end: start + get('duration'), users: get('num_threads') };
  });
  const bounds = [...new Set(groups.flatMap(g => [g.start, g.ready, g.end]))].sort((a, b) => a - b);
  if (!groups.length || bounds.some(t => !Number.isFinite(t))) throw new Error('Invalid thread schedule');
  return bounds.slice(0, -1).map((from, i) => {
    const active = groups.filter(g => g.start <= from && from < g.end);
    const users = active.reduce((n, g) => n + g.users, 0);
    const ramp = active.some(g => g.ready > from);
    const recovery = groups.some(g => g.end <= from);
    const name = ramp ? 'Ramp to ' : recovery ? 'Recovery at ' : 'Hold at ';
    return { name: name + users, from, to: bounds[i + 1], users, ramp, recovery };
  });
}

export function analyze(rows, phases, run, limits = budgets) {
  const { profile, mode, startMs } = run;
  const duration = phases.at(-1).to;
  if (!Number.isFinite(startMs) || !limits.p95Ms[profile]) throw new Error('Invalid run metadata');
  const reasons = [];
  const window = (from, to) => rows.filter(r =>
    r.start >= startMs + from * 1000 && (to === duration || r.start < startMs + to * 1000));
  const measured = rows.map(r => (r.start - startMs) / 1000);
  if (measured[0] < 0 || measured[0] > 5 || measured.at(-1) < duration - 5 || measured.at(-1) > duration + 2)
    reasons.push('Sample coverage does not match the schedule');
  const issues = s => {
    if (!s.samples) return ['no samples'];
    const flags = [];
    if (s.errorPct >= limits.maxErrorPercentExclusive) flags.push('error rate');
    if (s.p95 > limits.p95Ms[profile]) flags.push('p95');
    return flags;
  };
  function evaluate(name, group, seconds, gate = true) {
    const stats = summarize(group, seconds);
    const flags = issues(stats);
    if (gate && flags.length) reasons.push(name + ' — ' + flags.join(', '));
    return { name, ...stats, flags };
  }
  const total = evaluate('Overall', rows, duration);
  const requests = endpoints.map(label => evaluate(label, rows.filter(r => r.label === label), duration));
  const intervals = [];
  for (let from = 0; from < duration; from += 30) {
    const to = Math.min(duration, from + 30);
    intervals.push(evaluate(from + '–' + to, window(from, to), to - from, false));
  }
  const stages = phases.map(phase => {
    const { name, from, to, ramp, users } = phase;
    const group = window(from, to);
    const stats = evaluate(name, group, to - from, !ramp);
    if (!ramp && !group.some(r => r.users === users)) reasons.push(name + ' — target concurrency missing');
    const byRequest = endpoints.map(label => evaluate(name + ' / ' + label,
      group.filter(r => r.label === label), to - from, !ramp));
    return { ...phase, ...stats, byRequest };
  });
  const findings = [];
  const holds = stages.filter(s => !s.ramp);
  if (profile === 'stress' && mode === '--full') {
    const initial = holds[0], recovery = holds.at(-1);
    if (!recovery?.recovery || initial.users !== recovery.users || holds.length < 4)
      reasons.push('Missing stress or recovery stage');
    else {
      const rule = limits.recovery;
      const ceiling = Math.max(initial.p95 * rule.maxP95Ratio, initial.p95 + rule.p95ToleranceMs);
      const floor = initial.rps * rule.minThroughputRatio;
      findings.push('Recovery p95 ' + recovery.p95 + ' ms (limit ' + ceiling.toFixed(2)
        + ' ms), throughput ' + recovery.rps.toFixed(2) + ' req/s (minimum ' + floor.toFixed(2) + ').');
      if (recovery.p95 > ceiling || recovery.rps < floor) reasons.push('Recovery outside budget');
      for (let i = 1; i < holds.length - 1; i++) {
        const growth = holds[i].rps / holds[i - 1].rps - 1;
        findings.push(holds[i].name + ' — throughput change ' + (growth * 100).toFixed(1) + '%.');
        if (growth < limits.minThroughputGrowth) reasons.push(holds[i].name + ' — throughput plateau');
      }
    }
  }
  const failures = new Map();
  for (const r of rows) {
    if (!r.error) continue;
    const key = r.label + ' / ' + r.error;
    if (!failures.has(key)) failures.set(key, { key, count: 0, first: (r.start - startMs) / 1000, users: r.users });
    failures.get(key).count++;
  }
  return { run, limits, duration, total, requests, stages, intervals, findings,
    failures: [...failures.values()], reasons, passed: reasons.length === 0 };
}
