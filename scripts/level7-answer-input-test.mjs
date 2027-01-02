import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
import {createRequire} from 'node:module';
import {loadCave7} from './cave7-loader.mjs';
const require=createRequire(import.meta.url),contract=loadCave7('lib/level7-answer.ts');
let state=[],cursor=0;
const react={...require('react'),useState(initial){const i=cursor++;if(!(i in state))state[i]=typeof initial==='function'?initial():initial;return [state[i],v=>{state[i]=typeof v==='function'?v(state[i]):v;}];},useRef(initial){const i=cursor++;if(!(i in state))state[i]={current:initial};return state[i];}};
const module={exports:{}};
new Function('require','module','exports',ts.transpileModule(fs.readFileSync('components/activities/Level7AnswerInput.tsx','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText)(name=>name==='react'?react:name==='@/lib/level7-answer'?contract:name==='@/lib/useRealmTheme'?{getRealmTheme:()=>({borderRing:'#345',ctaFrom:'#456'})}:name==='@/components/ReadAloudBtn'?{default:()=>null}:/^\.\/Level7(Build|Place|Sorter)Input$/.test(name)?{default:()=>null}:require(name),module,module.exports);
// The default export routes to the typed input; render that element directly.
const Component=props=>{const e=module.exports.default(props);return typeof e.type==='function'?e.type(e.props):e;};
const walk=(e,p)=>!e?[]:Array.isArray(e)?e.flatMap(x=>walk(x,p)):typeof e!=='object'?[]:[...(p(e)?[e]:[]),...walk(e.props?.children,p)];
let answers=[],edits=0,props;
function render(){cursor=0;return Component(props);}
function setup(kind,expected,initialValue=''){state=[];answers=[];edits=0;props={spec:{kind,expected,prompt:''},initialValue,onAnswer:(...x)=>answers.push(x),onEditing:()=>edits++};return render();}
function enter(i,value){const input=walk(render(),e=>e.type==='input')[i];input.props.onChange({target:{value}});}
function submit(){render().props.onSubmit({preventDefault(){}});}
setup('fraction','1/2');assert.equal(walk(render(),e=>e.type==='input').length,2);submit();assert.equal(answers.length,0);enter(0,'2');enter(1,'0');submit();assert.equal(answers.length,0);enter(1,'4');submit();assert.deepEqual(answers.at(-1),[true,'2/4']);assert.ok(edits>0);
setup('fraction','1/2','0.5');assert.equal(walk(render(),e=>e.type==='input').length,1);submit();assert.deepEqual(answers.at(-1),[true,'0.5']);
setup('coordinates','(-2, 3)');enter(0,'-2');enter(1,'3');submit();assert.deepEqual(answers.at(-1),[true,'-2, 3']);enter(1,'4');submit();assert.deepEqual(answers.at(-1),[false,'-2, 4']);
setup('ratio','2:3');enter(0,'4');enter(1,'6');submit();assert.deepEqual(answers.at(-1),[true,'4:6']);
setup('expression','2(n+3)');enter(0,'2*n+6');submit();assert.deepEqual(answers.at(-1),[true,'2×n+6'] /* typed * is shown as × */);
setup('set','1, 2, 3');enter(0,'3, 2, 1');submit();assert.deepEqual(answers.at(-1),[true,'3, 2, 1']);
console.log('PASS answer controls: labelled fields, blanks, zero denominator, fraction equivalence, restored decimal input, coordinates, ratios, expressions, sets and edit invalidation.');
const sessionSource=fs.readFileSync('app/session/page.tsx','utf8');
const ast=ts.createSourceFile('session.tsx',sessionSource,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
const bodies=ast.statements.filter(n=>ts.isFunctionDeclaration(n)&&['isQuizQuestionCorrect','buildQuizQuestionResults'].includes(n.name?.text)).map(n=>n.getText(ast)).join('\n');
const snapshotFns=new Function(ts.transpileModule(bodies,{compilerOptions:{target:ts.ScriptTarget.ES2022}}).outputText+'\nreturn {buildQuizQuestionResults};')();
const rows=snapshotFns.buildQuizQuestionResults([{id:'fraction',kind:'lessonActivity',prompt:'Find half',lessonTag:1,questionData:{answer:'1/2'}},{id:'wrong',kind:'lessonActivity',prompt:'Find half',lessonTag:1,questionData:{answer:'1/2'}}],{},{},{},{},{},{},{fraction:{attempted:true,correct:true,response:'2/4'},wrong:{attempted:true,correct:false,response:'3/4'}});
assert.equal(rows[0].selectedAnswer,'2/4');assert.equal(rows[0].correctAnswer,'1/2');assert.equal(rows[0].correct,true);assert.equal(rows[1].selectedAnswer,'3/4');assert.equal(rows[1].correct,false);
console.log('PASS actual quiz report builder retains entered fractions and canonical answers with the saved score.');
setup('fraction','1/2');enter(0,'2');enter(1,'4');submit();
assert.deepEqual(answers,[[true,'2/4']]);
const words=e=>e==null||typeof e==='boolean'?'':typeof e==='string'||typeof e==='number'?String(e):Array.isArray(e)?e.map(words).join(' '):words(e.props?.children);
assert.match(words(render()),/Correct! 2\/4 simplifies to 1\/2/);
props.disabled=true;
assert.ok(walk(render(),e=>e.type==='input').every(e=>e.props.disabled));
assert.ok(!walk(render(),e=>e.type==='button'&&e.props.children==='Show me how')[0].props.disabled);
walk(render(),e=>e.type==='button'&&e.props.children==='Show me how')[0].props.onClick();
assert.match(words(render()),/Divide the top and bottom by 2/);
setup('fraction','1/2');props.spec.format='simplest';enter(0,'2');enter(1,'4');submit();
assert.equal(answers.length,0,'Equivalent unsimplified answers must not score as wrong');
assert.deepEqual(walk(render(),e=>e.type==='input').map(e=>e.props.value),['2','4']);
assert.match(words(render()),/right value/);assert.ok(!words(render()).includes('Simplest form: 1/2'));
walk(render(),e=>e.type==='button'&&e.props.children==='Show me how')[0].props.onClick();
assert.match(words(render()),/Simplest form: 1\/2/);
enter(0,'1');enter(1,'2');submit();assert.deepEqual(answers,[[true,'1/2']]);
setup('fraction','1/2');enter(0,'2');enter(1,'6');submit();assert.deepEqual(answers,[[false,'2/6']]);assert.equal(walk(render(),e=>e.type==='aside').length,0);
const tip=contract.level7SimplificationTip;
assert.equal(tip({kind:'fraction',expected:'-1/2',prompt:''},'-2/4').simplified,'-1/2');
assert.equal(tip({kind:'fraction',expected:'0',prompt:''},'0/4').simplified,'0');
assert.equal(tip({kind:'fraction',expected:'2',prompt:''},'8/4').simplified,'2');
assert.equal(tip({kind:'ratio',expected:'2:3',prompt:'',format:'simplest'},'4:6').required,true);
assert.equal(tip({kind:'number',expected:'0.5',prompt:'',format:'decimal'},'2/4'),null);
console.log('PASS simplification feedback: correct credit, optional steps, unpenalised simplest-form retry, preserved fields, wrong-answer isolation, negative fractions, zero, whole results and ratios.');
// Rate labels must reach the visible answer box and its read-aloud instructions.
const {pattern7Question}=loadCave7('data/activities/cave7/pattern-questions.ts');
const rateCases=new Map();
for(let seed=1;seed<=25;seed++){
 const q=pattern7Question(7,3,seed*7919,'apply_create'),s=contract.level7Answer(q);rateCases.set(s.unit,s);
}
const speed=contract.level7Answer(pattern7Question(11,1,7919,'reasoning'));rateCases.set(speed.unit,speed);
assert.equal(rateCases.size,5);
for(const [unit,spec] of rateCases){
 setup(spec.kind,spec.expected);props.spec=spec;
 assert.ok(words(render()).includes(unit),`Visible unit: ${unit}`);
 const speech=walk(render(),e=>e.props?.label==='Read answer instructions')[0];
 assert.ok(speech.props.text.includes(`Unit: ${unit}.`),`Spoken unit: ${unit}`);
 enter(0,`${spec.expected} ${unit}`);submit();assert.equal(answers.at(-1)[0],true);
 enter(0,`${Number(spec.expected)+1} ${unit}`);submit();assert.equal(answers.at(-1)[0],false);
}
console.log('PASS Level 7 rate units: five contexts show and narrate complete units; typed units accepted with correct values only.');
// A typed expression shows maths symbols, but a slash between digits stays a fraction (3/4 ÷ 5/6, not 3÷4 ÷ 5÷6).
{const {mathSymbols}=module.exports;
 assert.equal(mathSymbols('3/4 / 5/6'),'3/4 ÷ 5/6');
 assert.equal(mathSymbols('48 / 6'),'48 ÷ 6');
 assert.equal(mathSymbols('(4+2)/3'),'(4+2)÷3');
 assert.equal(mathSymbols('15^2 - 14*2'),'15² − 14×2');
 console.log('PASS typed expressions: maths symbols shown, fractions kept as fractions.');}
// iPad height (LATER-017): a fraction's box names sit beside its boxes, and "Fill in each answer box" and "Use a decimal
// instead" sit in Check answer's own row, so a half-filled fraction never pushes the quiz's Next off an 820-pixel screen.
setup('fraction','1/2');enter(0,'1');submit();
{
 const tree=render(),row=walk(tree,e=>Array.isArray(e.props?.children)&&walk(e.props.children,c=>c.type==='button'&&c.props.type==='submit').length>0&&e.type==='div').at(-1);
 assert.ok(row,'Check answer sits in a row');
 assert.match(words(row),/Fill in each answer box/,'the blank-box note sits beside Check answer');
 assert.match(words(row),/Use a decimal instead/,'the decimal switch sits beside Check answer');
 const labels=walk(tree,e=>e.type==='label'&&/Numerator|Denominator/.test(words(e)));
 assert.equal(labels.length,2);
 for(const l of labels)assert.match(l.props.className,/\bflex items-center\b/,'a fraction box name sits beside its box');
}
console.log('PASS Level 7 fraction answers add no height: box names beside the boxes, the blank-box note and decimal switch beside Check answer.');
// iPad height (Level 7 Week 8 Number quiz, "One jug holds 1/4 L … and another holds 1/5 L"): a two-line question with its
// jugs picture beside the typed answer put Next at 799-841. Beside a quiz picture the answer box is spaced tighter, the
// picture is capped at 208 px (not 260), and the jugs drawing has no empty band above the rims.
setup('fraction','1/2');props.compact=true;
{
 const form=render();
 assert.match(form.props.className,/\bp-4\b/,'a compact answer box has tighter padding');
 assert.equal(walk(form.props.children,e=>e.type==='div'&&/\bmt-5\b/.test(e.props.className??'')).length,0,'a compact answer box keeps its rows close');
}
{
 const card=fs.readFileSync('components/activities/MultipleChoiceActivity.tsx','utf8'),picture=fs.readFileSync('components/lesson/level7/Number7Picture.tsx','utf8');
 assert.match(card,/const level7QuizTypedBesidePicture = renderMode === "quiz" && !!constructed && !!number7Pic;/);
 assert.match(card,/level7QuizTypedBesidePicture\?"\[&_svg\]:!max-h-\[208px\]":"\[&_svg\]:!max-h-\[260px\]"/,'a quiz picture beside a typed answer is capped at 208 px');
 assert.match(card,/compact=\{level7QuizTypedBesidePicture\}/,'the typed answer beside a quiz picture is compact');
 // Week 11's receipts ("Which model gives the final cost?"): beside the picture the answer takes half the card, so its
 // instructions and maths keys each fit one line (Next was at 791-833).
 assert.match(card,/<VisualAnswerLayout even=\{level7QuizSentences\|\|level7QuizTypedBesidePicture\}/,'a typed answer beside a quiz picture takes half the card');
 assert.match(picture.slice(picture.indexOf('function Jugs(')),/^[\s\S]*?viewBox="0 22 380 216"/,'the jugs drawing starts just above the rims');
}
console.log('PASS Level 7 quiz typed answers beside a picture stay on an iPad screen: compact answer box, 208 px picture, jugs without an empty band.');
