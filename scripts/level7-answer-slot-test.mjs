// Level 7 multiple-choice answers must not favour one slot: a child could learn the position
// instead of the maths. Checks every lesson role (as practice draws them) and random weekly quizzes.
import assert from 'node:assert/strict';
import {loadCave7 as load} from './cave7-loader.mjs';
const {level7Answer}=load('lib/level7-answer.ts');
const realms={
 number:{make:load('data/activities/year7Number/questions.ts').number7Question,quiz:load('data/activities/year7Number/questions.ts').number7Quiz,weeks:12},
 measurement:{make:load('data/activities/year7Measurement/questions.ts').measurement7Question,quiz:load('data/activities/year7Measurement/questions.ts').measurement7Quiz,weeks:12},
};
const only=process.argv[2];
const SEEDS=400,MIN=0.1,MAX=0.42;
const share=(counts)=>{const total=counts.reduce((a,b)=>a+b,0);return counts.map(c=>c/total);};
const report=[];
for(const [realm,{make,quiz,weeks}] of Object.entries(realms)){
 if(only&&only!==realm)continue;
 for(let week=1;week<=weeks;week++)for(let lesson=1;lesson<=3;lesson++)for(const role of ['fast_thinking','reasoning','apply_create']){
  const counts=[0,0,0,0];
  for(let i=1;i<=SEEDS;i++){const q=make(week,lesson,Math.imul(i,2654435761)>>>1,role);if(level7Answer(q)||q.options.length!==4)continue;counts[q.options.indexOf(q.answer)]++;}
  const total=counts.reduce((a,b)=>a+b,0);if(total<100)continue;
  const s=share(counts);if(s.some(x=>x<MIN||x>MAX))report.push(`${realm} W${week}L${lesson} ${role}: slots ${counts.join('/')}`);
 }
 for(let week=1;week<weeks;week++){
  const counts=[0,0,0,0];
  for(let attempt=1;attempt<=120;attempt++)for(const q of quiz(week,Math.imul(attempt,40503)+7)){if(level7Answer(q)||q.options.length!==4)continue;counts[q.options.indexOf(q.answer)]++;}
  const total=counts.reduce((a,b)=>a+b,0);if(total<100)continue;
  const s=share(counts);if(s.some(x=>x<MIN||x>MAX))report.push(`${realm} W${week} quiz: slots ${counts.join('/')}`);
 }
}
assert.deepEqual(report,[],`Answer-slot bias:\n${report.join('\n')}`);
console.log(`PASS Level 7 ${Object.keys(realms).filter(r=>!only||r===only).join(', ')}: correct multiple-choice answers spread across all four slots in every lesson role and weekly quiz.`);
