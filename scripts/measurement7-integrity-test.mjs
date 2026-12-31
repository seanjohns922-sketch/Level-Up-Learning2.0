// Measurelands Level 7 checks from the 28 Dec 2026 audit: diagrams that match their question,
// answers not printed in the prompt, and question forms that keep varying.
import assert from 'node:assert/strict';
import {loadMeasurement7} from './measurement7-loader.mjs';
const {measurement7Question}=loadMeasurement7('questions');
const ROLES=['fast_thinking','reasoning','apply_create'];
const draws=(w,l,role,count=300)=>Array.from({length:count},(_,i)=>measurement7Question(w,l,Math.imul(i+1,2654435761)>>>1,role));
const all=[];for(let w=1;w<=12;w++)for(let l=1;l<=3;l++)for(const role of ROLES)for(const q of draws(w,l,role,120))all.push({w,l,role,q});
const checks=[];
const check=(name,fn)=>{fn();checks.push(name);};

check('exterior angles have no interior-angle diagram',()=>{
 // An exterior-angle question shows the exterior-angle drawing (the base extended past a corner) or no angle panel,
 // never a plain triangle where x would sit on an interior corner.
 for(const {w,l,q} of all)if(/exterior angle/i.test(q.prompt)&&q.tier!=='reasoning'){const v=q.measurementVisual;assert.ok(!v||!['triangleAngles','quadAngles','polygonAngles'].includes(v.task)||(v.task==='triangleAngles'&&v.labels?.includes('exterior')),`W${w}L${l}: ${q.prompt}`);}
 // Week 9 Lesson 3 (exterior angles) always draws its exterior angle (L7-ML-02).
 for(const role of ['fast_thinking','apply_create'])for(const q of draws(9,3,role))assert.ok(q.measurementVisual?.labels?.includes('exterior'),q.prompt);
 // Week 9 Lesson 1 asks no exterior-angle question: that skill is Lesson 3's.
 for(const role of ROLES)for(const q of draws(9,1,role))assert.ok(!/exterior/i.test(q.prompt),q.prompt);
});

check('reasons are not the uniquely longest choice and do not repeat one sentence',()=>{
 const longest=q=>{const len=q.options.map(o=>o.length),max=Math.max(...len);return q.answer.length===max&&len.filter(x=>x===max).length===1;};
 for(const [w,l] of [[1,1],[2,1],[4,3],[6,1],[8,2],[8,3],[9,2],[11,3]]){const qs=draws(w,l,'reasoning');
  assert.ok(qs.filter(longest).length<=qs.length*0.6,`W${w}L${l}: the right reason is usually the longest choice`);
  assert.ok(new Set(qs.map(q=>q.answer)).size>=2,`W${w}L${l}: the right reason never changes`);}
 // W6L1: every choice writes pi the same way, so the right one is not the only one with π.
 for(const q of draws(6,1,'reasoning'))assert.ok(q.options.every(o=>o.includes('π')),q.prompt);
 // W8L2: a 'not parallel' answer is not the only choice with a number in it.
 for(const q of draws(8,2,'reasoning'))assert.ok(q.options.filter(o=>/\d/.test(o)).length!==1||!/\d/.test(q.answer),`${q.prompt} => ${q.answer}`);
});

check('answers are not numbers printed in the prompt (W2L1 equal-area triangles)',()=>{
 for(const q of draws(2,1,'apply_create'))if(/Two triangles have the same area/.test(q.prompt))assert.ok(!(q.prompt.match(/\d+(?:\.\d+)?/g)||[]).includes(q.answer),`${q.prompt} => ${q.answer}`);
});
check('W6L2 application forms differ from its fluency form',()=>{
 const fluency=new Set(draws(6,2,'fast_thinking').map(q=>q.prompt.replace(/[\d.]+/g,'#')));
 for(const q of draws(6,2,'apply_create'))assert.ok(!fluency.has(q.prompt.replace(/[\d.]+/g,'#')),q.prompt);
});
check('Level 7 explanations never use the exterior-angle sum of 360° (not taught in AC9M7M05)',()=>{
 for(const {q} of all)assert.ok(!/exterior angles add to 360/i.test(q.explanation),q.prompt);
});

check('W7L3 (co-interior angles) is mostly about co-interior angles',()=>{
 for(const role of ROLES){const qs=draws(7,3,role),co=qs.filter(q=>q.measurementVisual?.relation==='cointerior').length;assert.ok(co>=qs.length*0.5&&co<qs.length*0.75,`${role}: ${co}/${qs.length}`);}
});

check('W3L1 boxes are drawn as layers of unit cubes, including "An 8 cm by…" prompts',()=>{
 for(const role of ROLES)for(const q of draws(3,1,role))if(/cm by \d+ cm by \d+ cm/.test(q.prompt))assert.ok(q.measurementVisual?.task==='rectPrism'&&q.measurementVisual.layers,q.prompt);
});

check('W9L1 triangles vary (independent angle draws)',()=>{
 assert.ok(new Set(draws(9,1,'fast_thinking',400).map(q=>q.prompt)).size>=40,'W9L1 has too few different triangles');
});

check('W6L2 circles show the unknown as a symbol, not its value',()=>{
 for(const role of ['fast_thinking','apply_create'])for(const q of draws(6,2,role))if(/A circle has circumference/.test(q.prompt))assert.ok(q.measurementVisual?.task==='circle'&&q.measurementVisual.labels?.includes('symbolic'),q.prompt);
});

console.log(`PASS Measurelands Level 7 integrity: ${checks.join('; ')}.`);
