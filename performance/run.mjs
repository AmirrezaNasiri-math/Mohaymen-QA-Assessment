import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { report } from './utils/report.mjs';
import { startFixture } from './server.mjs';

const profile = process.argv[2] ?? 'load';
const mode = process.argv[3] ?? '--full';
if (process.argv.length > 4 || !['--full', '--smoke', '--pilot'].includes(mode)) {
  throw new Error('Choose a single mode: --full, --smoke or --pilot');
}
if (mode === '--pilot' && (profile !== 'load' || process.env.PERF_ORIGIN)) {
  throw new Error('The pilot uses the load profile and local fixture only');
}
const root = fileURLToPath(new URL('.', import.meta.url));
if (!['load', 'stress'].includes(profile)) throw new Error('Choose load or stress');
const plan = readFileSync(root + 'plans/' + profile + '-test.jmx', 'utf8');
const groups = plan.match(/<ThreadGroup /g).length;
const target = new URL(process.env.PERF_ORIGIN || 'http://127.0.0.1:9095');
if (!['http:', 'https:'].includes(target.protocol) || target.href !== target.origin + '/') {
  throw new Error('PERF_ORIGIN must be a plain HTTP(S) origin');
}
const dir = root + 'results/' + profile + mode.slice(1) + '-' + Date.now();
mkdirSync(dir, { recursive: true });
const overrides = mode === '--pilot'
  ? { num_threads: 120, ramp_time: 15, duration: 45, delay: 0 }
  : { num_threads: 2, ramp_time: 1, duration: 10, delay: 0 };
const scaled = plan.replace(/(ThreadGroup\.(num_threads|ramp_time|duration|delay)">)\d+/g,
  (_, prefix, key) => prefix + overrides[key]);
writeFileSync(dir + '/plan.jmx', mode === '--full' ? plan : scaled);
const local = homedir() + '/Tools/apache-jmeter-5.6.3/bin/jmeter';
const jmeter = process.env.JMETER_BIN || (existsSync(local) ? local : 'jmeter');
const fixture = process.env.PERF_ORIGIN ? undefined : await startFixture();
writeFileSync(dir + '/run.json', JSON.stringify({
  profile, mode, groups, origin: target.origin, localFixture: Boolean(fixture),
}, null, 2));
try {
  console.log(profile, target.origin, fixture ? '(local fixture)' : '(external test environment)', dir);
  const child = spawn(jmeter, [
    '-n', '-t', 'plan.jmx', '-l', 'samples.jtl', '-j', 'jmeter.log', '-e', '-o', 'dashboard',
    '-Jhost=' + target.hostname, '-Jprotocol=' + target.protocol.slice(0, -1),
    '-Jport=' + (target.port || (target.protocol === 'https:' ? 443 : 80)),
  ], { cwd: dir, stdio: 'inherit' });
  const [code] = await once(child, 'close');
  if (code !== 0) throw new Error('JMeter failed. Check ' + dir + '/jmeter.log');
  if (!report(dir).passed) process.exitCode = 1;
} finally {
  fixture?.close();
}
