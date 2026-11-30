// Build metadata only: this is not a browser transfer or latency measurement.
import fs from 'node:fs';
import vm from 'node:vm';

const shells = {
  'pattern-peaks': ['pattern-peaks/PatternPeaksLessonShell', 'lesson/Year2LessonEngine'],
  starpath: ['starpath/StarpathLessonShell', 'PracticeRunner'],
  statistica: ['statistica/StatisticaLessonShell', 'PracticeRunner'],
  'chance-hollow': ['chance-hollow/ChanceHollowLessonShell', 'PracticeRunner'],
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
const total = new Set([...files, ...(engine?.files ?? []).filter(file => file.endsWith('.js'))]);
const size = paths => [...paths].reduce((sum, file) => sum + fs.statSync(`.next/${decodeURIComponent(file)}`).size, 0);
console.log(JSON.stringify({
  shellReferencedBytes: size(files),
  shellAndEngineBytes: size(total),
  files,
  deferredEngineFiles: engine?.files ?? [],
  note: 'Client-reference manifest JS sizes, not measured browser transfers or timings.',
}, null, 2));
