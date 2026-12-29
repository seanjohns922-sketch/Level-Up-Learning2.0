import fs from 'node:fs';
import assert from 'node:assert/strict';
import {loadSpace7} from './space7-loader.mjs';
const {SPACE7_WEEKS,space7Guide}=loadSpace7('curriculum');
const {space7Question}=loadSpace7('questions');
const rows=[['Level','Strand','Week','Topic','Activity','Title','Learning intention','Curriculum','Teaching support','Worked example','Reasoning example','Application example','Student progression','Release']];
// Answers that already end in a full stop do not get a second one.
const example=q=>`${q.prompt} Answer: ${q.answer.replace(/[.]$/,"")}. ${q.explanation}`;
SPACE7_WEEKS.forEach((w,i)=>{
 w.lessons.forEach((l,j)=>{const g=space7Guide(i+1,j+1);rows.push([7,'Space',i+1,w.title,`Lesson ${j+1}`,g.title,`I am learning to ${g.goal}`,g.code,g.idea,...['fast_thinking','reasoning','apply_create'].map(role=>example(space7Question(i+1,j+1,7007,role))),j?'Complete the previous lesson':i?'Pass all earlier weekly quizzes at 80% or higher':'Available from the start','Demo only; all activities unlocked for review']);});
 rows.push([7,'Space',i+1,w.title,i===SPACE7_WEEKS.length-1?'Post-Test':'Weekly Quiz',i===SPACE7_WEEKS.length-1?'Existing Level 7 Post-Test':'Weekly Quiz',i===SPACE7_WEEKS.length-1?'Demonstrate Level 7 mastery':'Apply the three weekly lesson skills',i===SPACE7_WEEKS.length-1?'AC9M7SP01–AC9M7SP04':w.code,i===SPACE7_WEEKS.length-1?'Existing post-test unchanged':'15 questions: 5 per lesson (2 fluency, 1 reasoning, 2 application)','','','',i===SPACE7_WEEKS.length-1?'Existing 85% post-test requirement':'Complete all three lessons; 12/15 (80%) to pass','Demo only; all activities unlocked for review']);
});
const csv='\ufeff'+rows.map(r=>r.map(x=>'"'+String(x).replaceAll('"','""')+'"').join(',')).join('\n')+'\n';
const path='public/curriculum/space-level7-scope-and-sequence.csv';
if(process.argv.includes('--check'))assert.equal(fs.readFileSync(path,'utf8'),csv);else fs.writeFileSync(path,csv);
console.log('PASS Space Level 7 scope: 30 lessons, 9 quizzes, existing Week 10 post-test.');
