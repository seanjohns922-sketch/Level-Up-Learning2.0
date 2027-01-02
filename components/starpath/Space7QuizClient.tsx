'use client';
import {useCallback} from 'react';
import Number7AccessGate from '@/components/lesson/Number7AccessGate';
import StarpathVoyageQuiz from './StarpathVoyageQuiz';
import {space7Quiz} from '@/data/activities/year7Space/questions';
import {withMinusSigns} from '@/lib/level7-text';
import {SPACE7_PROGRAM} from '@/data/activities/year7Space/curriculum';
import {cavernWeekHref} from '@/lib/world3d/shattered-realms';
import {usePathname} from 'next/navigation';
import {level7LiveHref} from '@/lib/level7-release';
import type {PracticeTask} from '@/data/activities/year1/practice-task';
export default function Space7QuizClient({week}:{week:number}){
 const buildTasks=useCallback((attempt:number):PracticeTask[]=>space7Quiz(week,attempt).map(q=>({kind:'space7Question',prompt:withMinusSigns(q.prompt),speakText:q.prompt,options:q.options,answer:q.answer,question:q,feedback:{correct:q.explanation?withMinusSigns(q.explanation):'Correct.',wrong:q.explanation?withMinusSigns(q.explanation):'Review this skill.'}})),[week]);
 // Live students return to their week page; demo review returns to the demo week page.
 const live=usePathname().startsWith('/level7/'),weekHome=(w:number)=>live?level7LiveHref('space',w,'week'):cavernWeekHref('space',w);
 const w=SPACE7_PROGRAM[week-1];
 return <Number7AccessGate realm="space" week={week} lesson="quiz"><StarpathVoyageQuiz key={`space-${week}`} realm="space" buildTasks={buildTasks} quiz={{level:'Year 7',levelLabel:'Level 7',week,title:w.topic,coverage:'Five from each lesson. Score at least 12/15 (80%) to continue.',lessonTitles:w.lessons.map(l=>l.title) as [string,string,string],lessonCurriculumCodes:w.lessons.map(l=>l.curriculum??[]) as [string[],string[],string[]],lessonSkillIds:w.lessons.map(l=>[l.id]) as [string[],string[],string[]],weekHref:weekHome(week),nextWeekHref:week<SPACE7_PROGRAM.length?weekHome(week+1):undefined}}/></Number7AccessGate>;
}
