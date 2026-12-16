import fs from 'node:fs';
import ts from 'typescript';
const cache=new Map();
export function loadSpace7(name){
 const file=name==='nets'?'data/activities/starpath/level5/nets.ts':name==='level7-quiz'?'lib/level7-quiz.ts':name==='level7-answer'?'lib/level7-answer.ts':name==='display-text'?'lib/display-text.ts':name==='level7-text'?'lib/level7-text.ts':`data/activities/year7Space/${name}.ts`;
 if(!['curriculum','questions','nets','level7-quiz','level7-answer','display-text','level7-text'].includes(name))throw Error('Unexpected module '+name);
 if(cache.has(name))return cache.get(name);
 const module={exports:{}};
 const js=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 new Function('require','module','exports',js)(p=>loadSpace7(p.endsWith('/nets')?'nets':p==='@/lib/level7-quiz'?'level7-quiz':p==='@/lib/level7-answer'?'level7-answer':p==='@/lib/display-text'?'display-text':p==='@/lib/level7-text'?'level7-text':p.replace('./','')),module,module.exports);
 cache.set(name,module.exports);return module.exports;
}
