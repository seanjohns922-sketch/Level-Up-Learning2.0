// Level 7 content integrity across many seeds of every lesson and role:
// articles before numbers and vowel words, student claims that really are mistakes,
// distinct givens, conventional prime order, tidy numbers and sorter wording.
import assert from 'node:assert/strict';
import {loadCave7 as load} from './cave7-loader.mjs';
const {indefiniteArticle,level7Shown}=load('lib/level7-text.ts');
const {getQuestionCorrectAnswer,getQuestionExplanation}=load('lib/lesson-answer.ts');
const {level7Answer,markLevel7Answer}=load('lib/level7-answer.ts');
const {number7Picture}=load('data/activities/year7Number/pictures.ts');
const generators={number:load('data/activities/year7Number/questions.ts').number7Question,measurement:load('data/activities/year7Measurement/questions.ts').measurement7Question,space:load('data/activities/year7Space/questions.ts').space7Question,...load('data/activities/cave7/questions.ts').CAVE7_GENERATORS};

for(const [next,article] of [['8 cm box','an'],['11-sided','an'],['18 000 m','an'],['$80 fee','an'],['800 mL','an'],['octagon','an'],['equilateral','an'],['irregular pentagon','an'],['110 m','a'],['$110 bag','a'],['1 : 4','a'],['5 km','a'],['unit square','a'],['square','a']])
 assert.equal(indefiniteArticle(next),article,next);

// "a 8", "a 11", "a $80", "a octagon": the article must match the sound of what follows.
// Group labels such as "Means: A 36, B 39" and "Box A is" are letters, not articles.
const wrongArticle=/(?<![A-Z]: ?|Means: |Ranges: |Box |Plan |Model |Group |Design |Player |Class |Store |Pack |Shape |Face |Quadrilateral |polygon |plan |player |model |Type |shape )\b(?:[Aa] \$?(?:8|11(?![\d.,])|18(?![\d.,])|8\d)|[Aa] (?:octagon|equilateral|irregular|isosceles|obtuse|acute|eight|eleven|isometric)\b|\b[Aa]n \$?(?!8|1[18](?![\d]))\d)/;
const counts={};let sampled=0;
const tally=family=>{counts[family]=(counts[family]??0)+1;};
for(const [realm,generate] of Object.entries(generators))for(let week=1;week<=({space:10,statistics:10,chance:8}[realm]??12);week++)for(let lesson=1;lesson<=3;lesson++)for(const role of ['fast_thinking','reasoning','apply_create'])for(let seed=1;seed<=60;seed++){
 const q=generate(week,lesson,seed*104729+week*31+lesson,role),context=`${realm} ${week}/${lesson} ${role} seed ${seed}`;sampled++;
 // Every student-facing string, including diagram captions and formula stories, reads as finished text.
 const strings=[];(function collect(x){if(typeof x==='string')strings.push(x);else if(x&&typeof x==='object')Object.values(x).forEach(collect);})(q);
 for(const text of strings){assert.ok(!wrongArticle.test(text),`${context}: article: ${text}`);assert.ok(!/\$\{|withArticle|\{[A-Z]\}/.test(text),`${context}: unfilled template: ${text}`);}
 const p=q.prompt;
 // A reason choice is not the only one written differently: when every wrong choice reads "..., because ...", so does the answer.
 if(Array.isArray(q.options)&&q.options.length>=3){const wrong=q.options.filter(o=>o!==q.answer);if(wrong.length>=2&&wrong.every(o=>/, because /.test(o)))assert.ok(/, because /.test(q.answer),`${context}: the answer is the only reason not written ", because": ${q.answer}`);}
 // Number: highest common factor and lowest common multiple use two different numbers.
 let m=p.match(/^Find the (?:lowest common multiple|highest common factor) of (\d+) and (\d+)\.$/);
 if(m){assert.notEqual(m[1],m[2],`${context}: ${p}`);tally('distinct HCF/LCM');}
 // Prime factorisations list the primes from smallest to largest.
 if(/^Which is the prime factorisation of \d+\?$/.test(p)){const bases=q.answer.split(' × ').map(t=>Number(t.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g,'')));assert.deepEqual(bases,[...bases].sort((a,b)=>a-b),`${context}: ${q.answer}`);tally('prime order');}
 // Statistics: a student's mistaken claim must differ from the correct answer and fit the picture.
 if(p.startsWith('A student said the range is 20 because there are three stems')){assert.notEqual(q.answer,'20',context);assert.equal(q.cave7Visual.stems.length,3,context);tally('stem range claim');}
 m=p.match(/^A student says (\d+) students read more than \d+ books because they added the values/);
 if(m){assert.notEqual(q.answer,m[1],`${context}: ${p}`);tally('frequency claim');}
 // Rainfall, car parks and seedlings are not measured "for 25 students".
 if(/Is this variable discrete or continuous/.test(p)&&/^A class/.test(p)){assert.ok(!/ for \d+ students/.test(p),`${context}: ${p}`);tally('variable context');}
 // A predicted count of results is a whole number.
 m=p.match(/^A student predicts ([\d.]+) reds in \d+ spins/);
 if(m){assert.ok(Number.isInteger(Number(m[1])),`${context}: ${p}`);tally('whole predicted count');}
 m=p.match(/^For these values the mean is (?:about )?([\d.]+) and/);
 if(m){assert.ok(/^\d+(?:\.\d)?$/.test(m[1]),`${context}: ${p}`);tally('quoted mean');}
 if(/^Each cup costs \$\d+\. What is the mean amount spent per customer\?$/.test(p)){assert.ok(/^\d+(?:\.\d{1,2})?$/.test(q.answer),`${context}: ${q.answer}`);tally('mean spend in cents');}
 // Chance: decimal relative frequencies are exact, so the expected answer can be typed.
 if(p==='Write the observed relative frequency of heads as a decimal.'){const [heads,tosses]=q.cave7Visual.rows[0].map(Number);assert.equal(Number(q.answer),heads/tosses,`${context}: ${heads}/${tosses}`);tally('exact coin frequency');}
 if(p==='Predict the relative frequency of red over 1000 spins. Give a decimal.'){const wedges=q.cave7Visual.apparatus.wedges,red=wedges.filter(x=>x==='#e5484d').length;assert.equal(Number(q.answer),red/wedges.length,context);tally('exact spinner frequency');}
 // Measurement: two materials at one price would make the ratio irrelevant.
 m=p.match(/A costs \$(\d+) per kg and B costs \$(\d+) per kg/);
 if(m){assert.notEqual(m[1],m[2],`${context}: ${p}`);tally('different prices');}
 // A written calculation is typed as an expression, never squeezed into fraction boxes.
 if(/calculation/i.test(p)&&q.answer.includes('÷')){const spec=level7Answer(q);if(spec){assert.equal(spec.kind,'expression',`${context}: ${q.answer}`);assert.ok(markLevel7Answer(spec,q.answer)&&!markLevel7Answer(spec,String(q.answer.split('÷').map(Number).reduce((x,y)=>x/y))),context);tally('division calculation');}}
 // Number pictures support the question without answering it.
 const picture=realm==='number'?number7Picture(p):undefined;
 if(picture){
  assert.notEqual(picture.kind,'squarestrip',`${context}: a table of squares shows the root bound: ${p}`);
  if(/^Which expanded form equals/.test(p)){assert.equal(picture.kind,'placevalue',context);assert.ok(picture.rows.every(r=>r.digits.every(d=>d===null)),`${context}: filled chart gives the expanded form: ${p}`);tally('empty expanded-form chart');}
  if(/whole number is immediately (?:below|above) √/.test(p)){assert.ok(!JSON.stringify(picture).includes(`"${q.answer}"`),`${context}: ${p}`);tally('root bound without squares');}
  if(picture.kind==='tree'){assert.ok(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/.test(q.answer)||q.answer.split(' × ').length>2,`${context}: the first split is the whole factorisation: ${p}`);tally('unfinished factor tree');}
 }
 // Large whole numbers use Australian spacing everywhere a student reads them: 40 706, never 40,706 or 40706.
 for(const text of [p,q.answer,...(q.options??[]),q.explanation??''])assert.ok(!/(?<![\d.,#])\d{5,}|\d,\d{3}(?!\d)/.test(text),`${context}: unspaced large number: ${text}`);
 if(/\d \d{3}(?!\d)/.test(q.answer)){tally('spaced large number');const spec=level7Answer(q);if(spec&&['number','fraction'].includes(spec.kind)){const plain=q.answer.replace(/ /g,'');for(const typed of [plain,q.answer,plain.replace(/\B(?=(?:\d{3})+$)/g,',')])assert.ok(markLevel7Answer(spec,typed),`${context}: typed ${typed}`);}}
 // Space: sorter feedback names the group the shape belongs in.
 if(/lands in the wrong group/.test(p)){assert.match(q.explanation,/But shape [A-F] belongs in [A-Z]/,context);tally('sorter feedback');}
 if(/^A sorter must separate \d+ groups/.test(p)){assert.match(p,/question boxes/,context);tally('sorter boxes');}
}
for(const family of ['empty expanded-form chart','root bound without squares','unfinished factor tree','spaced large number','distinct HCF/LCM','prime order','stem range claim','frequency claim','quoted mean','mean spend in cents','exact coin frequency','exact spinner frequency','different prices','sorter feedback','sorter boxes','division calculation','variable context','whole predicted count'])assert.ok(counts[family]>0,`No ${family} questions were sampled`);
console.log(`PASS ${sampled} Level 7 samples: articles, mistaken claims, distinct givens, prime order, tidy means, exact decimals, prices, sorter wording, typed calculations, answer-free Number pictures and spaced large numbers.`,JSON.stringify(counts));

// Children read Level 7 negatives with a true minus sign, and the correct answer as it was written, not the marker's copy.
assert.equal(level7Shown('y7-space-w7-l1','P(-4, 1) and P(-5, -1)'),'P(−4, 1) and P(−5, −1)');
assert.equal(level7Shown('y7-w6-l2','-1 < -0.75'),'−1 < −0.75');
assert.equal(level7Shown('y6-number-w1-l1','-4'),'-4');
{const q={kind:'multiple_choice',lessonId:'y7-measurement-w9-l1',prompt:'Which calculation gives the third angle?',options:['180 − 70 − 45','180 − 40 − 25','180 + 70 − 45','70 + 45'],answer:'180 − 70 − 45',explanation:'A point at (-2, 3) moves.'};
 assert.equal(getQuestionCorrectAnswer(q),'180 − 70 − 45');assert.equal(getQuestionExplanation(q,'x'),'A point at (−2, 3) moves.');
 assert.equal(getQuestionCorrectAnswer({...q,lessonId:'y7-w3-l2',prompt:'Which number is it?',options:['30 304','3 304','303 040','30 340'],answer:'30 304'}),'30 304');
 console.log('PASS Level 7 shown text: true minus signs, answers as written.');}
