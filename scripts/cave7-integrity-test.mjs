// Pattern Peaks, Statistica and Chance Hollow Level 7 checks from the 28 Dec 2026 audit:
// quizzes always build, answers are not given away, and question forms keep varying.
import assert from 'node:assert/strict';
import {loadCave7} from './cave7-loader.mjs';
const {CAVE7_GENERATORS,cave7Quiz}=loadCave7('data/activities/cave7/questions.ts');
const {level7Answer,markLevel7Answer}=loadCave7('lib/level7-answer.ts');
const draws=(realm,w,l,role,count=300)=>Array.from({length:count},(_,i)=>CAVE7_GENERATORS[realm](w,l,Math.imul(i+1,2654435761)>>>1,role));
const checks=[];
const check=(name,fn)=>{fn();checks.push(name);};

check('Statistica Week 3 and 4 quizzes build for every attempt',()=>{
 // Attempts 63…1686 (Week 3) and 1036 (Week 4) used to throw while building the data sets.
 const known=[63,249,462,1071,1248,1537,1644,1686,1036];
 for(const w of [3,4])for(const attempt of [...known,...Array.from({length:150},(_,i)=>i+1)])assert.equal(cave7Quiz('statistics',w,attempt).length,15,`W${w} attempt ${attempt}`);
});

check('Statistica W4L2 homework card is in minutes',()=>{for(const q of draws('statistics',4,2,'apply_create'))if(q.cave7Visual?.title==='Minutes of homework recorded')assert.equal(q.cave7Visual.unit,'minutes');});
check('Statistica W4L1 counts and marks stay whole',()=>{for(const q of draws('statistics',4,1,'fast_thinking'))if(['goals','marks','bpm'].includes(q.cave7Visual?.unit))assert.ok(q.cave7Visual.values.every(Number.isInteger),q.prompt);});
check('Statistica W6L1 key never prints the answer',()=>{for(const role of ['fast_thinking','reasoning'])for(const q of draws('statistics',6,1,role))assert.ok(!q.cave7Visual.key.includes(`= ${q.answer} `),`${q.cave7Visual.key} / ${q.prompt}`);});
check('Statistica means have at most two decimal places',()=>{for(const [w,l,role] of [[2,3,'fast_thinking'],[2,3,'reasoning'],[7,2,'apply_create']])for(const q of draws('statistics',w,l,role))if(/mean/i.test(q.prompt)&&/^-?\d+(\.\d+)?$/.test(q.answer))assert.ok(!/\.\d{3,}/.test(q.answer),`${q.prompt} => ${q.answer}`);});
check('Statistica W10L2 evidence choices all quote a number',()=>{for(const q of draws('statistics',10,2,'reasoning'))assert.ok(q.options.every(o=>/\d/.test(o)),q.options.join(' | '));});
check('Statistica W1L2 opinion and no-measurement rows never offer each other',()=>{for(const q of draws('statistics',1,2,'reasoning')){const opinion='It asks for an opinion, not a measurement.',vague='It does not say what will be measured, so it gives no numerical data.';if([opinion,vague].includes(q.answer))assert.ok(!(q.options.includes(opinion)&&q.options.includes(vague)),q.prompt);}});
check('Statistica W1L1 and W8L1 reasoning quote no verdict',()=>{for(const [w,l] of [[1,1],[8,1]])for(const q of draws('statistics',w,l,'reasoning'))assert.ok(!/says|said/.test(q.prompt),q.prompt);});
check('Statistica extra values stay possible (no marks over 100, no 40-goal games)',()=>{for(const [w,l,role] of [[3,2,'apply_create'],[4,3,'fast_thinking']])for(const q of draws('statistics',w,l,role))assert.ok(!/goals|marks/.test(q.cave7Visual?.unit??'')||!/value|added|replaced/.test(q.prompt),q.prompt);});
check('Statistica W7L1 missing-dot answer is on the axis',()=>{for(const q of draws('statistics',7,1,'reasoning'))if(/One dot is missing/.test(q.prompt)){const v=q.cave7Visual,a=Number(q.answer);assert.ok(a>=v.min&&a<=v.max,q.prompt);}});
check('Statistica W2L1 quotes the wrong mean to one decimal place',()=>{for(const q of draws('statistics',2,1,'reasoning'))assert.ok(!/getting (about )?-?\d+\.\d{2,}/.test(q.prompt),q.prompt);});
check('Chance W8L2 models are real probabilities and wins are possible',()=>{for(const role of ['fast_thinking','reasoning','apply_create'])for(const q of draws('chance',8,2,role)){const rows=Object.fromEntries(q.cave7Visual.rows),b=Number(rows['Model B: P(win)']),w=Number(rows['Observed wins']),t=Number(rows['Trials']);assert.ok(b>0&&b<1&&w>0&&w<t,JSON.stringify(rows));if(role==='reasoning')assert.notEqual(Number(q.answer),0);}});
check('Chance W6L2 percentage answers accept %',()=>{for(const q of draws('chance',6,2,'apply_create'))if(/as a percentage/.test(q.prompt)){const s=level7Answer(q);assert.equal(s.unit,'%',q.prompt);assert.ok(markLevel7Answer(s,`${q.answer}%`),q.prompt);}});
check('Chance W5L3 coin gap is never 0',()=>{for(const q of draws('chance',5,3,'apply_create'))if(/How far is the observed relative frequency from 0.5/.test(q.prompt))assert.notEqual(Number(q.answer),0,q.prompt);});
check('Chance W1L3 duplicate is not always beside itself',()=>{const qs=draws('chance',1,3,'reasoning').filter(q=>/listed twice/.test(q.prompt));const beside=qs.filter(q=>{const v=q.prompt.match(/sample space is ([\d, ]+)\./)[1].split(', ');return v.some((x,i)=>i&&x===v[i-1]);});assert.ok(beside.length<qs.length*0.4,`${beside.length}/${qs.length}`);});
check('Chance W6L1 reasoning varies',()=>{assert.ok(new Set(draws('chance',6,1,'reasoning').map(q=>q.prompt)).size>=6);});
check('Chance W7L1, W8L1 and W8L3 method choices are not the uniquely longest or fixed distractors',()=>{const longest=q=>{const len=q.options.map(o=>o.length),max=Math.max(...len);return q.answer.length===max&&len.filter(x=>x===max).length===1;};for(const [w,l] of [[7,1],[8,1],[8,3]]){const qs=draws('chance',w,l,'fast_thinking').filter(q=>!level7Answer(q));assert.ok(qs.filter(longest).length<=qs.length*0.6,`W${w}L${l}`);assert.ok(new Set(qs.flatMap(q=>q.options.filter(o=>o!==q.answer))).size>=6,`W${w}L${l} reuses three distractors`);}});
check('Pattern W6L2 ticket table never writes N × p',()=>{for(const role of ['fast_thinking','reasoning'])for(const q of draws('pattern',6,2,role))if(/booking fee/.test(q.prompt)){assert.equal(q.cave7Visual?.kind,'table',q.prompt);assert.ok(!JSON.stringify(q.cave7Visual).includes('× p'),q.prompt);}});
check('Pattern W6L2 story tables never print the target',()=>{for(const q of draws('pattern',6,2,'apply_create'))if(/^Sam has|candle is/.test(q.prompt)&&q.cave7Visual?.kind==='table'){const target=q.prompt.match(/(\$?\d+)(?: cm)?\?$/)?.[1];if(target)assert.ok(!q.cave7Visual.rows.some(r=>r[1]===target||r[1]===`$${target}`),q.prompt);}});
check('Pattern W2L1 and W3L1 pictures do not order or bracket the expression',()=>{for(const [w,l,role] of [[2,1,'reasoning'],[2,1,'fast_thinking'],[3,1,'apply_create']])for(const q of draws('pattern',w,l,role)){if(/less than \d+ times a number n/.test(q.prompt))assert.notEqual(q.cave7Visual?.kind,'machine',q.prompt);if(/teams has n players/.test(q.prompt))assert.ok(!/n \+/.test(q.cave7Visual?.label??''),q.prompt);}});
const lone=(q)=>{const withDigit=q.options.filter(o=>/\d/.test(o));return withDigit.length===1&&withDigit[0]===q.answer;};
check('Pattern W8L3 stage choices all show working',()=>{for(const q of draws('pattern',8,3,'reasoning'))assert.ok(q.options.every(o=>/\d/.test(o)),q.options.join(' | '));});
check('Pattern W3L2 right choice is not the only one with numbers',()=>{for(const q of draws('pattern',3,2,'reasoning'))assert.ok(!lone(q),q.options.join(' | '));});
check('Pattern W4L3 formula box shows only the left side',()=>{for(const q of draws('pattern',4,3,'fast_thinking'))assert.ok(!q.cave7Visual.formula.includes('='),q.cave7Visual.formula);});
console.log(`PASS Level 7 caves integrity: ${checks.join('; ')}.`);
void level7Answer;void markLevel7Answer;
