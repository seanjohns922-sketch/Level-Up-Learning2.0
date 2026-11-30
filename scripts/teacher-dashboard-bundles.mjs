// Uncompressed build metadata, not browser transfer or latency measurements.
import fs from 'node:fs';
import vm from 'node:vm';
const route = '/teacher/dashboard/page';
const context = {};
vm.runInNewContext(fs.readFileSync(`.next/server/app${route}_client-reference-manifest.js`, 'utf8'), context);
const entry = Object.entries(context.__RSC_MANIFEST[route].clientModules)
  .find(([key]) => key.endsWith('/app/teacher/dashboard/page.tsx'));
if (!entry) throw Error('Dashboard client boundary missing');
const files = [...new Set(entry[1].chunks.filter(file => file.endsWith('.js')))];
const loadable = JSON.parse(fs.readFileSync('.next/react-loadable-manifest.json', 'utf8'));
const deferred = Object.fromEntries(['StrandStudentsPanel', 'WholeMathsDiagnosticPanel', 'CurriculumExplorer'].map(name =>
  [name, loadable[`app/teacher/dashboard/page.tsx -> @/components/teacher/${name}`]?.files ?? []]));
const all = new Set([...files, ...Object.values(deferred).flat().filter(file => file.endsWith('.js'))]);
const size = paths => [...paths].reduce((sum, file) => sum + fs.statSync(`.next/${decodeURIComponent(file)}`).size, 0);
console.log(JSON.stringify({ initialReferencedBytes: size(files), withOptionalTabsBytes: size(all), files, deferred,
  note: 'Client-reference manifest JS sizes; not full-page transfers or device timings.' }, null, 2));
