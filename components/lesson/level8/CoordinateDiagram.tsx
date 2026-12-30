import ReadAloudBtn from '@/components/ReadAloudBtn';
import {coordinateLayout,COORDINATE_VIEW as VIEW,type CoordinateScene as Scene} from '@/lib/level8-coordinate-layout';
type Box={x:number;y:number;w:number;h:number};
const overlap=(a:Box,b:Box)=>Math.max(0,Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x))*Math.max(0,Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y));
/** Width of a label chip for the given text. */
const chipWidth=(t:string)=>t.length*11+16;
/**
 * Picks a place for each point's label chip: beside the point, on whichever side covers the least of the
 * tick numbers, axis letters, other points and labels already placed, and stays inside the picture.
 */
function placeChips(points:{x:number;y:number;label:string}[],obstacles:Box[]){
  const placed:Box[]=[];
  return points.map(p=>{
    const w=chipWidth(p.label),h=30,side=w/2+14;
    // The near ring first; a crowded point (3D numbers all round it) tries a wider ring before covering anything.
    const near=[[side,-22],[-side,-22],[side,22],[-side,22],[0,-36],[0,36],[side+18,0],[-side-18,0]],offsets=[...near,...near.map(([dx,dy])=>[dx*1.6,dy*1.6])];
    let best={x:p.x+offsets[0][0],y:p.y+offsets[0][1]},bestCost=Infinity;
    for(const [dx,dy] of offsets){
      const c={x:p.x+dx,y:p.y+dy},box={x:c.x-w/2,y:c.y-h/2,w,h};
      const outside=box.x<4||box.y<4||box.x+w>VIEW.w-4||box.y+h>VIEW.h-4?1e6:0;
      const cost=outside+[...obstacles,...placed].reduce((sum,o)=>sum+overlap(box,o),0);
      if(cost<bestCost){bestCost=cost;best=c;}
      if(cost===0)break;
    }
    placed.push({x:best.x-w/2,y:best.y-h/2,w,h});
    return best;
  });
}
export default function CoordinateDiagram({scene}:{scene:Scene}) {
  const {dims,min,max,step,ticks,pos,axisPoint,floorPoints,marks,axisNames,tickLabels}=coordinateLayout(scene);
  const line=(a:number[],b:number[],colour='#ddd0f6',dash?:string)=>{const p=pos(a),q=pos(b);return <line x1={p.x} y1={p.y} x2={q.x} y2={q.y} stroke={colour} strokeDasharray={dash}/>;};
  const speech=scene.caption+` Axes ${dims===2?'x and y':'x, y and z'} run from ${min} to ${max} in steps of ${step}. `+scene.points.map(p=>scene.showCoordinates===false?`Marker ${p.label}.`:p.label+': ('+p.values.join(', ')+').').join(' ');
  const ink='#3c2a63';
  const obstacles:Box[]=[
    ...tickLabels.map(l=>{const w=String(l.t).length*11+4;return {x:l.x-w/2,y:l.y-16,w,h:20};}),
    ...axisNames.map(a=>({x:a.x-2,y:a.y-20,w:18,h:24})),
    ...marks.map(m=>({x:m.x-10,y:m.y-10,w:20,h:20})),
    ...floorPoints.flatMap(({x,y})=>[[x,0],[0,y]].flatMap(([ax,ay])=>[0,.25,.5,.75,1].map(t=>{const q=pos([x+(ax-x)*t,y+(ay-y)*t,0]);return {x:q.x-8,y:q.y-8,w:16,h:16};}))),
  ];
  const chips=placeChips(marks,obstacles);
  const chip=(x:number,y:number,t:string)=>{const w=chipWidth(t);return <g><rect x={x-w/2} y={y-15} width={w} height={30} rx="7" fill="#fff"/><text x={x} y={y+7} textAnchor="middle" fontSize="20" fontWeight="700" fill={ink}>{t}</text></g>;};
  return <div className="text-slate-900"><svg viewBox={`0 0 ${VIEW.w} ${VIEW.h}`} role="img" aria-label={speech} className="mx-auto w-full max-w-xl">
    {dims===3&&<polygon points={[[min,min,0],[max,min,0],[max,max,0],[min,max,0]].map(c=>{const q=pos(c);return `${q.x},${q.y}`;}).join(' ')} fill="#e7e0f5"/>}
    {ticks.map(t=><g key={t}>{line([min,t,0],[max,t,0],'#cdbff0')}{line([t,min,0],[t,max,0],'#cdbff0')}</g>)}
    {Array.from({length:dims},(_,axis)=><g key={axis}>{line(axisPoint(axis,min),axisPoint(axis,max),ink)}</g>)}
    {dims===2&&tickLabels.map(l=><circle key={`${l.axis}-${l.t}`} cx={l.p.x} cy={l.p.y} r="3" fill={ink}/>)}
    {axisNames.map(a=><text key={a.axis} x={a.x} y={a.y} fontSize="22" fill="#6d3bd1" fontWeight="800">{'xyz'[a.axis]}</text>)}
    {scene.edges?.map(([a,b],i)=><g key={`edge-${i}`}>{line(scene.points[a].values,scene.points[b].values,'#6d3bd1')}</g>)}
    {dims===3&&scene.points.map((p,i)=><g key={i}>{line(p.values,[p.values[0],p.values[1],0],'#c76f00','6 5')}</g>)}
    {/* In this view a floor point can sit straight below a tick of the other axis, so guides show which x and y it has. */}
    {floorPoints.map(({x,y},i)=><g key={i}>{line([x,y,0],[x,0,0],'#c76f00','6 5')}{line([x,y,0],[0,y,0],'#c76f00','6 5')}<circle cx={pos([x,y,0]).x} cy={pos([x,y,0]).y} r="6" fill="#fff" stroke="#c76f00" strokeWidth="3"/></g>)}
    {/* In 3D a drop line can pass a tick of another axis; the tick dot sits on top with a white ring, so the line reads as passing behind it. */}
    {dims===3&&tickLabels.map(l=><circle key={`${l.axis}-${l.t}`} cx={l.p.x} cy={l.p.y} r="3" fill={ink} stroke="#fff" strokeWidth="2"/>)}
    {marks.map((m,i)=><circle key={i} cx={m.x} cy={m.y} r="8" fill="#6d3bd1" stroke="#fff" strokeWidth="2.5"/>)}
    {/* Tick numbers sit above the points and dashed lines, with a white halo, so neither can hide them. */}
    <g stroke="#fff" strokeWidth="4" paintOrder="stroke" strokeLinejoin="round">{tickLabels.map(l=><text key={`${l.axis}-${l.t}`} x={l.x} y={l.y} textAnchor="middle" fontSize="18" fontWeight="600" fill={ink}>{l.t}</text>)}</g>
    {marks.map((m,i)=><g key={i}>{chip(chips[i].x,chips[i].y,m.label)}</g>)}
  </svg><p className="mt-1 text-center text-sm font-semibold" style={{color:ink}}>{scene.caption}</p>{scene.showCoordinates!==false&&<div className="mt-2 flex flex-wrap justify-center gap-2">{scene.points.map((p,i)=><span key={i} className="rounded-lg px-3 py-1 text-base font-bold" style={{background:'#e7e0f5',color:ink}}>{p.label}: ({p.values.join(', ')})</span>)}</div>}<ReadAloudBtn text={speech} label="Read coordinate diagram"/></div>;
}
