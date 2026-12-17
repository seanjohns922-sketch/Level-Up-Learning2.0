import assert from 'node:assert/strict';
import { activityHarness } from './test-support/activity-harness.mjs';
let checks = 0;
function typed(component, questionData, value, expected) {
  let correct = 0, wrong = 0;
  const ui = activityHarness(`components/activities/${component}.tsx`, { questionData, onCorrect: () => correct++, onWrong: () => wrong++ });
  ui.input(0, value); ui.click('Check answer');
  assert.equal(correct, expected ? 1 : 0, `${component}: ${JSON.stringify(value)} for ${questionData.prompt}`);
  if (String(value).trim()) assert.equal(wrong, expected ? 0 : 1, `${component}: wrong callback`);
  checks++;
}
const mab = { kind: 'place_value_builder', mode: 'missing_mab_part', targetNumber: 596, placeValues: ['hundreds','tens','ones'], hundreds: 5, tens: 9, ones: null, place: 'ones', prompt: 'The number is 596. How many ones are missing?', answer: 6 };
for (const [value, expected] of [['6',true],['0',false],['596',false],['',false]]) typed('PlaceValueBuilder', mab, value, expected);
for (const [place, answer, hidden] of [['tens',90,{tens:null,ones:6}],['hundreds',500,{hundreds:null,ones:6}]]) {
  const q = {...mab,...hidden,place,answer}; typed('PlaceValueBuilder',q,answer,true);typed('PlaceValueBuilder',q,0,false);
}
for (const [answer, accepted, rejected] of [['6','6','0'],['0','0','1'],['0.5','.5','0.6'],['1200','1,200','120'],['-4','-4','4'],['2.05','2.050','2.04']]) {
  const q = {kind:'typed_response',prompt:'Type the answer.',answer};
  typed('TypedResponseActivity',q,accepted,true);typed('TypedResponseActivity',q,rejected,false);typed('TypedResponseActivity',q,'',false);
}
// Money: a leading "$" never changes the number, and never makes a wrong amount right.
for (const [answer, accepted, rejected] of [['$5',['5','$5','$5.00','5.0'],['6','$6','$','$50']],['5.40',['$5.40','$5.4','5.4'],['$5.04','$54','5.04']],['$5.40',['5.4','5.40','$5.40'],['5.04','$5.41','$']]]) {
  const q = {kind:'typed_response',prompt:'Type the amount.',answer};
  for (const value of accepted) typed('TypedResponseActivity',q,value,true);
  for (const value of rejected) typed('TypedResponseActivity',q,value,false);
}
const visual = {type:'mab',placeValues:mab.placeValues,hundreds:5,tens:9,ones:null};
for (const prompt of [mab.prompt,'The number is 596. The MAB shows 5 hundreds, 9 tens, ? ones. What is the missing value?']) {
  typed('TypedResponseActivity',{kind:'typed_response',prompt,answer:'6',visual},'6',true);
  typed('TypedResponseActivity',{kind:'typed_response',prompt,answer:'6',visual},'0',false);
}

function submit(component, questionData, values, expected, button = 'Check answer') {
  let correct = 0, wrong = 0;
  const ui = activityHarness(`components/activities/${component}.tsx`, {questionData,onCorrect:()=>correct++,onWrong:()=>wrong++});
  values.forEach((value,index)=>ui.input(index,value));ui.click(button);
  assert.equal(correct,expected ? 1 : 0,`${component}: ${JSON.stringify(values)} for ${JSON.stringify(questionData)}`);
  if(expected) assert.equal(wrong,0);
  checks++;
}
for(const [values,expected] of [[['1','2'],true],[['2','4'],true],[['1','0'],false],[['1','3'],false],[['',''],false]]) {
  submit('TypedResponseActivity',{kind:'typed_response',prompt:'Write one half as a fraction.',answer:'1/2'},values,expected);
}
for (const [values,expected] of [[['1','1','2'],true],[['0','3','2'],true],[['1','2','4'],true],[['1','1','3'],false]]) {
  submit('TypedResponseActivity',{kind:'typed_response',prompt:'Write the answer.',answer:'1 1/2',inputType:'flexible_fraction'},values,expected);
}
for(const [mode,values,expected] of [['standard_partition',['5','9','6'],true],['standard_partition',['5','8','6'],false],['flexible_partition',['4','19','6'],true],['flexible_partition',['5','9','6'],false]]) {
  submit('PartitionExpand',{kind:'partition_expand',prompt:'Partition 596.',target:596,standard:{hundreds:500,tens:90,ones:6},mode},values,expected);
}
function choice(component, questionData, answer, expected) {
  let correct=0,wrong=0;const ui=activityHarness(`components/activities/${component}.tsx`,{questionData,onCorrect:()=>correct++,onWrong:()=>wrong++});
  ui.click(String(answer));assert.equal(correct,expected ? 1 : 0,`${component}: ${answer}`);assert.equal(wrong,expected ? 0 : 1);checks++;
}
for(const [component,q,right,wrong] of [
 ['Arrays',{kind:'arrays',prompt:'How many dots?',rows:3,columns:4,mode:'total',answer:12,options:[7,12,16]},12,7],
 ['Arrays',{kind:'arrays',prompt:'Write the repeated addition.',rows:3,columns:4,mode:'repeated_addition',answer:12,repeatedAddition:'4 + 4 + 4',options:['4 + 4 + 4','3 + 3 + 3']},'4 + 4 + 4','3 + 3 + 3'],
 ['AdditionStrategy',{kind:'addition_strategy',prompt:'Add.',a:17,b:9,mode:'jump',answer:26,options:[26,25]},26,25],
 ['SubtractionStrategy',{kind:'subtraction_strategy',prompt:'Subtract.',total:17,remove:9,mode:'jump',answer:8,options:[8,9]},8,9],
 ['DivisionGroups',{kind:'division_groups',prompt:'How many groups?',total:12,groups:3,groupSize:4,answer:3,options:[3,4]},3,4],
]) {choice(component,q,right,true);choice(component,q,wrong,false);}

for(const [value,expected] of [['0',true],['',false],['1',false]]) {
 let complete=0; const ui=activityHarness('components/TypeTheNumber.tsx',{answer:0,mode:'number',rounds:1,onComplete:()=>complete++});
 ui.input(0,value);ui.click('Check');ui.flushTimers();assert.equal(complete,expected ? 1 : 0,`Early number input ${JSON.stringify(value)}`);checks++;
}
for (const answer of [6,5]) {
 let correct=0,wrong=0;
 const task={kind:'rulerMeasure',scene:'measure',prompt:'How long is the leaf?',rulerCm:9,object:{label:'leaf',icon:'🍃',lengthCm:6},options:[7,5,6],correctAnswer:6};
 const ui=activityHarness('components/measurelands/MeasurelandsRulerCard.tsx',{task,onCorrect:()=>correct++,onWrong:()=>wrong++},'MeasurelandsRulerCard');
 ui.click(`${answer} cm`);assert.equal(correct,answer===6 ? 1 : 0);assert.equal(wrong,answer===6 ? 0 : 1);checks++;
}


for(const [values,expected] of [[['2','3','8','10'],true],[['10','8','3','2'],false],[['2','','8','10'],false]]) {
 submit('TypedResponseActivity',{kind:'typed_response',prompt:'Type the numbers from smallest to largest.',answer:'2, 3, 8, 10'},values,expected);
}
for (const [values,expected] of [[['0.5','50'],true],[['.5','50%'],true],[['0.5','5'],false],[['','50'],null]]) {
 const correct=[],wrong=[];
 const ui=activityHarness('components/activities/TypedResponseActivity.tsx',{questionData:{kind:'typed_response',prompt:'Convert one half to a decimal and a percentage.',answer:'0.5',visual:{type:'fraction_decimal_percent_conversion',fraction:'1/2',numerator:1,denominator:2,decimalAnswer:'0.5',percentAnswer:'50%'}},onCorrect:v=>correct.push(v),onWrong:v=>wrong.push(v)});
 values.forEach((v,i)=>ui.input(i,v));ui.click('Check answer');
 const response=`${values[0]}; ${values[1].replace(/%$/, '')}%`;
 assert.deepEqual(correct,expected===true?[response]:[]);
 assert.deepEqual(wrong,expected===false?[response]:[]);
 checks++;
}
for(const [values,expected] of [[['40','28','68'],true],[['40','29','69'],false],[['40','','68'],false]]) {
 const correct=[],wrong=[];
 const ui=activityHarness('components/activities/TypedResponseActivity.tsx',{questionData:{kind:'typed_response',prompt:'Use the box method for 17 × 4.',answer:'68',visual:{type:'box_method',leftValue:17,topValue:4}},onCorrect:v=>correct.push(v),onWrong:v=>wrong.push(v)});
 ui.mount();
 // 17 splits into 10 and 7; use 40 + 28 = 68, independently of the renderer.
 values.forEach((v,i)=>ui.input(i,v));ui.click('Check answer');
 assert.deepEqual(correct,expected===true?['68']:[]);
 assert.deepEqual(wrong,expected===false?[values[2]]:[]);
 checks++;
}
// Check that multi-step controls preserve the actual response for reporting.
for (const type of ['percent_structured_method', 'discount_step_method', 'multi_step_method']) {
 const correct=[],wrong=[];
 const visual={type,method:'decimal',percent:25,amount:80,price:80,item:'Bag',contextLabel:'Find one quarter of 80.',steps:[{prompt:'25 ÷ 100',answer:'0.25'},{prompt:'0.25 × 80',answer:'20'}]};
 if(type==='discount_step_method') visual.steps.push({prompt:'80 − 20',answer:'60'});
 const finalAnswer=type==='discount_step_method'?'60':'20';
 const ui=activityHarness('components/activities/TypedResponseActivity.tsx',{questionData:{kind:'typed_response',prompt:type==='discount_step_method'?'Find the price after a 25% discount on $80.':'Find 25% of 80.',answer:finalAnswer,visual},onCorrect:v=>correct.push(v),onWrong:v=>wrong.push(v)});
 ui.click('Check step');assert.equal(wrong.length,0);assert.equal(correct.length,0);
 ui.input(0,'0.5');ui.click('Check step');assert.deepEqual(wrong,['0.5']);
 ui.input(0,'0.25');ui.click('Check step');assert.equal(correct.length,0);
 assert(ui.nodes('input')[0].props.disabled,'Completed step is locked');
 ui.input(1,'20');
 if(type==='discount_step_method') {ui.click('Check step');assert.equal(correct.length,0);ui.input(2,'60');}
 ui.click('Check answer');assert.deepEqual(correct,[finalAnswer]);
 ui.click('Check answer');assert.equal(correct.length,1,'Completed method cannot submit twice');
 checks+=5;
}
// Drag tasks: the hands-on part must be finished before the answer opens, a tap deals pieces
// fairly, and a wrong answer reports what the child gave.
{
  // The harness stands in for imported components; a default import (DragPiece) arrives as "default".
  const pieces = (ui) => ui.nodes('default').filter((node) => typeof node.props.onPlace === 'function');
  const marks = () => { const m = { correct: 0, wrong: [] }; return [m, { onCorrect: () => m.correct++, onWrong: (answer) => m.wrong.push(answer) }]; };
  const tapAll = (ui, labelStart) => { for (let guard = 0; guard < 99; guard++) { const piece = pieces(ui).find((node) => node.props.label.startsWith(labelStart)); if (!piece) return; piece.props.onPlace(null); } };
  for (const [mode, groups, groupSize] of [['sharing', 5, 2], ['grouping', 3, 4], ['sharing', 3, 10]]) {
    const total = groups * groupSize; const answer = mode === 'sharing' ? groupSize : groups;
    const [m, callbacks] = marks();
    const ui = activityHarness('components/activities/DivisionDragTask.tsx', { questionData: { kind: 'division_groups', prompt: '', total, groups, groupSize, answer, options: [answer], mode, handsOn: true }, ...callbacks });
    assert.equal(ui.nodes('TypedAnswerRow')[0].props.ready, false, `${mode}: answer shut before sharing`);
    tapAll(ui, mode === 'sharing' ? 'Strawberry' : 'Counter');
    const row = ui.nodes('TypedAnswerRow')[0];
    assert.equal(row.props.ready, true, `${mode} ${total}: tapping shares everything fairly`);
    row.props.onSubmit(answer + 1); row.props.onSubmit(answer);
    assert.deepEqual([m.correct, m.wrong], [1, [String(answer + 1)]], `${mode}: marks the typed number`);
    checks += 3;
  }
  {
    const [m, callbacks] = marks();
    const ui = activityHarness('components/activities/DivisionDragTask.tsx', { questionData: { kind: 'division_groups', prompt: '', total: 4, groups: 2, groupSize: 2, answer: 2, options: [2], mode: 'sharing', handsOn: true }, ...callbacks });
    const strawberry = () => pieces(ui)[0];
    strawberry().props.onPlace('0'); strawberry().props.onPlace('0'); strawberry().props.onPlace('0'); strawberry().props.onPlace('1');
    assert.equal(ui.nodes('TypedAnswerRow')[0].props.ready, false, 'An unfair share keeps the answer shut');
    assert.equal(m.correct + m.wrong.length, 0); checks++;
  }
  {
    const [m, callbacks] = marks();
    const ui = activityHarness('components/activities/CountUpChange.tsx', { prompt: 'You buy a book for $6. You pay with $10. How much change do you get?', answer: 4, countUp: { item: 'book', cost: 6, payment: 10 }, ...callbacks });
    const coin = (label) => pieces(ui).find((node) => node.props.label.startsWith(label));
    assert.equal(ui.nodes('TypedAnswerRow')[0].props.ready, false);
    coin('$2').props.onPlace('track'); coin('$2').props.onPlace('track'); coin('$2').props.onPlace('track');
    assert.equal(ui.nodes('TypedAnswerRow')[0].props.ready, true, 'Counting up stops at the payment, never past it');
    ui.nodes('TypedAnswerRow')[0].props.onSubmit(6); ui.nodes('TypedAnswerRow')[0].props.onSubmit(4);
    assert.deepEqual([m.correct, m.wrong], [1, ['$6']]); checks += 2;
  }
  for (const [target, tens, ones] of [[34, 3, 4], [20, 2, 0]]) {
    const [m, callbacks] = marks();
    const ui = activityHarness('components/placevalue/MabBuild.tsx', { target, ...callbacks });
    const put = (label, times) => { for (let i = 0; i < times; i++) pieces(ui).find((node) => node.props.label.startsWith(label)).props.onPlace(null); };
    put('Ten rod. Tap to put', tens); put('One cube. Tap to put', ones + 1);
    ui.nodes('DragCheckButton')[0].props.onClick();
    put('One cube. Tap to take', 1);
    ui.nodes('DragCheckButton')[0].props.onClick();
    assert.deepEqual([m.correct, m.wrong], [1, [String(target + 1)]], `MAB ${target}`); checks++;
  }
  {
    const [m, callbacks] = marks();
    const ui = activityHarness('components/placevalue/MabTrade.tsx', { prompt: '', tens: 1, ones: 13, ...callbacks });
    assert(ui.nodes('NumberBox').every((box) => box.props.disabled), 'Trade boxes stay shut until the trade');
    pieces(ui)[0].props.onPlace('tens');
    const [tensBox, onesBox] = ui.nodes('NumberBox');
    tensBox.props.onChange('2'); onesBox.props.onChange('13'); ui.nodes('DragCheckButton')[0].props.onClick();
    ui.nodes('NumberBox')[1].props.onChange('3'); ui.nodes('DragCheckButton')[0].props.onClick();
    assert.deepEqual([m.correct, m.wrong], [1, ['2 tens and 13 ones']]); checks++;
  }
  {
    const [m, callbacks] = marks();
    const ui = activityHarness('components/week7/MoneyMakeAmount.tsx', { target: 8, ...callbacks });
    const money = (label) => pieces(ui).find((node) => node.props.label.startsWith(label));
    money('$5').props.onPlace('purse'); money('$2').props.onPlace('purse'); money('$2').props.onPlace('purse');
    ui.nodes('DragCheckButton')[0].props.onClick();
    money('$2 in the purse').props.onPlace('tray'); money('$1').props.onPlace(null);
    ui.nodes('DragCheckButton')[0].props.onClick();
    assert.deepEqual([m.correct, m.wrong], [1, ['$9']], 'Purse marks the total, and money comes back out'); checks++;
  }
}
console.log(`PASS: ${checks} production input/marking handler cases. Includes equivalent fractions, mixed numbers, ordering, zero, place value, partitions, arithmetic choices and ruler measurement. Shallow interaction tests do not certify browser lifecycle or layout.`);
