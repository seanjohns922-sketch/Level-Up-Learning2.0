'use client';
import {useRef,useState,type ReactNode} from 'react';
import ReadAloudBtn from '@/components/ReadAloudBtn';
import Level7BuildInput from './Level7BuildInput';
import Level7PlaceInput from './Level7PlaceInput';
import Level7SorterInput from './Level7SorterInput';
import {getRealmTheme} from '@/lib/useRealmTheme';
import {markLevel7Answer,scalarAnswer,stripAnswerUnit,level7LooseNumber,level7SimplificationTip,type SimplificationTip,type Level7Answer} from '@/lib/level7-answer';
/** Keys shown under an expression answer, with the names read to screen-reader users. */
const MATH_KEYS:[string,string][]=[['×','times'],['÷','divided by'],['+','plus'],['−','minus'],['²','squared'],['³','cubed'],['√','square root'],['(','open bracket'],[')','close bracket']];
/**
 * Shows typed computer symbols as maths: 15^2 - 14*2 → 15² − 14×2, 48 / 6 → 48 ÷ 6. A slash between two digits is a
 * fraction and stays one (3/4 ÷ 5/6 is not shown back as 3÷4 ÷ 5÷6). Marking accepts every form.
 */
export const mathSymbols=(v:string)=>v.replace(/\^2/g,'²').replace(/\^3/g,'³').replace(/\*/g,'×').replace(/(?<!\d)\/|\/(?!\d)/g,'÷').replace(/-/g,'−');
// Building tasks use their own input; every other answer kind uses the typed boxes below.
export default function Level7AnswerInput(props:{spec:Level7Answer;onAnswer:(correct:boolean,response:string)=>void;realm?:string;disabled?:boolean;initialValue?:string;onEditing?:()=>void;/** A Level 7 weekly quiz note ('Answer recorded') shown beside Check answer, so it adds no height. */recorded?:ReactNode;/** Beside a quiz picture: tighter spacing, so a two-line question keeps Next on an iPad screen. */compact?:boolean}){return props.spec.kind==='build'?<Level7BuildInput {...props} realm={props.realm??'space'}/>:props.spec.kind==='place'?<Level7PlaceInput {...props} realm={props.realm??'space'}/>:props.spec.kind==='sorter'?<Level7SorterInput {...props} realm={props.realm??'space'}/>:<Level7TypedInput {...props}/>;}
function Level7TypedInput({spec,onAnswer,realm='number',disabled=false,initialValue='',onEditing,recorded,compact=false}:{spec:Level7Answer;onAnswer:(correct:boolean,response:string)=>void;realm?:string;disabled?:boolean;initialValue?:string;onEditing?:()=>void;recorded?:ReactNode;compact?:boolean}){
 const t=getRealmTheme(realm),[alternate,setAlternate]=useState(spec.kind==='fraction'&&!spec.format&&!!initialValue&&!initialValue.includes('/')),[error,setError]=useState('');
 const [tip,setTip]=useState<SimplificationTip|null>(null),[showHow,setShowHow]=useState(false);
 const separator=spec.kind==='ratio'?':':spec.kind==='fraction'?'/':',';
 const count=spec.kind==='ratio'?spec.labels?.length??2:spec.kind==='fraction'||spec.kind==='coordinates'?2:spec.kind==='list'||spec.kind==='points'?spec.labels!.length:1;
 const [values,setValues]=useState<string[]>(()=>{const parts=spec.kind==='set'?[initialValue]:initialValue.replace(/^-?\d+\s+(?=\d+\/\d+$)/,'').replace(/[()]/g,'').split(spec.kind==='points'?/[;,]/:separator);return Array.from({length:count},(_,i)=>parts[i]??'');});
 const numeric=!['text','expression','set'].includes(spec.kind);
 // Answers above 1 can be written as mixed numbers, so the fraction boxes get a whole-number box.
 const [whole,setWhole]=useState(()=>initialValue.match(/^(-?\d+)\s+\d+\/\d+$/)?.[1]??'');
 const mixedAllowed=spec.kind==='fraction'&&(()=>{const v=scalarAnswer(spec.expected);return v!==null&&Math.abs(v)>1&&!Number.isInteger(v);})();
 const showWhole=mixedAllowed&&!alternate;
 const fractionBoxes=spec.kind==='fraction'&&!alternate;
 const labels=fractionBoxes?['Numerator (top)','Denominator (bottom)']:spec.kind==='ratio'?spec.labels??['First amount','Second amount']:spec.labels??['Your answer'];
 const help=spec.kind==='fraction'&&!alternate?(mixedAllowed?'Enter a fraction, or a mixed number using the whole-number box.':'Enter the numerator above the line and the denominator below it.'):spec.kind==='set'?(/\bmodes?\b/i.test(spec.prompt)?'Type each mode, separated by commas.':'List the outcomes, separated by commas.'):spec.kind==='coordinates'||spec.kind==='points'?'Enter x first, then y for each point.':spec.kind==='ratio'?'Enter each part of the ratio.':spec.kind==='expression'?'Type your expression, or tap the maths keys.':spec.kind==='list'?(spec.rule?'Type one value in each box. Any values that fit are right.':'Enter the values in the requested order.'):'Type your answer.';
 function submit(e:React.FormEvent){e.preventDefault();const fields=alternate?[values[0]]:values;if(fields.some(v=>!v?.trim())){setError('Fill in each answer box.');return;}if(numeric&&fields.some(v=>scalarAnswer(count===1?stripAnswerUnit(spec,v):spec.lessonLevel===7&&(spec.kind==='list'||spec.kind==='coordinates')?level7LooseNumber(v,spec):v)===null)){setError('Enter a valid number in each box.');return;}if(spec.kind==='fraction'&&!alternate&&(!/^-?\d+$/.test(values[0].trim())||!/^\d+$/.test(values[1].trim())||Number(values[1])===0)){setError('Use a whole-number numerator and a positive, non-zero denominator.');return;}if(showWhole&&whole.trim()&&(!/^-?\d+$/.test(whole.trim())||values[0].trim().startsWith('-'))){setError('Use a whole number in the whole-number box and a positive numerator.');return;}const joined=fields.join(alternate?'':spec.kind==='ratio'?':':spec.kind==='fraction'?'/':', '),response=showWhole&&whole.trim()?`${whole.trim()} ${joined}`:joined;setError('');const advice=level7SimplificationTip(spec,response);setTip(advice);setShowHow(false);if(advice?.required)return;onAnswer(markLevel7Answer(spec,response),response);}
 // Expression answers: maths keys insert ×, ÷, powers, √ and brackets at the cursor, so nobody types * or ^.
 const firstBox=useRef<HTMLInputElement>(null);
 function insert(symbol:string){const box=firstBox.current,v=values[0]??'',at=box?.selectionStart??v.length,end=box?.selectionEnd??at,next=v.slice(0,at)+symbol+v.slice(end);setValues(xs=>xs.map((x,j)=>j===0?next:x));setError('');setTip(null);setShowHow(false);onEditing?.();requestAnimationFrame(()=>{box?.focus();box?.setSelectionRange(at+symbol.length,at+symbol.length);});}
 // Coordinates and point lists read as "A ( x , y )" rows rather than a tall stack of boxes.
 const pairs=(spec.kind==='points'||spec.kind==='coordinates')&&count%2===0;
 const field=(i:number,width:string,hint?:string)=><input aria-label={alternate?'Decimal answer':labels[i]??`Value ${i+1}`} placeholder={hint} type="text" inputMode={numeric?'text':undefined} autoComplete="off" disabled={disabled} value={values[i]??''} ref={i===0?firstBox:undefined} onChange={e=>{const v=spec.kind==='expression'?mathSymbols(e.target.value):e.target.value;setValues(xs=>xs.map((x,j)=>i===j?v:x));setError('');setTip(null);setShowHow(false);onEditing?.();}} className={`min-h-14 rounded-xl border-2 p-3 text-center text-2xl font-bold outline-offset-2 placeholder:text-slate-300 ${width}`} style={{borderColor:t.ctaFrom,outlineColor:t.ctaFrom}}/>;
 // An x, y, z answer (a 3D point or move) keeps its three boxes on one row, even in a narrow panel.
 const xyz=spec.kind==='list'&&labels.length===3&&labels.every((l,i)=>l.split(' ')[0]==='xyz'[i]);
 // A currency sign stays on the line of its box, even where a narrow panel wraps the row.
 const prefix=spec.unit?.startsWith('$')?'$':spec.unit==='¥'?'¥':null;
 // A unit after the box stays beside it too: in a narrow panel the box gives up a little width instead ("kg" never drops below it).
 const suffix=spec.unit&&spec.unit!=='$'&&spec.unit!=='¥'?(spec.unit.startsWith('$')?spec.unit.slice(1):spec.unit):null;
 // A unit of two or more words ("percentage points", Level 8 only) wraps onto two lines instead, so the box keeps a usable width.
 const longSuffix=!!suffix&&/\s/.test(suffix);
 const suffixUnit=suffix&&<span className={longSuffix?'min-w-0 max-w-[7.5rem] pb-2 text-lg font-bold leading-tight':'shrink-0 pb-3 text-xl font-bold'}>{suffix}</span>;
 const answerBoxes=<>{showWhole&&<label className="flex flex-col gap-1"><span className="text-sm">Whole number</span><input aria-label="Whole number" type="text" autoComplete="off" disabled={disabled} value={whole} onChange={e=>{setWhole(e.target.value);setError('');setTip(null);setShowHow(false);onEditing?.();}} className="min-h-14 w-24 rounded-xl border-2 p-3 text-center text-2xl font-bold outline-offset-2" style={{borderColor:t.ctaFrom,outlineColor:t.ctaFrom}}/></label>}
 {pairs?<div className="flex flex-col gap-3">{Array.from({length:count/2},(_,p)=><div key={p} className="flex items-center gap-2 text-2xl font-bold">{spec.kind==='points'&&<span className="w-8">{labels[2*p]?.split(':')[0]??String.fromCharCode(65+p)}</span>}<span>(</span>{field(2*p,'w-20','x')}<span>,</span>{field(2*p+1,'w-20','y')}<span>)</span></div>)}</div>
 :fractionBoxes?<div className="flex flex-col gap-2">
 {/* A fraction's boxes stack either side of the line with their names beside them, not above, so the Level 7 Week 8
     Number quiz keeps Next on an iPad screen. */}
 {[0,1].map(i=><label key={i} className="flex items-center gap-3"><span className={i===1?'border-t-2 border-slate-800 pt-2':''}>{field(i,'w-40')}</span><span className={`text-sm ${i===1?'pt-2':''}`}>{labels[i]}</span></label>)}
 </div>
 :<div className={xyz?'flex min-w-0 max-w-full items-center gap-2':'flex min-w-0 max-w-full flex-wrap items-center gap-3'}>
 {Array.from({length:alternate?1:count},(_,i)=><div key={i} className="flex min-w-0 max-w-full items-center gap-3">
 {i>0&&spec.kind==='ratio'&&<span className="text-3xl">:</span>}
 <label className={`flex ${longSuffix?'min-w-[6rem]':'min-w-0'} flex-col gap-1 ${spec.kind==='expression'||spec.kind==='set'||spec.kind==='text'?'w-72 max-w-full':''}`}><span className="text-sm">{alternate?'Decimal answer':labels[i]??`Value ${i+1}`}</span>{field(i,spec.kind==='expression'||spec.kind==='set'||spec.kind==='text'?'w-full':xyz?'w-20':spec.kind==='list'?'w-24':'w-40 max-w-full')}</label></div>)}
 </div>}</>;
 const rowGap=compact?'mt-3':'mt-5';
 return <form onSubmit={submit} className={`mt-6 max-w-2xl rounded-2xl border-2 bg-white text-slate-900 ${compact?'p-4':'p-5'}`} style={{borderColor:t.borderRing}}>
 <div className="flex items-center justify-between gap-3"><p className="font-semibold">{help}</p><ReadAloudBtn text={`${help} ${labels.join('. ')}.${spec.unit?` Unit: ${spec.unit}.`:''}`} label="Read answer instructions"/></div>
 <div className={`${rowGap} flex min-w-0 flex-wrap items-center gap-4`}>{prefix?<div className="flex min-w-0 max-w-full items-center gap-4"><span className="text-2xl font-bold">{prefix}</span>{answerBoxes}</div>:suffix?<div className="flex min-w-0 max-w-full items-end gap-4">{answerBoxes}{suffixUnit}</div>:answerBoxes}{prefix&&suffix&&suffixUnit}</div>
 {spec.kind==='expression'&&<div role="group" aria-label="Maths keys" className="mt-3 flex flex-wrap gap-2">{MATH_KEYS.map(([symbol,name])=><button key={symbol} type="button" disabled={disabled} aria-label={name} onClick={()=>insert(symbol)} className="min-h-11 min-w-12 rounded-xl border-2 bg-white px-3 text-xl font-bold disabled:opacity-50" style={{borderColor:t.borderRing}}>{symbol==='²'?<>x<sup>2</sup></>:symbol==='³'?<>x<sup>3</sup></>:symbol}</button>)}</div>}
 {tip&&<aside className="mt-4 rounded-xl border p-4" style={{borderColor:t.ctaFrom,background:t.surfaceTint}}>
 <div className="flex items-start justify-between gap-3"><p role="status" className="font-semibold">{tip.required?'You have the right value. Can you simplify your answer?':`Correct! ${tip.original} simplifies to ${tip.simplified}.`}</p><ReadAloudBtn text={tip.required?'You have the right value. Can you simplify your answer?':`Correct. ${tip.original} simplifies to ${tip.simplified}.`} label="Read simplification tip"/></div>
 <button type="button" aria-expanded={showHow} className="mt-2 rounded px-2 py-1 font-bold underline focus-visible:outline-2" style={{outlineColor:t.ctaFrom}} onClick={()=>setShowHow(v=>!v)}>{showHow?'Hide steps':'Show me how'}</button>
 {showHow&&<div className="mt-2 flex items-start justify-between gap-3"><p>{tip.instruction} {tip.required&&`Simplest form: ${tip.simplified}.`}</p><ReadAloudBtn text={`${tip.instruction} Simplest form: ${tip.simplified}.`} label="Read simplification steps"/></div>}
 </aside>}
 {/* "Use a decimal instead" and a "Fill in each answer box" note sit beside Check answer, not on lines of their own, so
     they add no height and Next stays on an iPad screen (Level 7 Week 8 Number quiz). */}
 <div className={`${rowGap} flex flex-wrap items-center gap-3`}><button type="submit" disabled={disabled} className="min-h-12 shrink-0 rounded-xl px-6 py-3 font-bold text-white disabled:opacity-50" style={{background:t.ctaFrom}}>Check answer</button>
 {error&&<p role="alert" className="min-w-0 font-semibold text-red-700">{error}</p>}
 {recorded}
 {spec.kind==='fraction'&&!spec.format&&<button type="button" disabled={disabled} className="min-h-11 px-1 underline" onClick={()=>{setAlternate(!alternate);setValues(Array(count).fill(''));setWhole('');setError('');setTip(null);setShowHow(false);onEditing?.();}}>{alternate?'Use fraction boxes':'Use a decimal instead'}</button>}</div>
 </form>;
}
