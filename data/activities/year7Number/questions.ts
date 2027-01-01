import { withArticle, withMinusSigns } from '@/lib/level7-text';
import { groupDigits, tidyDisplayText } from "@/lib/display-text";
import type { MultipleChoiceQuestion } from '@/data/activities/year2/lessonEngine';
import type { Lesson } from '@/data/programs/year1';
import type { LessonActivity } from '@/data/programs/types';
import { number7Guide, number7ContentKey, NUMBER7_READABILITY_REVISION } from './curriculum';
import { number7Challenge, type Number7Role } from './challenges';
import { pickLevel7LessonQuiz, distinctQuizPrompts, promptTemplate } from '@/lib/level7-quiz';
import { level7OptionShuffle, level7SeedInt } from '@/lib/level7-option-shuffle';
/** Three-part ratios already in simplest form (overall HCF 1). */
const THREE_PART_RATIOS=[[1,2,3],[1,3,4],[2,3,5],[1,2,5],[2,5,7],[3,4,6],[1,4,6],[2,3,4]];
export type Number7Question = MultipleChoiceQuestion & { skill:string; seed:number; lessonId:string; version:2; tier:Number7Role; diagramSpeech?:string; expectedValue?:number; answerUnit?:string };
export const gcd=(a:number,b:number):number=>b?gcd(b,a%b):Math.abs(a);
export const fraction=(n:number,d:number)=>{const f=gcd(n,d);return d/f===1?String(n/f):`${n/f}/${d/f}`;};
const value=(s:string)=>{const m=s.match(/^(-?)(\d+) (\d+)\/(\d+)$/);if(m)return (Number(m[2])+Number(m[3])/Number(m[4]))*(m[1]?-1:1);const f=s.match(/^(-?\d+)\/(\d+)$/);return f?Number(f[1])/Number(f[2]):Number(s);};
const decimal=(n:number)=>String(Math.round(n*1000000)/1000000);
// Mixed numeral for a positive or negative fraction, e.g. 15/4 → "3 3/4".
export const mixed=(n:number,d:number)=>{const f=gcd(n,d),N=n/f,D=d/f;if(D===1)return String(N);const w=Math.trunc(N/D),r=Math.abs(N%D);return w?`${w} ${r}/${D}`:`${N}/${D}`;};
const pow=(n:number,e:number)=>`${n}${String(e).split('').map(d=>'⁰¹²³⁴⁵⁶⁷⁸⁹'[Number(d)]).join('')}`;
export function number7Question(week:number,lesson:number,seed:number,role='fast_thinking'):Number7Question {
 const guide=number7Guide(week,lesson);if(!guide)throw new Error('Unknown Level 7 Number lesson');
 if(role==='reasoning'||role==='apply_create')return number7Challenge(week,lesson,seed,role);
 let state=(seed>>>0)||1;
 const rnd=(min:number,max:number)=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return min+state%(max-min+1);};
 const pick=<T,>(a:T[])=>a[rnd(0,a.length-1)];
 const n=rnd(3,20), a=rnd(2,8),b=rnd(2,7),c=rnd(2,6);
 const key=number7ContentKey(week,lesson);
 const ra=a/gcd(a,b),rb=ra===b/gcd(a,b)?ra+1:b/gcd(a,b);
 const coprime=(d:number)=>{let x=rnd(1,d-1);while(gcd(x,d)!==1)x=rnd(1,d-1);return x;};
 let prompt='',answer='',wrong:string[]=[],explanation='';
 // A money answer is in dollars; answerUnit names any other unit shown beside the answer box.
 let expectedValue:number|undefined,money=false,answerUnit:string|undefined;
 let paintContext:MultipleChoiceQuestion["paintContext"];
 let visual:MultipleChoiceQuestion["visual"],diagramSpeech:string|undefined;
 const line=(min:number,max:number,subdivisions:number,points:Array<[string,number]>,speech:string)=>{visual={type:"fraction_number_line",title:"Read the marked points",leftLabel:"",rightLabel:"",leftPosition:min,rightPosition:max,min,max,subdivisions,markers:points.map(([label,position])=>({label,position}))};diagramSpeech=`Number line from ${min} to ${max}. Each whole is divided into ${subdivisions} equal intervals. ${speech}`;};
 const num=(p:string,v:number,e:string,d:number[]=[] )=>{prompt=p;answer=decimal(v);expectedValue=v;explanation=e;wrong=d.map(decimal);};
 const choose=(p:string,v:string,d:string[],e:string)=>{prompt=p;answer=v;wrong=d;explanation=e;const x=value(v);if(Number.isFinite(x))expectedValue=x;};
 switch(key){
 case 1:if(role!=='apply_create'&&seed%2===1){const t=rnd(2,4)*10,o=rnd(1,9),x=t+o;num(`Use an area model to find ${pow(x,2)}. Split ${x} into ${t} + ${o}.`,x*x,`${pow(x,2)} = ${pow(t,2)} + 2 × ${t} × ${o} + ${pow(o,2)} = ${t*t} + ${2*t*o} + ${o*o} = ${x*x}.`,[t*t+o*o,x*2,t*t+t*o+o*o]);break;}num(role==='apply_create'?`A square crystal display has ${n} rows of ${n}. How many crystals?`:`What is ${pow(n,2)}?`,n*n,`${pow(n,2)} = ${n} × ${n} = ${n*n}.`,[n*2,n*n+n,n*n-n]);break;
 case 2:num(role==='apply_create'?`A square floor has area ${n*n} m². What is its side length in metres?`:`What is √${n*n}?`,n,`${n} × ${n} = ${n*n}, so √${n*n} = ${n}.`,[n*n/2,n+1,n-1]);break;
 case 3:if(role==='apply_create')num(`A square chamber has area ${n*n} m². Find its perimeter in metres.`,n*4,`Side = √${n*n} = ${n} m. Perimeter = 4 × ${n} = ${n*4} m.`,[n,n*n*4,n*2]);else {const x=n*n+rnd(1,2*n);num(`Which whole number is immediately below √${x}?`,n,`${n*n} < ${x} < ${(n+1)**2}, so ${n} < √${x} < ${n+1}.`,[n-1,n+1,n+2]);}break;
 case 4:{const bases=[2,3,5,7],one=pick(bases),other=pick(bases.filter(v=>v!==one)),first=Math.min(one,other),second=Math.max(one,other),p=rnd(1,3),q=rnd(1,2),v=first**p*second**q;const term=(x:number,e:number)=>e===1?String(x):pow(x,e);// Distractors: swapped exponents, a composite factor, and a wrong prime, so the answer is not simply the smallest exponents.
const pair=(x:number,e:number,y:number,f:number)=>x<y?`${term(x,e)} × ${term(y,f)}`:`${term(y,f)} × ${term(x,e)}`,[o1,o2]=bases.filter(x=>x!==first&&x!==second),composite=q===2?`${first**p*second} × ${second}`:p>=2?`${first*second} × ${term(first,p-1)}`:`${first} × ${second*second}`;
choose(`Which is the prime factorisation of ${v}?`,`${term(first,p)} × ${term(second,q)}`,[...(p!==q?[`${term(first,q)} × ${term(second,p)}`]:[]),composite,pair(first,p,o1,q),pair(o2,p,second,q)],`${v} = ${Array(p).fill(String(first)).concat(Array(q).fill(String(second))).join(' × ')}. Group identical prime factors into powers.`);break;}
 case 5:{const base=pick([2,3,5]),ex=rnd(2,5);num(`Evaluate ${pow(base,ex)}.`,base**ex,`${pow(base,ex)} means ${ex} factors of ${base}: ${Array(ex).fill(base).join(' × ')} = ${base**ex}.`,[base*ex,base**(ex-1),base**ex+base]);break;}
 // Neither number divides the other, so neither the HCF nor the LCM is printed in the prompt.
 case 6:{let cc=c;while(cc===b||cc%b===0||b%cc===0)cc++;const x=a*b,y=a*cc, h=gcd(x,y), l=x*y/h;const isLcm=seed%2===0;num(`Find the ${isLcm?'lowest common multiple':'highest common factor'} of ${x} and ${y}.`,isLcm?l:h,`${x} and ${y} have HCF ${h}; their LCM is ${x} × ${y} ÷ ${h} = ${l}.`,[isLcm?h:l,x+y,Math.max(x,y)+1]);break;}
 // A second fast-thinking form, so a quiz's two fast-thinking questions are not both "What is 10ⁿ?".
 case 7:{const e=rnd(2,7);if(role==='fast_thinking'&&seed%2===1){num(`How many zeros does ${pow(10,e)} have when it is written as an ordinary number?`,e,`${pow(10,e)} = ${decimal(10**e)}: 1 followed by ${e} zeros.`,[e+1,e-1,10*e]);break;}num(`What is ${pow(10,e)}?`,10**e,`${pow(10,e)} is 1 followed by ${e} zeros.`,[10*e,10**(e-1),10**(e+1)]);break;}
 case 8:{const v=a*10000+b*100+c;choose(`Which expanded form equals ${v}?`,`${a} × 10⁴ + ${b} × 10² + ${c}`,[`${a} × 10³ + ${b} × 10² + ${c}`,`${a} × 10⁴ + ${b} × 10³ + ${c}`,`${a} × 10⁴ + ${b} × 10² + ${c} × 10`],`The ${a} is in the ten-thousands place and ${b} is in the hundreds place. ${a*10000} + ${b*100} + ${c} = ${v}.`);break;}
 case 9:num(`Rebuild this number: ${a} × 10⁵ + ${b} × 10³ + ${c} × 10.`,a*100000+b*1000+c*10,`Evaluate the parts: ${a*100000} + ${b*1000} + ${c*10} = ${a*100000+b*1000+c*10}.`,[a*10000+b*100+c,a*100000+b*100+c*10,a*100000+b*1000+c]);break;
 case 10:{const d=pick([8,10,12,15,18,20]),u=rnd(1,d-1),k=rnd(2,6);choose(`Write ${u*k}/${d*k} in simplest form.`,fraction(u,d),[fraction(u+1,d),fraction(u,d+1),fraction(u+2,d)],`Divide numerator and denominator by their highest common factor, ${gcd(u*k,d*k)}. The simplest form is ${fraction(u,d)}.`);break;}
 case 11:{const d=pick([4,5,8,10,20,25]),u=rnd(1,d-1);num(`Write ${u}/${d} as a decimal.`,u/d,`${u} ÷ ${d} = ${decimal(u/d)}.`,[u/d*10,u/d/10,(u+1)/d]);break;}
 case 12:{const d=pick([4,5,8,10,20,25]),u=rnd(1,d-1);num(`What percentage is equivalent to ${u}/${d}?`,100*u/d,`${u}/${d} = ${decimal(u/d)}. Multiply by 100 to get ${decimal(100*u/d)}%.`,[u/d,u*10,100*(u+1)/d]);break;}
 // P is never on a whole number: "What decimal is at P?" asks for a decimal, and the line already prints its wholes.
 case 13:{const d=pick([2,4,5]),drawn=rnd(d+1,d*4-1),u=drawn%d===0?drawn+1:drawn;line(0,Math.ceil(u/d)+1,d,[['P',u/d]],`P is ${u} small intervals right of zero.`);num('What decimal is at P?',u/d,`${u} equal steps of 1/${d} give ${u}/${d} = ${decimal(u/d)}.`,[u*d,u/d+1,u/d-1]);break;}
 case 14:{const d=pick([2,4,5]),drawn=rnd(1,d*3),u=drawn%d===0?drawn-1:drawn;line(Math.floor(-u/d)-1,1,d,[['P',-u/d]],`P is ${u} small intervals left of zero.`);num('What decimal is at P?',-u/d,`Left of zero is negative. The point is −${u}/${d} = ${decimal(-u/d)}.`,[u/d,-u*d,-u/d-1]);break;}
 // Mixed forms (a negative fraction, a negative decimal, a positive fraction or decimal) in a shuffled
 // order, so ordering needs a common representation rather than reading points left to right.
 case 15:{const d=pick([4,5,8]),u=coprime(d),f=-u/d,near=Math.round((f+pick([-0.15,-0.1,0.1,0.15]))*100)/100,dec=near<0&&near!==f?near:Math.round((f-0.1)*100)/100,[pn,pd]=pick([[1,4],[1,2],[3,5],[2,5],[3,8],[3,4]]),posDecimal=rnd(0,1)===1;
  const items:Array<[string,number]>=[[`−${u}/${d}`,f],[withMinusSigns(decimal(dec)),dec],[posDecimal?decimal(pn/pd):`${pn}/${pd}`,pn/pd]],sorted=[...items].sort((x,y)=>x[1]-y[1]),shown=level7OptionShuffle(items,seed^0x1515),list=(order:number[])=>order.map(k=>sorted[k][0]).join(', ');
  choose(`Type these values in ascending order: ${shown.map(([t])=>t).join(', ')}.`,list([0,1,2]),[list([2,1,0]),list([1,0,2]),list([0,2,1])],`Write each as a decimal: ${items.map(([t,v])=>t===withMinusSigns(decimal(v))?t:`${t} = ${withMinusSigns(decimal(v))}`).join(', ')}. Ascending means smallest to largest: ${list([0,1,2])}.`);break;}
 case 16:if(seed%2===1){const place=pick([10,100]),drawn=rnd(1201,9989),amount=drawn%place?drawn:drawn+3,res=Math.round(amount/place)*place,down=Math.floor(amount/place)*place;num(`Round $${amount} to the nearest $${place}.`,res,`Look at the digit after the ${place===10?'tens':'hundreds'} place. $${amount} rounds to $${res}.`,[down===res?res+place:down,res+2*place,res-2*place]);money=true;break;}{const t=rnd(1201,9989),places=pick([1,2]),v=t/1000,unit=10**places,res=Math.floor((t+10**(3-places)/2)/10**(3-places))/unit;num(`Round ${v.toFixed(3)} to ${places} decimal ${places===1?'place':'places'}.`,res,`Look at the digit after the ${places===1?'tenths':'hundredths'} place. The rounded value is ${res.toFixed(places)}.`,[Math.floor(v*unit)/unit,res+1/unit,res-1/unit]);answer=res.toFixed(places);wrong=wrong.map(x=>Number(x).toFixed(places));}break;
 case 17:{const capacity=pick([1,2,5]),need=rnd(21,99)/10,ans=Math.ceil(need/capacity);paintContext={need,capacity};num(`How many whole tins are needed?`,ans,`${need} ÷ ${capacity} = ${decimal(need/capacity)}. Round up to ${ans} tins to have enough.`,[Math.floor(need/capacity),ans+1,ans+2]);answerUnit='tins';break;}
 case 18:{const x=rnd(2,8)*10-0.2,y=rnd(2,8)+0.1,X=Math.round(x/10)*10,Y=Math.round(y);num(`Round ${x} to the nearest ten and ${y} to the nearest whole number. Estimate their product.`,X*Y,`${x} rounds to ${X}; ${y} rounds to ${Y}. Estimated product = ${X} × ${Y} = ${X*Y}.`,[X*Y*10,X*Y/10,X+Y]);break;}
 case 19:if(seed%4===3){const d=pick([3,4,5]),e=d+1,w1=rnd(2,4),w2=rnd(1,w1-1),u=coprime(d),v=coprime(e),sub=seed%8===7,A=w1*d+u,B=w2*e+v,top=sub?A*e-B*d:A*e+B*d;choose(`Calculate ${w1} ${u}/${d} ${sub?'−':'+'} ${w2} ${v}/${e}.`,mixed(top,d*e),[mixed(top+d*e,d*e),`${sub?w1-w2:w1+w2} ${fraction((sub?Math.abs(u-v):u+v)||1,d+e)}`,mixed(top+1,d*e)],`Convert to improper fractions: ${A}/${d} and ${B}/${e}. Use common denominator ${d*e}: ${A*e}/${d*e} ${sub?'−':'+'} ${B*d}/${d*e} = ${top}/${d*e}${mixed(top,d*e)===`${top}/${d*e}`?'':` = ${mixed(top,d*e)}`}.`);break;}{const d=pick([3,4,5,6]),e=d+1,u=coprime(d),v=coprime(e),sub=seed%2===0;let numerator=sub?u*e-v*d:u*e+v*d;let first=`${u}/${d}`,second=`${v}/${e}`;if(sub&&numerator<0){[first,second]=[second,first];numerator=-numerator;}choose(`Calculate ${first} ${sub?'−':'+'} ${second}.`,fraction(numerator,d*e),[fraction(u+v,d+e),fraction(numerator+1,d*e),fraction(numerator+d,d*e)],`Use common denominator ${d*e}, then ${sub?'subtract':'add'} the numerators. Simplify to ${fraction(numerator,d*e)}.`);}break;
 case 20:if(seed%4===3){const d=pick([2,3,4]),u=coprime(d),w=rnd(1,3),e=b+1,A=w*d+u;choose(`Calculate ${w} ${u}/${d} × ${b}/${e}.`,mixed(A*b,d*e),[`${w} ${fraction(u*b,d*e)}`,mixed(A*e,d*b),mixed(w*b,e)],`Write ${w} ${u}/${d} as ${A}/${d}. Multiply: ${A}/${d} × ${b}/${e} = ${A*b}/${d*e} = ${mixed(A*b,d*e)}.`);break;}{const d=a+1,e=b+1;choose(`Calculate ${a}/${d} × ${b}/${e}.`,fraction(a*b,d*e),[fraction(a+b,d+e),fraction(a*b,d+e),fraction(a*e,d*b)],`Multiply numerators and denominators: ${a*b}/${d*e}.${fraction(a*b,d*e)===`${a*b}/${d*e}`?' This is already in simplest form.':` Simplify to ${fraction(a*b,d*e)}.`}`);}break;
 case 21:{const d=a+1,e=b+1;choose(`Calculate ${a}/${d} ÷ ${b}/${e}.`,fraction(a*e,d*b),[fraction(a*b,d*e),fraction(d*b,a*e),fraction(a+b,d+e)],`Multiply by the reciprocal: ${a}/${d} × ${e}/${b} = ${fraction(a*e,d*b)}.`);break;}
 case 22:{const x=rnd(210,950),y=rnd(11,199),sub=seed%2===0;num(`Calculate ${(x/100).toFixed(2)} ${sub?'−':'+'} ${(y/100).toFixed(2)}.`,(sub?x-y:x+y)/100,`Align decimal places. Work in hundredths: ${x} ${sub?'−':'+'} ${y} = ${sub?x-y:x+y} hundredths.`,[(sub?x-y:x+y)/10,(sub?x-y:x+y)/100+0.1,(sub?x-y:x+y)/100+1]);break;}
 case 23:if(seed%2===0)num(`Calculate ${decimal(a*b/10)} ÷ ${decimal(b/10)}.`,a,`Scale both numbers by 10: ${a*b} ÷ ${b} = ${a}.`,[a/10,a*10,a*b]);else num(`Calculate ${decimal(a/10)} × ${decimal(b/10)}.`,a*b/100,`${a} × ${b} = ${a*b}. Both factors were divided by 10, so divide the product by 100.`,[a*b/10,a*b,a*b/100+0.01]);break;
 case 24:if(seed%2===1){const percent=pick([15,35,45,55,65,85]),groups=rnd(2,9),total=(groups===5?6:groups)*20,part=total*percent/100,tens=Math.floor(percent/10),fives=percent%10===5;num(`${percent}% of the ${total} students in a year group attended. How many students attended?`,part,`10% of ${total} is ${total/10}${fives?` and 5% is ${total/20}`:''}. ${percent}% of ${total} = ${tens} × ${total/10}${fives?` + ${total/20}`:''} = ${part}.`,[total-part,percent,total*percent/10]);break;}{const [percent,den]=pick([[50,2],[25,4],[20,5],[12.5,8]]),total=den*n;num(`Find ${percent}% of ${total}.`,n,`${percent}% = 1/${den}. ${total} ÷ ${den} = ${n}.`,[n*10,total-n,total*percent]);}break;
 // Four different integers, listed in a mixed order so the first one listed is not usually the answer.
 case 25:{const vals=level7OptionShuffle([-n,-(a===n?n-1:a),0,b],seed^0x2525);choose(`Which integer is smallest: ${vals.join(', ')}?`,String(Math.min(...vals)),[String(Math.max(-n,-a)),String(b),'0'],`The smallest integer is furthest left on a number line: ${Math.min(...vals)}.`);break;}
 case 26:{const x=-n,y=a+b;num(role==='apply_create'?`The temperature is ${x}°C and rises ${y}°C. What is the new temperature in °C?`:`Calculate ${x} + ${y}.`,x+y,`Start at ${x} and move ${y} places right to ${x+y}.`,[x-y,-x+y,-x-y]);break;}
 case 27:{const x=seed%2===0?-n:n,y=-a;num(`Calculate ${x} − (${y}).`,x-y,`Subtracting ${y} means adding its opposite: ${x} + ${-y} = ${x-y}.`,[x+y,-x+y,-x-y]);break;}
 // Three-part ratios come from a table of simplest forms (consecutive LCG draws made every one 1:2:4).
 case 28:if(seed%2===1){const [x,y,z]=THREE_PART_RATIOS[level7SeedInt(seed,28,0,THREE_PART_RATIOS.length-1)],k=rnd(2,6);choose(`Simplify the ratio ${x*k} : ${y*k} : ${z*k}.`,`${x}:${y}:${z}`,[`${x}:${y}:${z+1}`,`${x+1}:${y}:${z}`,`${x}:${y+1}:${z}`],`Divide all three quantities by their HCF, ${k}. The ratio is ${x}:${y}:${z}.`);break;}{const h=gcd(a,b),k=c;choose(`Simplify the ratio ${a*k} : ${b*k}.`,`${a/h}:${b/h}`,[`${a/h+1}:${b/h}`,`${a/h}:${b/h+1}`,`${a/h+1}:${b/h+1}`],`Divide both quantities by their HCF, ${k*h}. The ratio is ${a/h}:${b/h}.`);}break;
 case 29:if(seed%2===1){const A=ra,B=rb,[first,second]=pick([['Boys','girls'],['Blue','gold'],['Cats','dogs']]),known=A*c;num(`${first}:${second} = ${A}:${B}. There are ${known} ${first.toLowerCase()}. How many ${second} are there?`,B*c,`One part is ${known} ÷ ${A} = ${c}. ${second[0].toUpperCase()+second.slice(1)} have ${B} part${B===1?'':'s'}: ${B} × ${c} = ${B*c}.`,[known+B,known*B,(A+B)*c]);break;}{const total=(ra+rb)*c;num(`Share $${total} in the ratio ${ra}:${rb}. How many dollars are in the first share?`,ra*c,`There are ${ra+rb} parts. Each is $${c}. The first share is ${ra} × $${c} = $${ra*c}.`,[rb*c,total/ra,total-rb]);money=true;}break;
 case 30:{const total=(ra+rb)*50;num(`Concentrate:water = ${ra}:${rb}. A mixture totals ${total} mL. How many mL are concentrate?`,ra*50,`There are ${ra+rb} parts. Each is ${total} ÷ ${ra+rb} = 50 mL. Concentrate is ${ra} × 50 = ${ra*50} mL.`,[rb*50,total/ra,total-rb]);answerUnit='mL';break;}
 case 31:{const price=n*20,percent=pick([10,20,25,30]),delivery=c;num(`${withArticle(`$${price}`, true)} bag is ${percent}% off. Delivery adds $${delivery}. What is the final cost in dollars?`,price*(1-percent/100)+delivery,`Discount = $${price*percent/100}. Subtract it from $${price}, then add $${delivery} delivery.`,[price*percent/100+delivery,(price+delivery)*(1-percent/100),price+delivery]);money=true;break;}
 case 32:{const cost=n*10,rate=pick([10,20,30,40]),loss=seed%2===0,revenue=cost*(1+(loss?-rate:rate)/100);num(`An event costs $${cost} and earns $${decimal(revenue)}. What is the percentage ${loss?'loss':'profit'}?`,rate,`${loss?'Loss':'Profit'} = $${decimal(Math.abs(revenue-cost))}. Divide by cost $${cost}, then multiply by 100: ${rate}%.`,[100-rate,rate/10,rate+10]);break;}
 case 33:{const size=a,price=a*(b+0.5);num(`A pack of ${size} notebooks costs $${price.toFixed(2)}. What is the cost per notebook in dollars?`,b+0.5,`Unit price = $${price.toFixed(2)} ÷ ${size} = $${(b+0.5).toFixed(2)} each.`,[price*size,price-size,b+0.05]);money=true;break;}
 case 34:{const price=a+0.5,delivery=c,budget=b*price+delivery+n;num(`Buy ${b} supplies at $${price.toFixed(2)} each, plus $${delivery} delivery. How much remains from $${budget.toFixed(2)}?`,n,`Total cost = ${b} × $${price.toFixed(2)} + $${delivery} = $${(b*price+delivery).toFixed(2)}. Subtract this from the budget to leave $${n}.`,[n+delivery,n-delivery,budget-price-delivery]);money=true;break;}
 case 35:num(`A lift starts at floor −${a}, rises ${n} floors, then descends ${b}. On which floor does it finish?`,-a+n-b,`Model: −${a} + ${n} − ${b} = ${-a+n-b}. This is the final floor, not the distance travelled.`,[a+n+b,-a-n-b,a+n-b]);break;
 case 36:{const price=n*10,rate=pick([10,20,25,50]),delivery=c,factor=1-rate/100;choose(`${withArticle(`$${price}`, true)} bag is ${rate}% off, then $${delivery} delivery is added. Which model gives the final cost?`,`${price} × ${factor} + ${delivery}`,[`(${price} − ${delivery}) × ${factor}`,`(${price} + ${delivery}) × ${factor}`,`${price} + ${price} × ${rate/100} + ${delivery}`],`Pay ${100-rate}% of the original price, then add delivery: ${price} × ${factor} + ${delivery} = $${decimal(price*factor+delivery)}.`);break;}
 }
 if(money&&[answer,...wrong].some(x=>!Number.isInteger(Number(x)))){answer=Number(answer).toFixed(2);wrong=wrong.map(x=>Number(x).toFixed(2));}
 // Reject equivalent numeric distractors (including fractions), not only duplicate text.
 const equivalent=(x:string,y:string)=>x===y||(Number.isFinite(value(x))&&Number.isFinite(value(y))&&Math.abs(value(x)-value(y))<1e-9);
 // A wrong choice is shown only if it is as tidy as the answer (at most two decimal places), so no option reads 25.66666667.
 const tidy=(x:string)=>!/\.\d{5,}/.test(x);
 const options=[answer];for(const w of wrong)if(!options.some(x=>equivalent(x,w))&&(tidy(w)||!tidy(answer)))options.push(w);
 let offset=1;while(options.length<4){const frac=answer.match(/^(\d+)\/(\d+)$/),candidate=frac?`${Number(frac[1])+offset}/${frac[2]}`:Number.isFinite(value(answer))?decimal(value(answer)+offset):`None of these ${offset===1?'':`(${offset})`}`;if(!options.some(x=>equivalent(x,candidate)))options.push(candidate);offset++;}
 // The order comes from its own mixed stream: this LCG's low bits would favour one slot.
 return {readabilityRevision:NUMBER7_READABILITY_REVISION,kind:'multiple_choice',prompt:withMinusSigns(tidyDisplayText(prompt)),answer:groupDigits(answer),options:level7OptionShuffle(options.slice(0,4),seed).map(groupDigits),explanation:withMinusSigns(tidyDisplayText(explanation)),helper:'Choose one answer. Use the skill guide if you need help.',skill:guide.code,seed,lessonId:`y7-w${week}-l${lesson}`,version:2,tier:'fast_thinking',visual,paintContext,diagramSpeech,expectedValue,answerUnit:money?'dollars':answerUnit};
}
export function generateNumber7Question(_level:unknown,lesson:Lesson,activity:LessonActivity):Number7Question {
 if(!/^y7-w(?:[1-9]|1[0-2])-l[1-3]$/.test(lesson.id))throw new Error('Unsupported Level 7 lesson');
 return number7Question(lesson.week,lesson.lesson,Math.floor(Math.random()*0x7fffffff),String(activity.config.rotationRole));
}
export function number7Quiz(week:number,attempt=0) {
 if(!Number.isInteger(week)||week<1||week>11)throw new Error('Unknown Level 7 quiz');
 const taken=new Set<string>();
 return distinctQuizPrompts([1,2,3].flatMap(lesson=>pickLevel7LessonQuiz((role,seed)=>number7Question(week,lesson,seed,role),700001+week*10007+lesson*101+attempt*1000003,q=>q.prompt+q.options.slice().sort().join('|'),`Number ${week}/${lesson}`,taken,sameFormAnyPower)
  .map((q,i)=>({...q,lessonTag:lesson as 1|2|3,id:`y7-w${week}-quiz-l${lesson}-${i+1}`}))).map(rewordRepeatedPoint()),()=>'example');
}
/** 10³ and 10⁴ are the same question form ("A warehouse holds 5 × 10⁴ items…"), so a quiz does not ask it twice. */
const sameFormAnyPower=(prompt:string)=>promptTemplate(prompt.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g,'ⁿ'));
/**
 * Week 6 asks "What decimal is at P?" four times and "Which fraction is at P?" twice, each on a new number line.
 * A number ("Number line 2:") counted repeats, not lines, so each repeat is asked in other words instead.
 */
const POINT_REWORDINGS:Record<string,string[]>={
 'What decimal is at P?':['What decimal does P show?','Write P as a decimal.','What is P as a decimal?'],
 'Which fraction is at P?':['What fraction does P show?','Write P as a fraction.'],
};
const rewordRepeatedPoint=()=>{
 const seen=new Map<string,number>();
 return <Q extends {prompt:string}>(q:Q):Q=>{
  const count=seen.get(q.prompt)??0;seen.set(q.prompt,count+1);
  const reworded=count?POINT_REWORDINGS[q.prompt]?.[count-1]:undefined;
  return reworded?{...q,prompt:reworded}:q;
 };
};
