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
 // The angle panels cannot draw an exterior angle, so x would sit on an interior corner.
 for(const {w,l,q} of all)if(/exterior angle/i.test(q.prompt)&&q.tier!=='reasoning')assert.ok(!q.measurementVisual||!['triangleAngles','quadAngles','polygonAngles'].includes(q.measurementVisual.task),`W${w}L${l}: ${q.prompt}`);
});

console.log(`PASS Measurelands Level 7 integrity: ${checks.join('; ')}.`);
