// Build metadata only: this is not a browser transfer or latency measurement.
import fs from 'node:fs';
import vm from 'node:vm';
import { gzipSync } from 'node:zlib';

const shells = {
  'pattern-peaks': ['pattern-peaks/PatternPeaksLessonShell', 'pattern-peaks/PatternLessonEngine'],
  starpath: ['starpath/StarpathLessonShell', 'starpath/StarpathPracticeRunner'],
  statistica: ['statistica/StatisticaLessonShell', 'statistica/StatisticaPracticeRunner'],
  'chance-hollow': ['chance-hollow/ChanceHollowLessonShell', 'chance-hollow/ChancePracticeRunner'],
};
const realm = process.argv[2] ?? 'pattern-peaks';
if (!Object.hasOwn(shells, realm)) throw new Error('Choose pattern-peaks, statistica, chance-hollow or starpath');
const [shellPath, enginePath] = shells[realm];
const route = `/${realm}/lesson/[level]/[week]/[lesson]/page`;
const context = {};
vm.runInNewContext(fs.readFileSync(`.next/server/app${route}_client-reference-manifest.js`, 'utf8'), context);
const manifest = context.__RSC_MANIFEST[route];
// Starpath's client boundary is its level wrapper; the shell is nested within it.
const boundaryPath = realm === 'starpath' ? 'starpath/StarpathGroundLesson' : shellPath;
const shell = Object.entries(manifest.clientModules).find(([key]) =>
  key.endsWith(`/components/${boundaryPath}.tsx`));
if (!shell) throw new Error(`${realm} shell is missing from the build`);
const files = [...new Set(shell[1].chunks.filter(file => file.endsWith('.js')))];
const loadable = JSON.parse(fs.readFileSync('.next/react-loadable-manifest.json', 'utf8'));
const engine = loadable[`components/${shellPath}.tsx -> @/components/${enginePath}`];
if (!engine) throw new Error(`${realm} deferred engine is missing from the build`);
const total = new Set([...files, ...engine.files.filter(file => file.endsWith('.js'))]);
const incremental = [...total].filter(file => !files.includes(file));
const measurements = new Map([...total].map(file => {
  const bytes = fs.readFileSync(`.next/${decodeURIComponent(file)}`);
  return [file, { file, bytes: bytes.length, gzipBytes: gzipSync(bytes).length }];
}));
const size = (paths, field = 'bytes') => [...paths].reduce((sum, file) => sum + measurements.get(file)[field], 0);
console.log(JSON.stringify({
  realm, route,
  buildId: fs.readFileSync('.next/BUILD_ID', 'utf8').trim(),
  shellReferencedBytes: size(files),
  shellAndEngineBytes: size(total),
  shellReferencedGzipBytes: size(files, 'gzipBytes'),
  shellAndEngineGzipBytes: size(total, 'gzipBytes'),
  incrementalEngineBytes: size(incremental),
  incrementalEngineGzipBytes: size(incremental, 'gzipBytes'),
  largestReferencedChunks: [...measurements.values()].sort((a, b) => b.gzipBytes - a.gzipBytes).slice(0, 5),
  files,
  deferredEngineFiles: engine.files,
  note: 'Client-boundary manifest JS references, not all route dependencies or measured browser transfers/timings. Gzip is estimated per file; incremental engine sizes exclude shell-shared chunks. Media, CSS, hydration and later imports are excluded.',
}, null, 2));
