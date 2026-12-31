import assert from 'node:assert/strict';
import { activityHarness } from './test-support/activity-harness.mjs';
import { chanceCases, chanceRound2Cases, numberRound2Cases, patternRound2Cases, starpathRound2Cases, measurelandsCases, measurelandsRound2Cases, numberCases, patternCases, starpathCases, statisticaCases, statisticaRound2Cases } from './test-support/level4-6-marking-cases.mjs';
let checks = 0;
function typed(component, questionData, value, expected) {
  let correct = 0, wrong = 0;
  const ui = activityHarness(`components/activities/${component}.tsx`, { questionData, onCorrect: () => correct++, onWrong: () => wrong++ });
  ui.input(0, value); ui.click('Check answer');
  assert.equal(correct, expected ? 1 : 0, `${component}: ${JSON.stringify(value)} for ${questionData.prompt}`);
  if (String(value).trim()) assert.equal(wrong, expected ? 0 : 1, `${component}: wrong callback`);
  checks++;
}
// L5-2: "Write 2.35 to thousandths" checks the renaming: exactly three decimal places, the same value.
{
  const rename = { kind: 'typed_response', prompt: 'The place value chart shows 2.35. Write the same value to thousandths.', answer: '2.350', decimalPlaces: 3 };
  for (const [value, expected] of [['2.350', true], [' 2.350 ', true], ['2.35', false], ['2.3500', false], ['2.351', false], ['2350', false]]) typed('TypedResponseActivity', rename, value, expected);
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
for (const [values,expected] of [[['0.5','50'],true],[['.5','50%'],true],[['0.50','50'],true],[['0.500','50.0%'],true],[['0.5','5'],false],[['0.05','50'],false],[['','50'],null]]) {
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
  // The share board is drawn by ShareGroupBoard; its state (lib/share-group) is what the card marks.
  const board = (ui) => ui.nodes('default').find((node) => node.props.state)?.props.state;
  const tapShare = (ui) => { for (let guard = 0; guard < 99; guard++) { const s = board(ui); if (s.ready || s.left === 0) return; if (s.setup.mode === 'sharing') s.share(s.dealTo); else s.group(); } };
  for (const [mode, groups, groupSize] of [['sharing', 5, 2], ['grouping', 3, 4], ['sharing', 3, 10]]) {
    const total = groups * groupSize; const answer = mode === 'sharing' ? groupSize : groups;
    const [m, callbacks] = marks();
    const ui = activityHarness('components/activities/DivisionDragTask.tsx', { questionData: { kind: 'division_groups', prompt: '', total, groups, groupSize, answer, options: [answer], mode, handsOn: true }, ...callbacks });
    assert.equal(ui.nodes('TypedAnswerRow')[0].props.ready, false, `${mode}: answer shut before sharing`);
    tapShare(ui);
    const row = ui.nodes('TypedAnswerRow')[0];
    assert.equal(row.props.ready, true, `${mode} ${total}: tapping shares everything fairly`);
    row.props.onSubmit(answer + 1); row.props.onSubmit(answer);
    assert.deepEqual([m.correct, m.wrong], [1, [String(answer + 1)]], `${mode}: marks the typed number`);
    checks += 3;
  }
  {
    const [m, callbacks] = marks();
    const ui = activityHarness('components/activities/DivisionDragTask.tsx', { questionData: { kind: 'division_groups', prompt: '', total: 4, groups: 2, groupSize: 2, answer: 2, options: [2], mode: 'sharing', handsOn: true }, ...callbacks });
    board(ui).share(0); board(ui).share(0); board(ui).share(0); board(ui).share(1);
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
    const mat = () => ui.nodes('default').find((node) => node.props.onAdd).props;
    const put = (place, times) => { for (let i = 0; i < times; i++) mat().onAdd(place); };
    put('tens', tens); put('ones', ones + 1);
    ui.nodes('DragCheckButton')[0].props.onClick();
    mat().onRemove('ones');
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
// Level 1 hands-on cards: the model must be built before the answer opens, the marking is the
// lesson's own, and a wrong answer reports what the child gave.
{
  const marks = () => { const m = { correct: 0, wrong: [] }; return [m, { onCorrect: () => m.correct++, onWrong: (answer) => m.wrong.push(answer) }]; };
  // Buttons and pieces passed to the hint bar's actions, which the shallow walk does not visit.
  const resolve = (node) => (typeof node?.type === 'function' ? node.type(node.props) : node);
  const action = (ui, test) => [ui.nodes('DragHintBar')[0].props.actions].flatMap((node) => [node, node?.props?.children]).flat(Infinity).map(resolve).find((node) => node && test(node));
  const check = (ui) => action(ui, (node) => node.type === 'DragCheckButton').props.onClick();
  {
    // Split 49: a split that leaves blocks in the middle is wrong and says what was made; a full split is right.
    const [m, callbacks] = marks();
    const ui = activityHarness('components/placevalue/SplitStepper.tsx', { target: 49, ...callbacks });
    const board = () => ui.nodes('default').find((node) => node.props.onChange).props;
    board().onChange({ part1: { tens: 2, ones: 0 }, whole: { tens: 1, ones: 6 }, part2: { tens: 1, ones: 3 } });
    check(ui);
    board().onChange({ part1: { tens: 2, ones: 0 }, whole: { tens: 0, ones: 0 }, part2: { tens: 2, ones: 9 } });
    check(ui);
    assert.deepEqual([m.correct, m.wrong], [1, ['20 + 13']], 'Split marks the two parts'); checks++;
  }
  {
    // What number is shown? The answer box waits until every counter is bundled, then marks the typed number.
    const [m, callbacks] = marks();
    const ui = activityHarness('components/week4/GroupingEstimate.tsx', { tensGroups: 2, ones: 3, answer: '23', ...callbacks });
    assert.equal(ui.nodes('TypedAnswerRow')[0].props.ready, false, 'The box waits for the bundling');
    for (let i = 0; i < 23; i++) ui.nodes('default').find((node) => node.props.onAdd).props.onAdd(1);
    const row = ui.nodes('TypedAnswerRow')[0];
    assert.equal(row.props.ready, true); row.props.onSubmit(32); row.props.onSubmit(23);
    assert.deepEqual([m.correct, m.wrong], [1, ['32']]); checks += 2;
  }
  {
    // 70 to 120: some tens come ready-made, so only the loose counters are bundled (95 = 8 ready tens + 15 loose).
    const [m, callbacks] = marks();
    const ui = activityHarness('components/week4/GroupingEstimate.tsx', { tensGroups: 9, ones: 5, readyTens: 8, answer: '95', ...callbacks });
    for (let i = 0; i < 14; i++) ui.nodes('default').find((node) => node.props.onAdd).props.onAdd(1);
    assert.equal(ui.nodes('TypedAnswerRow')[0].props.ready, false, 'One loose counter is still out');
    ui.nodes('default').find((node) => node.props.onAdd).props.onAdd(1);
    const row = ui.nodes('TypedAnswerRow')[0];
    assert.equal(row.props.ready, true); row.props.onSubmit(95);
    assert.deepEqual([m.correct, m.wrong], [1, []]); checks += 2;
  }
  {
    // Act out "9 eats 7": the box opens once 7 are eaten, then marks the typed number.
    const [m, callbacks] = marks();
    const ui = activityHarness('components/level1/hands-on/ActOutCards.tsx', { prompt: 'Mia has 9 apples. Mia eats 7. How many left?', mode: 'take', start: 9, change: 7, item: 'apple', awayTitle: 'Eaten', answer: 2, ...callbacks }, 'ActOutStoryCard');
    assert.equal(ui.nodes('TypedAnswerRow')[0].props.ready, false);
    for (let i = 0; i < 7; i++) ui.nodes('default').find((node) => node.props.onMove).props.onMove(1);
    const row = ui.nodes('TypedAnswerRow')[0];
    assert.equal(row.props.ready, true); row.props.onSubmit(3); row.props.onSubmit(2);
    assert.deepEqual([m.correct, m.wrong], [1, ['3']]); checks += 2;
  }
  {
    // Take away 5 from 12: checking with 4 moved reports the 8 left.
    const [m, callbacks] = marks();
    const ui = activityHarness('components/level1/hands-on/ActOutCards.tsx', { prompt: '12 - 5', total: 12, remove: 5, ...callbacks }, 'TakeAwayCard');
    const mats = () => ui.nodes('default').find((node) => node.props.onMove).props;
    for (let i = 0; i < 4; i++) mats().onMove(1);
    check(ui); mats().onMove(1); check(ui);
    assert.deepEqual([m.correct, m.wrong], [1, ['8']]); checks++;
  }
  {
    // Bar model: the missing part is built block by block, then typed once.
    const [m, callbacks] = marks();
    const ui = activityHarness('components/week8/BarModelBuilder.tsx', { total: 12, part: 5, answer: 7, ...callbacks });
    assert.equal(ui.nodes('TypedAnswerRow')[0].props.ready, false);
    for (let i = 0; i < 9; i++) action(ui, (node) => typeof node.props?.onPlace === 'function')?.props.onPlace('bar');
    const row = ui.nodes('TypedAnswerRow')[0];
    assert.equal(row.props.ready, true, 'The bar stops at the whole'); row.props.onSubmit(6); row.props.onSubmit(7);
    assert.deepEqual([m.correct, m.wrong], [1, ['6']]); checks += 2;
  }
}
// Level 1 counting card: there is no Skip (it used to finish the question as right); the count is typed,
// a wrong count is marked with what was typed, and only the true count completes it.
{
  let completed = 0;
  const wrong = [];
  const ui = activityHarness('components/CountObjects.tsx', { config: { min: 5, max: 15 }, onComplete: () => completed++, onWrong: (answer) => wrong.push(answer) });
  const labels = () => ui.nodes('button').map((node) => ui.text(node).trim());
  assert(!labels().some((label) => /skip|new counters/i.test(label)), `No Skip or New counters: ${labels()}`);
  const count = ui.nodes('TouchCountToken').length;
  const row = ui.nodes('TypedAnswerRow')[0];
  row.props.onSubmit(count + 1); ui.flushTimers();
  assert.equal(completed, 0, 'A wrong count does not complete the card');
  assert.deepEqual(wrong, [String(count + 1)], 'A wrong count is marked with what was typed');
  row.props.onSubmit(count); ui.flushTimers();
  assert.equal(completed, 1, 'The true count completes the card');
  checks += 4;
}
// Level 1 sharing with leftovers: the card marks the whole number in each group, and the answer shown agrees.
{
  const level1Answer = (task) => activityHarness('lib/level1-answer.ts', task, 'level1Answer').render();
  for (const [kind, total, groups, each, label] of [
    ['groupBoxesInput', 9, 4, 2, '2 in each group with 1 left over'],
    ['groupBoxesTap', 14, 3, 4, '4 in each group with 2 left over'],
    ['groupBoxesInput', 12, 3, 4, '4 in each group'],
  ]) {
    assert.equal(level1Answer({ kind, total, groups }), label, `${kind} ${total} into ${groups}`);
    const m = { correct: 0, wrong: [] };
    const ui = activityHarness('components/level1/hands-on/ShareCards.tsx', { prompt: '', total, groups, typed: true, onCorrect: () => m.correct++, onWrong: (answer) => m.wrong.push(answer) }, 'ShareGroupsCard');
    const row = ui.nodes('TypedAnswerRow')[0];
    row.props.onSubmit(each + 1); row.props.onSubmit(each);
    assert.deepEqual([m.correct, m.wrong], [1, [String(each + 1)]], `${total} into ${groups} marks ${each}`);
    checks += 2;
  }
}
{
  // Level 2 Number hands-on cards: the board wakes the task's own answer, and the task's own answer marks it.
  const marks = () => { const m = { correct: 0, wrong: [] }; return [m, { onCorrect: () => m.correct++, onWrong: (answer) => m.wrong.push(answer) }]; };
  const card = (plan, question, callbacks) => activityHarness('components/level2/hands-on/Level2HandsOnTask.tsx', { plan, question, ...callbacks });
  const wake = (ui) => ui.nodes('default').find((node) => typeof node.props?.onReady === 'function').props.onReady(true);
  {
    // Count the money, then choose: $17 is right, $18 is recorded as "18" (as the old choice card did).
    const [m, callbacks] = marks();
    const question = { kind: 'mixed_word_problem', prompt: 'How much money is shown?', answer: 17, options: [17, 18, 13, 23], optionPrefix: '$', mode: 'choose_operation', operationLabel: '', helper: '', visual: { type: 'australian_money', title: 'Money', hideTotal: true, pieces: [{ label: '$10', kind: 'note', value: 10 }, { label: '$5', kind: 'note', value: 5 }, { label: '$2', kind: 'coin', value: 2 }] } };
    const ui = card({ kind: 'money', values: [10, 5, 2] }, question, callbacks);
    assert.equal(ui.nodes('ChoiceRow')[0].props.ready, false, 'Money choices sleep until every piece is counted');
    wake(ui);
    const row = ui.nodes('ChoiceRow')[0];
    assert.equal(row.props.ready, true); assert.deepEqual(row.props.options, ['$17', '$18', '$13', '$23']);
    row.props.onChoose('$18'); row.props.onChoose('$17');
    assert.deepEqual([m.correct, m.wrong], [1, ['18']]); checks += 3;
  }
  {
    // Jumps: the sum is typed once the jumps are on the line.
    const [m, callbacks] = marks();
    const ui = card({ kind: 'jumps', start: 62, tens: 1, ones: 7, direction: 1 }, { kind: 'multiple_choice', prompt: 'Solve 62 + 17.', options: ['79', '69', '89', '78'], answer: '79' }, callbacks);
    assert.equal(ui.nodes('TypedAnswerRow')[0].props.ready, false);
    wake(ui);
    const row = ui.nodes('TypedAnswerRow')[0]; row.props.onSubmit(78); row.props.onSubmit(79);
    assert.deepEqual([m.correct, m.wrong], [1, ['78']]); checks += 2;
  }
  {
    // Odd or even, typed: any case is accepted, the other word is wrong.
    const [m, callbacks] = marks();
    const ui = card({ kind: 'pairs', value: 13 }, { kind: 'typed_response', prompt: 'Type "odd" or "even" for 13.', answer: 'odd', placeholder: 'odd or even' }, callbacks);
    wake(ui);
    const row = ui.nodes('WordAnswerRow')[0]; row.props.onSubmit('even'); row.props.onSubmit('Odd');
    assert.deepEqual([m.correct, m.wrong], [1, ['even']]); checks += 1;
  }
  {
    // Fact family frames mark like the typed boxes: each sentence once, every sentence used.
    const [m, callbacks] = marks();
    const question = { kind: 'fact_family', prompt: 'Write 4 number sentences for this fact family.', family: [16, 12, 28], options: [], answers: ['16 + 12 = 28', '12 + 16 = 28', '28 - 16 = 12', '28 - 12 = 16'], mode: 'write_sentences', familyType: 'add_sub' };
    const ui = card({ kind: 'factFamily', family: [16, 12, 28], frames: ['+', '+', '-', '-'] }, question, callbacks);
    const onCheck = ui.nodes('default').find((node) => typeof node.props?.onCheck === 'function').props.onCheck;
    onCheck(['16 + 12 = 28', '16 + 12 = 28', '28 - 16 = 12', '28 - 12 = 16']);
    onCheck(['12 + 16 = 28', '16 + 12 = 28', '28 - 12 = 16', '28 - 16 = 12']);
    assert.deepEqual([m.correct, m.wrong], [1, ['16 + 12 = 28; 16 + 12 = 28; 28 - 16 = 12; 28 - 12 = 16']]); checks += 2;
  }
  {
    // Podium order marks the built order and records it the way each task always did.
    const [m, callbacks] = marks();
    const ui = card({ kind: 'order', numbers: [546, 434, 247], descending: true, record: 'arrows' }, { kind: 'number_order', prompt: 'Order the numbers from largest to smallest.', numbers: [546, 434, 247], ascending: false }, callbacks);
    const onCheck = ui.nodes('default').find((node) => typeof node.props?.onCheck === 'function').props.onCheck;
    onCheck([434, 546, 247]); onCheck([546, 434, 247]);
    assert.deepEqual([m.correct, m.wrong], [1, ['434 → 546 → 247']]); checks += 1;
  }
  {
    // Skip-count jump: where Numbot lands is the answer.
    const [m, callbacks] = marks();
    const ui = card({ kind: 'skipJump', lo: 32, hi: 44, tick: 1, start: 40, step: 2, labels: [34, 36, 38, 40] }, { kind: 'skip_count', prompt: 'Keep skip counting by 2.', sequence: [34, 36, 38, 40], answer: 42, options: [48, 42, 39, 40], step: 2, mode: 'forward' }, callbacks);
    ui.nodes('default').find((node) => typeof node.props?.onLand === 'function').props.onLand(41);
    assert.deepEqual([m.correct, m.wrong], [0, ['41']]); checks += 1;
  }
  {
    // Pattern tiles: the terms built, in order.
    const [m, callbacks] = marks();
    const ui = card({ kind: 'patternTiles', start: 30, slots: 3, tiles: [24, 15, 20, 35, 25, 10], expected: [25, 20, 15], representation: 'numbers' }, { kind: 'skip_count', prompt: 'Create the pattern.', sequence: [30], answer: 15, options: [24, 15, 20, 35, 25, 10], step: 5, mode: 'create', expectedSequence: [25, 20, 15], representation: 'numbers' }, callbacks);
    const onCheck = ui.nodes('default').find((node) => typeof node.props?.onCheck === 'function').props.onCheck;
    onCheck([25, 15, 20]); onCheck([25, 20, 15]);
    assert.deepEqual([m.correct, m.wrong], [1, ['25, 15, 20']]); checks += 1;
  }
}
// Level 2 Measurelands dial: the hand is turned to the finish shown (or once round the parts), then the
// word choices wake and the chosen word is marked; a wrong word records the word.
{
  const dial = (task) => {
    const m = { correct: 0, wrong: [] };
    const ui = activityHarness('components/measurelands/MeasurelandsFractionTurnCard.tsx', { task, onCorrect: () => m.correct++, onWrong: (answer) => m.wrong.push(answer) }, 'FractionDialScene');
    const turn = (...keys) => keys.forEach((key) => ui.nodes('button').find((node) => node.props.role === 'slider').props.onKeyDown({ key, preventDefault() {} }));
    const wake = () => { ui.mount(); ui.render(); ui.mount(); };
    return { m, ui, turn, wake };
  };
  const turnTask = (turnFraction, clockwise) => ({ kind: 'fractionTurn', scene: 'turn', turnFraction, clockwise, startDirection: 'up', prompt: 'How much turn is shown?', options: ['quarter turn', 'half turn', 'three-quarter turn', 'full turn'], correctOption: `${turnFraction} turn`, feedback: { correct: '', wrong: '' } });
  const partsTask = (parts, correctOption) => ({ kind: 'fractionTurn', scene: 'fraction', parts, shadedParts: 1, prompt: 'What fraction is shaded?', options: ['one half', 'one quarter', 'one eighth', 'not equal parts'], correctOption, feedback: { correct: '', wrong: '' } });
  for (const [task, keys, pick, correct, wrong] of [
    [turnTask('quarter', true), ['ArrowRight'], 'quarter turn', 1, []],
    [turnTask('quarter', true), ['ArrowRight'], 'half turn', 0, ['half turn']],
    [turnTask('three-quarter', false), ['ArrowLeft', 'ArrowLeft', 'ArrowLeft'], 'three-quarter turn', 1, []],
    [partsTask(4, 'one quarter'), ['ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowRight'], 'one quarter', 1, []],
    [partsTask(4, 'one quarter'), ['ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowRight'], 'one half', 0, ['one half']],
  ]) {
    const { m, ui, turn, wake } = dial(task);
    ui.click(pick); // the choices sleep until the hand has made the turn shown
    assert.deepEqual([m.correct, m.wrong], [0, []], `${task.correctOption}: a choice works before the dial is done`);
    turn(...keys.slice(0, -1)); wake(); ui.click(pick);
    assert.deepEqual([m.correct, m.wrong], [0, []], `${task.correctOption}: a choice works one step short`);
    turn(keys[keys.length - 1]); wake();
    // A finished dial asks for the choice; it never names the turn or fraction first.
    const status = ui.nodes('span').find((node) => 'data-turn-status' in node.props)?.props.children;
    assert.equal(status, `Now choose the ${task.scene === 'turn' ? 'turn' : 'fraction'}.`, `${task.correctOption}: the finished dial says "${status}"`);
    ui.click(pick);
    assert.deepEqual([m.correct, m.wrong], [correct, wrong], `${task.correctOption}: picking ${pick}`);
    checks += 4;
  }
}

// Pouring cups: past ten cups a "10 cups" piece pours ten at once while ten or more are still needed;
// single cups finish the count, and the counted number is marked as before.
{
  const m = { correct: 0, wrong: [] };
  const ui = activityHarness('components/measurelands/MeasurelandsMeasureStage.tsx', { kind: 'cup', target: 32, objectLabel: 'Fish Tank', unitName: 'cup', unitArt: null, bulk: 10, renderScene: () => null, options: [32, 33, 28], correctAnswer: 32, onCorrect: () => m.correct++, onWrong: (answer) => m.wrong.push(answer) }, 'AddUnitsStage');
  const piece = (label) => ui.nodes('default').find((node) => node.props.label === label);
  const count = () => ui.render().props['data-add-units-count'];
  for (let pour = 0; pour < 3; pour++) piece('Drag 10 cups').props.onPlace(null);
  assert.equal(count(), 30, 'three pours of ten');
  assert.equal(piece('Drag 10 cups'), undefined, 'no ten-cup piece once fewer than ten are needed');
  piece('Drag a cup').props.onPlace('add-unit'); piece('Drag a cup').props.onPlace(null);
  assert.equal(count(), 32, 'single cups finish the count');
  // On an iPad the last cup's tap lands on the number row that replaces the cup box: a press straight
  // after the last cup is not an answer (L1-ML-J01). Half a second later the row takes presses.
  ui.click('32');
  assert.deepEqual([m.correct, m.wrong], [0, []], 'a press straight after the last cup is ignored');
  ui.mount();
  // A lesson waits a moment after a right pick before moving on; run that wait straight away.
  const timers = []; globalThis.window = { setTimeout: (callback) => timers.push(callback) };
  ui.click('33'); ui.click('32');
  assert.deepEqual([m.correct, m.wrong], [0, ['33']]);
  timers.forEach((callback) => callback()); delete globalThis.window;
  assert.equal(m.correct, 1);
  checks += 4;
}

// Level 2 and 3 column graphs are built by dragging each bar; the marking is the same as the + and − buttons.
{
  const task = { kind: 'statisticaGraph', mode: 'build', display: 'columns', prompt: 'Build the column graph.', speakText: 'Build the column graph.',
    categories: [{ id: 'a', label: 'Apple', count: 4, color: '#e5484d' }, { id: 'b', label: 'Banana', count: 2, color: '#eab308' }, { id: 'c', label: 'Grapes', count: 6, color: '#a855f7' }] };
  // The lesson level comes from context; only LessonLevelContext defaults to null.
  const atLevel = (level) => (c) => (c.defaultValue === null ? level : c.defaultValue);
  const build = (level, values) => {
    const m = { correct: [], wrong: [] };
    const ui = activityHarness('components/statistica/StatisticaGraphCard.tsx', { task, onCorrect: (v) => m.correct.push(v), onWrong: (v) => m.wrong.push(v) }, 'default', { context: atLevel(level) });
    const plot = () => ui.nodes('default').find((node) => node.props.categories === task.categories);
    if (level === null) {
      // + and −: press + up to each value.
      values.forEach((value, i) => { for (let n = 0; n < value; n++) plot().props.footer(task.categories[i], i).props.children[1].props.children[1].props.onClick(); });
    } else {
      assert.ok(plot().props.dragBars, `Level ${level}: the bars are dragged`);
      values.forEach((value, i) => plot().props.dragBars.onChange(i, value));
    }
    ui.click('Check');
    return m;
  };
  for (const values of [[4, 2, 6], [4, 2, 5], [0, 0, 0], [6, 2, 4]]) {
    const buttons = build(null, values);
    for (const level of [2, 3]) assert.deepEqual(build(level, values), buttons, `Level ${level} drag marks ${values} like the + and − buttons`);
    // A mistake is recorded in words, as the review shows it: "Apple 4, Banana 2, Grapes 5".
    assert.deepEqual(buttons, values.join() === '4,2,6' ? { correct: ['[4,2,6]'], wrong: [] } : { correct: [], wrong: [task.categories.map((c, i) => `${c.label} ${values[i]}`).join(', ')] });
    checks += 3;
  }
  assert.equal(activityHarness('components/statistica/StatisticaGraphCard.tsx', { task, onCorrect() {}, onWrong() {} }, 'default', { context: atLevel(1) }).nodes('default').find((node) => node.props.categories === task.categories).props.dragBars, undefined, 'Level 1 keeps + and −');
  checks++;
}

// Levels 4-6 hands-on: each new interaction marks as the old choice did (scripts/test-support/level4-6-marking-cases.mjs).
checks += measurelandsCases();
checks += statisticaCases();
checks += numberCases();
checks += patternCases();
checks += chanceCases();
checks += starpathCases();
checks += measurelandsRound2Cases();
checks += statisticaRound2Cases();
checks += chanceRound2Cases();
// Level 6 Week 6 Lesson 1: "Rewrite both fractions" answers hold two fractions, so they get one typed field, not one fraction box.
{
  const both={kind:'typed_response',prompt:'Rewrite both fractions with denominator 36: 5/12 and 7/18.',answer:'15/36 and 14/36',inputType:'fraction',placeholder:'Type both fractions'};
  for(const [value,expected] of [['15/36 and 14/36',true],['15/36, 14/36',true],['15 / 36 and 14 / 36',true],['14/36 and 15/36',false],['5/12 and 7/18',false],['15/36',false]]) typed('TypedResponseActivity',both,value,expected);
}
// Fraction questions that ask for a form: an equal fraction in the wrong form is not yet right, and the child is told why.
function fractionForm(questionData, values, expected, feedback, renderMode) {
  let correct=0,wrong=0;
  const ui=activityHarness('components/activities/TypedResponseActivity.tsx',{questionData,renderMode,onCorrect:()=>correct++,onWrong:()=>wrong++});
  values.forEach((value,index)=>ui.input(index,value));ui.click('Check answer');
  assert.deepEqual([correct,wrong],expected?[1,0]:[0,1],`${JSON.stringify(values)} for ${questionData.prompt}`);
  const shown=ui.nodes('p').map(ui.text).find(line=>line.startsWith('That is equal'));
  assert.equal(shown,feedback,`feedback for ${JSON.stringify(values)}`);
  checks++;
}
const simplify={kind:'typed_response',prompt:'Simplify 8/12.',answer:'2/3',inputType:'fraction'};
const simplestFeedback='That is equal, but it is not in simplest form yet. Divide the top and bottom by a common factor again.';
fractionForm(simplify,['2','3'],true);
fractionForm(simplify,['4','6'],false,simplestFeedback);
fractionForm(simplify,['8','12'],false,simplestFeedback);
fractionForm(simplify,['3','4'],false);
fractionForm({...simplify,inputType:undefined},['4','6'],false,simplestFeedback);
const toTwenty={kind:'typed_response',prompt:'Write an equivalent fraction to 3/4 with denominator 20.',answer:'15/20',inputType:'fraction'};
fractionForm(toTwenty,['15','20'],true);
fractionForm(toTwenty,['3','4'],false,'That is equal, but the question asks for denominator 20. Multiply the top and bottom by the same number.');
fractionForm(toTwenty,['30','40'],false,'That is equal, but the question asks for denominator 20. Multiply the top and bottom by the same number.');
// A weekly quiz gives no help: the equal fraction in the wrong form is marked wrong with no coaching line.
fractionForm(simplify,['4','6'],false,undefined,'quiz');
fractionForm(simplify,['2','3'],true,undefined,'quiz');
fractionForm(toTwenty,['3','4'],false,undefined,'quiz');
// Questions that name no form still take any equal fraction.
fractionForm({kind:'typed_response',prompt:'Solve 11/10 - 3/5.',answer:'1/2',helper:'Simplify the result if you can.',inputType:'fraction'},['2','4'],true);
// Ground Number weekly quiz "Find the missing part": the picture shows the known part's counters only, with
// no frame. A ten-frame of the whole would leave the missing part as empty cells to count: help in a quiz.
for (const [whole, parts] of [[10, [6, null]], [8, [3, null]], [10, [7, null]], [6, [null, null]]]) {
  const ui = activityHarness('components/quiz/GroundNumberNexusQuizVisual.tsx', { visual: { type: 'ground_quiz_part_whole', whole, parts } });
  const cells = ui.nodes('span').filter((node) => node.props.className === 'grid h-12 w-12 place-items-center rounded bg-white');
  const known = parts.find((part) => part !== null) ?? 0;
  assert.equal(cells.length, 0, `part-whole ${whole} = ${parts}: draws a ten-frame whose empty cells count out the missing part`);
  // GroundObjectToken is another file's default export (a stub named "default" here).
  const counters = ui.nodes('default').filter((node) => 'objectType' in node.props).length;
  assert.equal(counters, known, `part-whole ${whole} = ${parts}: shows ${counters} counters, not the known part's ${known}`);
  checks++;
}
// Weekly-quiz number lines (NumberLineTap with quiz): a tap is only an answer. The marker shows no number and
// nothing says right or wrong, so a child cannot tap about until it says "Correct"; the lesson card still does.
{
  const tapAt = (quiz, clientX) => {
    const seen = { attempts: [], complete: 0, wrong: 0 };
    const ui = activityHarness('components/NumberLineTap.tsx', { min: 0, max: 100, target: 37, quiz, onAttempt: (v) => seen.attempts.push(v), onComplete: () => seen.complete++, onWrong: () => seen.wrong++ });
    const spansReading = (n) => ui.nodes('span').filter((node) => ui.text(node) === String(n)).length;
    const before = spansReading(clientX / 10);
    const line = ui.nodes('div').find((node) => node.props['data-drop-target'] === 'number-line');
    line.props.ref.current = { getBoundingClientRect: () => ({ left: 0, width: 1000 }) };
    line.props.onPointerDown({ clientX, pointerType: 'mouse' });
    ui.flushTimers();
    const words = ui.text(ui.render());
    return { ...seen, says: /Not quite|Correct/.test(words), numbered: spansReading(clientX / 10) > before };
  };
  assert.deepEqual(tapAt(true, 600), { attempts: [60], complete: 0, wrong: 0, says: false, numbered: false }, 'quiz: a wrong tap is recorded, unmarked and unnumbered');
  assert.deepEqual(tapAt(true, 370), { attempts: [37], complete: 0, wrong: 0, says: false, numbered: false }, 'quiz: a right tap says nothing either');
  assert.deepEqual(tapAt(false, 600), { attempts: [60], complete: 0, wrong: 1, says: true, numbered: true }, 'lesson: a wrong tap is marked at once');
  checks += 3;
}
checks += numberRound2Cases();
checks += patternRound2Cases();
checks += starpathRound2Cases();

console.log(`PASS: ${checks} production input/marking handler cases. Includes equivalent fractions, mixed numbers, ordering, zero, place value, partitions, arithmetic choices and ruler measurement. Shallow interaction tests do not certify browser lifecycle or layout.`);
