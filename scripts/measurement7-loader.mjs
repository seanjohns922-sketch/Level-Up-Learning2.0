import fs from 'node:fs';
import ts from 'typescript';
const cache=new Map();
export function loadMeasurement7(name){
 if(!['curriculum','questions','polygonVisual','pictures','level7-quiz','display-text','level7-text'].includes(name))throw Error('Unexpected module');
 if(cache.has(name))return cache.get(name);
 const module={exports:{}};
 const js=ts.transpileModule(fs.readFileSync(name==='level7-quiz'?'lib/level7-quiz.ts':name==='display-text'?'lib/display-text.ts':name==='level7-text'?'lib/level7-text.ts':`data/activities/year7Measurement/${name}.ts`,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 new Function('require','module','exports',js)(p=>loadMeasurement7(p==='@/lib/level7-quiz'?'level7-quiz':p==='@/lib/display-text'?'display-text':p==='@/lib/level7-text'?'level7-text':p.replace('./','')),module,module.exports);
 cache.set(name,module.exports);return module.exports;
}
