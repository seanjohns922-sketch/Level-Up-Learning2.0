// Read-only resource context for the fixed isolated stack. No credentials,
// container environments, network addresses or production targets are captured.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { localDir } from './local-config.mjs';

const docker = args => execFileSync('docker', args, { encoding: 'utf8', timeout: 30_000 }).trim();
const names = ['db', 'rest', 'auth', 'kong', 'realtime'].map(service => `supabase_${service}_reliq-scale-local`);
const engine = JSON.parse(docker(['info', '--format', '{"cpus":{{.NCPU}},"memoryBytes":{{.MemTotal}},"serverVersion":{{json .ServerVersion}}}']));
const containers = names.map(name => ({
  name,
  ...JSON.parse(docker(['inspect', '--format', '{"image":{{json .Config.Image}},"running":{{.State.Running}},"startedAt":{{json .State.StartedAt}},"restartCount":{{.RestartCount}},"memoryLimitBytes":{{.HostConfig.Memory}},"memorySwapLimitBytes":{{.HostConfig.MemorySwap}},"nanoCpus":{{.HostConfig.NanoCpus}},"cpuQuota":{{.HostConfig.CpuQuota}},"cpuPeriod":{{.HostConfig.CpuPeriod}},"cpuSet":{{json .HostConfig.CpusetCpus}}}', name])),
}));
const statsStartedAt = new Date().toISOString();
const stats = docker(['stats', '--no-stream', '--format', '{"name":{{json .Name}},"cpuPercent":{{json .CPUPerc}},"memoryUsage":{{json .MemUsage}},"memoryPercent":{{json .MemPerc}},"pids":{{json .PIDs}}}', ...names])
  .split('\n').filter(Boolean).map(line => JSON.parse(line));
const report = {
  at: new Date().toISOString(),
  environment: 'isolated local Docker resource snapshot; no load generated',
  commit: execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(),
  runtime: { node: process.version, platform: process.platform, arch: process.arch },
  host: { logicalCpus: os.cpus().length, totalMemoryBytes: os.totalmem(), freeMemoryBytes: os.freemem(), loadAverage: os.loadavg() },
  engine, containers, statsStartedAt, stats,
  limitations: [
    'A point-in-time observation, not a controlled or reserved resource allocation.',
    'Zero explicit container CPU/memory limits means no per-container cap; Docker VM and host limits still apply.',
    'Host free memory is not available memory or memory pressure; cached/reclaimable memory is not classified here.',
    'Docker stats units and CPU percentages are retained as reported; not browser latency or capacity.',
    'Other host processes and containers may compete for resources; their identities and data are not collected.',
    'Capture before and after each workload; compare configurations before interpreting timing differences.',
  ],
};
fs.mkdirSync(localDir, { recursive: true });
const destination = path.join(localDir, `resource-snapshot-${Date.now()}.json`);
fs.writeFileSync(destination, JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify(report, null, 2));
console.log(`Saved ${path.relative(process.cwd(), destination)}`);
