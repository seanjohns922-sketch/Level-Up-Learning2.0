import fs from 'node:fs';
import ts from 'typescript';
const cache=new Map();
// Shared libraries the Measurement Level 7 generator imports, by module name.
const LIBS={'level7-quiz':'lib/level7-quiz.ts','display-text':'lib/display-text.ts','level7-text':'lib/level7-text.ts','level7-option-shuffle':'lib/level7-option-shuffle.ts'};
export function loadMeasurement7(name){
 if(!['curriculum','questions','polygonVisual','pictures',...Object.keys(LIBS)].includes(name))throw Error('Unexpected module');
 if(cache.has(name))return cache.get(name);
 const module={exports:{}};
 const js=ts.transpileModule(fs.readFileSync(LIBS[name]??`data/activities/year7Measurement/${name}.ts`,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 new Function('require','module','exports',js)(p=>loadMeasurement7(p.startsWith('@/lib/')?p.slice(6):p.replace('./','')),module,module.exports);
 cache.set(name,module.exports);return module.exports;
}
