import assert from 'node:assert/strict';
import {loadCave7 as load} from './cave7-loader.mjs';
const {level7Answer,level7LooseNumber,markLevel7Answer:mark}=load('lib/level7-answer.ts');
const spec=(kind,expected,format)=>({kind,expected,format,prompt:''});
assert.ok(mark(spec('fraction','1/2'),'2/4'));assert.ok(mark(spec('fraction','1/2'),'0.5'));assert.ok(mark(spec('number','-1.5'),'−1.5'));
assert.ok(!mark(spec('fraction','1/2','simplest'),'2/4'));assert.ok(mark(spec('fraction','1/2','simplest'),'1/2'));assert.ok(!mark(spec('number','0.5','decimal'),'1/2'));
assert.ok(!mark(spec('fraction','1/2'),'1/0'));assert.ok(!mark(spec('number','0'),''));assert.ok(!mark(spec('number','1'),'Infinity'));
assert.ok(mark(spec('ratio','2:3'),'4:6'));assert.ok(!mark(spec('ratio','2:3','simplest'),'4:6'));
assert.ok(mark(spec('ratio','1:2:3'),'2:4:6'));assert.ok(!mark(spec('ratio','1:2:3','simplest'),'2:4:6'));assert.ok(mark(spec('ratio','1:2:3','simplest'),'1:2:3'));assert.ok(!mark(spec('ratio','1:2:3'),'1:2'));assert.ok(!mark(spec('ratio','1:2:3'),'1:3:2'));
assert.ok(mark(spec('coordinates','(-2, 3)'),'-2, 3'));assert.ok(!mark(spec('coordinates','(-2, 3)'),'3, -2'));
assert.ok(mark(spec('expression','2(n + 3)'),'2*n+6'));assert.ok(!mark(spec('expression','2(n + 3)'),'2*n+3'));
assert.ok(!mark(spec('expression','2n'),'process.exit()'));assert.ok(mark(spec('set','1, 2, 3'),'3, 1, 2'));assert.ok(!mark(spec('set','1, 2, 3'),'1, 1, 3'));
assert.ok(mark(spec('points','(1, 2); (3, 4); (-1, 0)'),'1, 2, 3, 4, -1, 0'));
const gs={number:load('data/activities/year7Number/questions.ts').number7Question,measurement:load('data/activities/year7Measurement/questions.ts').measurement7Question,space:load('data/activities/year7Space/questions.ts').space7Question,...load('data/activities/cave7/questions.ts').CAVE7_GENERATORS};
let checked=0;
for(const [realm,generate] of Object.entries(gs)){let typed=0,total=0;for(let w=1;w<=({space:10,statistics:10,chance:8}[realm]??12);w++)for(let l=1;l<=3;l++)for(let seed=1;seed<=20;seed++)for(const role of ['fast_thinking','reasoning','apply_create']){const q=generate(w,l,seed*7919,role),s=level7Answer(q);total++;if(!s)continue;typed++;assert.ok(mark(s,s.expected),JSON.stringify({realm,w,l,role,s}));assert.ok(!mark(s,'this is not an answer'));checked++;}console.log(`${realm}: ${typed}/${total} constructed-response variants; remaining questions retain choices.`);}
assert.equal(level7Answer({lessonId:'y6-w1-l1',prompt:'1+1?',answer:'2'}),null);
console.log(`PASS ${checked} generated answer contracts; equivalent fractions, signs, ratios, coordinate order, expressions, sets, invalid input and lower-level isolation.`);

// Comparison inputs must retain all givens, including previously saved questions.
for(let seed=1;seed<=500;seed++){
 const q=gs.number(5,1,seed,'fast_thinking'),s=level7Answer(q); // Integers are Number week 5.
 const values=s.prompt.replaceAll('−','-').match(/-?\d+/g).map(Number);
 assert.equal(values.length,4);assert.equal(Number(q.answer),Math.min(...values));
 for(const value of new Set(values))assert.equal(mark(s,String(value)),value===Math.min(...values));
}
const restored=level7Answer({lessonId:'y7-w9-l1',prompt:'Which integer is smallest?',answer:'-12',options:['0','5','-12','-3']});
assert.equal(restored.prompt,'Which integer is smallest: 0, 5, -12, -3?');
assert.ok(mark(restored,'-12'));assert.ok(!mark(restored,'-3'));
assert.equal(level7Answer({lessonId:'y7-w9-l1',prompt:'Which integer is smallest?',answer:'-12'}),null);
console.log('PASS integer comparison givens remain visible in generated and restored typed questions.');
// Mixed numbers: accepted wherever the value is right, including simplest-form answers.
{
 const spec=level7Answer({lessonId:'y7-w8-l1',prompt:'Calculate 2 2/3 + 1 3/4.',answer:'4 5/12'});
 assert.equal(spec.kind,'fraction');
 for(const r of ['4 5/12','53/12'])assert.ok(mark(spec,r),r);
 for(const r of ['4 5','4 6/12x','5 5/12'])assert.ok(!mark(spec,r),r);
 const simplest={...spec,format:'simplest',expected:'4 1/2'};
 assert.ok(mark(simplest,'4 1/2'));assert.ok(mark(simplest,'9/2'));
 assert.ok(!mark(simplest,'4 2/4'));assert.ok(!mark(simplest,'3 3/2'));
 console.log('PASS mixed-number answers: 4 5/12 and 53/12 both accepted; simplest form still enforced.');
}
// Build tasks: any model with the right views is accepted; fewest and exact also check the cube count.
{
 const spec=(build)=>level7Answer({lessonId:'y7-space-w2-l2',prompt:'Build a model.',answer:'0,0,0,0,0,0',build});
 const views=spec({mode:'views',front:[2,1,3],side:[3,2]});
 assert.equal(views.kind,'build');
 for(const r of ['2,1,3,0,0,2','0,0,3,2,1,0','2,1,3,1,1,2'])assert.ok(mark(views,r),r);
 for(const r of ['2,1,3,0,0,0','3,1,2,0,0,1','2,1,3,0,0,5'])assert.ok(!mark(views,r),r);
 const fewest=spec({mode:'fewest',front:[2,1,3],side:[3,2]});
 assert.ok(mark(fewest,'0,0,3,2,1,0'));assert.ok(!mark(fewest,'2,1,3,0,0,2'));
 const exact=spec({mode:'exact',front:[2,1,3],side:[3,2],cubes:8});
 assert.ok(mark(exact,'2,1,3,0,0,2'));assert.ok(!mark(exact,'0,0,3,2,1,0'));
 assert.ok(mark(spec({mode:'plan',plan:[1,0,2,3,1,0]}),'1,0,2,3,1,0'));assert.ok(!mark(spec({mode:'plan',plan:[1,0,2,3,1,0]}),'1,0,2,3,0,1'));
 console.log('PASS build tasks: alternative models accepted; fewest and exact cube counts enforced.');
}
// Level 7 typed answers in a sensible form (L7-ALL-J01), without reading a different number as right (L7-NN-01 round 2).
{
 const l7=(expected,prompt,extra={})=>({kind:'number',expected,prompt,lessonLevel:7,...extra});
 const cases=[
  [l7('16','Find 25% of 64.'),['16','about 16','x = 16'],['16%','16 %','16 cm','16 tiles','not 16','less than 16','more than 16','minus 16','16 or more','no 16']],
  [l7('10','What is the profit as a percentage of the cost?',{unit:'%'}),['10','10%','10 %'],['10 cm','not 10']],
  [l7('65','Find the size of angle x in the triangle.'),['65','65°','65 degrees'],['65%','65 cm']],
  [l7('24','Two triangles have the same area of 24 m². What is the height?',{unit:'m'}),['24','24 m'],['24 degrees','24°']],
  [l7('21','How many tiles are in Stage 6?'),['21','21 tiles','Stage 21'],['21 cm','21 m']],
  [l7('5','The bike travels 10 km in 2 hours. What is its speed in km/h?'),['5','5 km/h','5 km per hour','5 kilometres per hour'],['5%','5 kg']],
  [l7('15','The temperature is −3 °C and rises 18 degrees. What is the new temperature?'),['15','15 °C','15°C'],['15 cm','15%']],
  [l7('-10','Mia has $20 and spends $30. What is her balance?',{unit:'$'}),['-10','−$10','−10'],['10','$10','not −10']],
 ];
 for(const [spec,right,wrong] of cases){for(const r of right)assert.ok(mark(spec,r),`${spec.prompt} accepts ${r}`);for(const r of wrong)assert.ok(!mark(spec,r),`${spec.prompt} rejects ${r}`);}
 // Lists and coordinates read each part the same way.
 const list={kind:'list',expected:'13, 14',prompt:'Give the two lengths of the 13 m and 14 m sides.',lessonLevel:7};
 assert.ok(mark(list,'13 m, 14 m'));assert.ok(!mark(list,'13 cm, 14 cm'));assert.ok(!mark(list,'not 13, 14'));
 // The same answers without the Level 7 flag (Level 8, frozen tests) mark exactly as before: no words are read away.
 for(const [spec,right,wrong] of cases)for(const r of [...right,...wrong])if(!/^[-−]?\$?[\d.]+$/.test(r)&&!r.startsWith('−$')&&!(spec.unit&&r.endsWith(spec.unit)))assert.ok(!mark({...spec,lessonLevel:undefined},r),`unflagged ${r}`);
 console.log('PASS Level 7 sensible forms: units the question uses are accepted; "not 16", "less than 16", "16%" and "16 cm" are never read as 16.');
}
// A score may be typed with "points" (LATER-032): "11 points" is 11 when the question is about scores, and
// "points" is still not read as a unit where nothing in the question is scored.
{
 const scores={kind:'list',count:5,expected:'7, 9, 11, 11, 12',prompt:'Build a data set of five scores with a mode of 11.',lessonLevel:7};
 assert.equal(level7LooseNumber('11 points',scores),'11');
 assert.equal(level7LooseNumber('11 pts',scores),'11');
 assert.equal(level7LooseNumber('11 points',{prompt:'How many tiles cover the floor?',lessonLevel:7}),'11 points');
}
// Method questions must show a method, not the value with padding (L7-NN-01 round 2).
{
 const add={kind:'expression',expected:'-15 + 8',prompt:'Which addition is equivalent to −15 − (−8)?',lessonLevel:7};
 for(const r of ['−15 + 8','8 + (−15)','-15+8'])assert.ok(mark(add,r),r);
 for(const r of ['−7 + 0.0','−7 + 00','−7 + 0','−15 + 8 + 0.0','−15 + 8 + 00','(−15 + 8) × 1.0','−15 + 8 − 0','0 + (−7)','−15 − (−8)','−7'])assert.ok(!mark(add,r),r);
 const shares={kind:'expression',expected:'39 / (1 + 2) * 1',prompt:'Share $39 in the ratio 1:2. Which model correctly finds the first share?',lessonLevel:7};
 for(const r of ['39 ÷ (1 + 2) × 1','39 ÷ 3','1/3 × 39','39 × 1/3'])assert.ok(mark(shares,r),r);
 for(const r of ['39 ÷ (1 + 2) × 1 ÷ 1','39 ÷ 3 × 1 × 1','13 + 0.0','13'])assert.ok(!mark(shares,r),r);
 const methods=[];
 for(const [realm,generate] of Object.entries(gs))for(let w=1;w<=12;w++)for(let l=1;l<=3;l++)for(let seed=1;seed<=25;seed++)for(const role of ['fast_thinking','reasoning','apply_create']){let q;try{q=generate(w,l,seed*7919,role);}catch{continue;}const s=q&&level7Answer(q);if(s?.kind==='expression'&&!/[a-zA-Z]/.test(s.expected))methods.push(s);}
 assert.ok(methods.length>400,`${methods.length} method questions`);
 const value=s=>Number(s.expected.replace(/−/g,'-').replace(/[^\d.+*/()-]/g,'')&&Function(`return (${s.expected.replace(/−/g,'-').replace(/×/g,'*').replace(/÷/g,'/')})`)());
 for(const s of methods){
  assert.ok(mark(s,s.expected),s.prompt);
  const v=value(s),e=s.expected;
  const timesOne=/[*×]\s*1(?![\d.])/.test(e); // A ratio model "39 ÷ 3 × 1" already has its own × 1.
  // A pair that cancels is padding too (LATER-030) when the question never gives its number: "v × k/k" multiplies
  // by 1 and "v + k − k" adds 0. k is a number that appears in neither the prompt nor the expected calculation.
  const given=new Set(`${s.prompt.replace(/−/g,'-')} ${e}`.match(/\d+(?:\.\d+)?/g)??[]);
  const k=[2,3,5,7,11,13,17,19,23,29].find(n=>!given.has(String(n)));
  for(const r of [`${e} + 0.0`,`${e} + 00`,`${e} − 0.0`,`0 + ${e}`,`0 − (−${v})`,`--${v}`,`−(−${v})`,`${v} + 0.0`,`${v} + 00`,`${v} × ${k}/${k}`,`${v} + ${k} − ${k}`,`${v} − ${k} + ${k}`,`${v} × ${k} ÷ ${k}`,...(timesOne?[]:[`(${e}) × 1.0`,`(${e}) ÷ 1`,`1.0 × (${e})`,`${v} × 1.0`])])assert.ok(!mark(s,r),`${s.prompt}: ${r}`);
 }
 // NEW-1: a mixture's price may equal its number of parts (1:4 is 5 parts, B at $5/kg). Multiplying by the price and
// then dividing by the parts ("70 × 5 ÷ 5 × 4") is a right method, never padding, in every mixture variant.
{
 const mix={kind:'expression',expected:'70 / 5 * 1 * 4 + 70 / 5 * 4 * 5',prompt:'A 1 : 4 mixture of A and B totals 70 kg. A costs $4 per kg and B costs $5 per kg. Which calculation gives the total cost?',lessonLevel:7};
 for(const r of ['70 × 5 ÷ 5 × 4 + 70 ÷ 5 × 1 × 4','70 ÷ 5 × 1 × 4 + 70 × 5 ÷ 5 × 4','70 × 1 ÷ 5 × 4 + 70 × 4 ÷ 5 × 5'])assert.ok(mark(mix,r),r);
 for(const r of ['70 ÷ 5 × 1 × 4 + 70 ÷ 5 × 4 × 5 × 2/2','70 ÷ 5 × 1 × 4 + 70 ÷ 5 × 4 × 5 + 3 − 3'])assert.ok(!mark(mix,r),r);
 const share={kind:'expression',expected:'35 / (3 + 2) * 3',prompt:'Share $35 in the ratio 3:2. Which model correctly finds the first share?',lessonLevel:7};
 for(const r of ['21 × 4/4','21 + 1 − 1','35 ÷ 5 × 3 × 7 ÷ 7'])assert.ok(!mark(share,r),r);
 // Every mixture variant: many seeds of the Level 7 Measurement reasoning questions, each prompt once.
 const mixtures=new Map();
 for(let w=1;w<=12;w++)for(let l=1;l<=3;l++)for(let seed=1;seed<=400;seed++){let q;try{q=gs.measurement(w,l,seed*7919,'reasoning');}catch{continue;}const sp=q&&level7Answer(q);if(sp?.kind==='expression'&&/mixture of A and B/.test(sp.prompt))mixtures.set(sp.prompt,sp);}
 const mixtureList=[...mixtures.values()];
 let swept=0;
 for(const s of mixtureList){
  const m=s.expected.replace(/\s+/g,' ').match(/^(\d+) \/ (\d+) \* (\d+) \* (\d+) \+ \1 \/ \2 \* (\d+) \* (\d+)$/);
  if(!m)continue;
  const [,total,parts,a,pa,b,pb]=m;
  // The price before the divide in both terms: total × price ÷ parts × share.
  const r=`${total} × ${pa} ÷ ${parts} × ${a} + ${total} × ${pb} ÷ ${parts} × ${b}`;
  assert.ok(mark(s,r),`${s.prompt}: ${r}`);swept++;
 }
 assert.ok(swept>=20,`only ${swept} mixture methods swept`);
 console.log(`PASS ${swept} mixture methods accept the price before the divide; padding pairs with numbers the question never gives are refused.`);
}
console.log(`PASS ${methods.length} method questions reject "+ 0.0", "+ 00", "× 1.0", "÷ 1", "0 − (−v)", "--v", "× 2/2" and "+ 1 − 1" padding; unit fractions such as 1/3 × 39 stay valid.`);
}
