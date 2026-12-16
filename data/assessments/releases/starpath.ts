import frozen from './starpath-v9.json' with {type:'json'};
import type {AssessmentQuestion} from '../api';
import type {GroundStarpathForm} from '../revisions/groundStarpathFiveForms';
import {expectedReleasedStarpath,type StarpathReleaseVisual} from '@/lib/starpath-release-response';
export const STARPATH_RELEASE_VERSION=1;

type ShapeOption={id:string;shape?:{colour?:string}};
/** When every wrong option in a shape question shares one colour and some right option does not, a child can
 *  pick the odd-coloured shapes without reading them, so every option is drawn in that colour.
 *  Only the picture changes: ids, answers and scoring stay frozen. */
export function withoutColourGiveaway<T>(item:T):T{
 const task=(item as {task?:{options?:unknown;correctIds?:unknown}}).task;
 const options=task?.options as ShapeOption[]|undefined;
 const correctIds=task?.correctIds;
 if(!task||!Array.isArray(options)||!Array.isArray(correctIds)||!correctIds.length||!options.every((o)=>typeof o?.shape?.colour==='string'))return item;
 const right=new Set(correctIds);
 const wrongColours=new Set(options.filter((o)=>!right.has(o.id)).map((o)=>o.shape!.colour!));
 const rightColours=new Set(options.filter((o)=>right.has(o.id)).map((o)=>o.shape!.colour!));
 const [colour]=[...wrongColours];
 if(wrongColours.size!==1||options.length-right.size<2||[...rightColours].every((c)=>c===colour))return item;
 return {...item,task:{...task,options:options.map((o)=>({...o,shape:{...o.shape,colour}}))}};
}
/** Wording slips in the frozen text ("1 cubes high") read correctly; only the words a child sees or hears change. */
export function withFixedWording<T>(item:T):T{
 const fixed=item as {readAloudText?:string;task?:{instruction?:string}};
 const slip=/\b1 cubes\b/g;
 if(!fixed.task?.instruction?.match(slip))return item;
 return {...item,readAloudText:fixed.readAloudText?.replace(slip,'1 cube'),task:{...fixed.task,instruction:fixed.task.instruction.replace(slip,'1 cube')}};
}
export function releasedStarpathQuestions(year:string,form:GroundStarpathForm):AssessmentQuestion[]{
 const level=['Prep','Foundation','Year 0','Ground'].includes(year)?0:Number(year.replace('Year ',''));
 if(!Number.isInteger(level)||level<0||level>8)return [];
 const bank=frozen[level][form];
 return bank.map((frozenItem,index)=>{
  const item=withFixedWording(withoutColourGiveaway(frozenItem));
  const visual={type:'starpath_released',level,item} as StarpathReleaseVisual;
  return {id:`y${level}-starpath-${form}-${String(index+1).padStart(2,'0')}-v9`,version:'9.0.0',type:'starpathTask',prompt:item.prompt,visual,correctAnswer:expectedReleasedStarpath(visual),skillId:item.primaryDescriptorCode,skillLabel:item.skillLabel,strand:'space',curriculumCodes:[item.primaryDescriptorCode],linkedWeeks:'linkedWeeks' in item?item.linkedWeeks:[],linkedLessons:[],difficultyBand:item.difficulty};
 }) as unknown as AssessmentQuestion[];
}
