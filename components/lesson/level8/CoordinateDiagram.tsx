import ReadAloudBtn from '@/components/ReadAloudBtn';
import {chipWidth,coordinateLayout,COORDINATE_VIEW as VIEW,type CoordinateScene as Scene} from '@/lib/level8-coordinate-layout';
export default function CoordinateDiagram({scene}:{scene:Scene}) {
  const {dims,min,max,step,ticks,pos,axisPoint,floorPoints,dropped,marks,axisNames,tickLabels,chips}=coordinateLayout(scene);
  const line=(a:number[],b:number[],colour='#ddd0f6',dash?:string)=>{const p=pos(a),q=pos(b);return <line x1={p.x} y1={p.y} x2={q.x} y2={q.y} stroke={colour} strokeDasharray={dash}/>;};
  const speech=scene.caption+` Axes ${dims===2?'x and y':'x, y and z'} run from ${min} to ${max} in steps of ${step}. `+scene.points.map(p=>scene.showCoordinates===false?`Marker ${p.label}.`:p.label+': ('+p.values.join(', ')+').').join(' ');
  const ink='#3c2a63';
  const chip=(x:number,y:number,t:string)=>{const w=chipWidth(t);return <g><rect x={x-w/2} y={y-15} width={w} height={30} rx="7" fill="#fff"/><text x={x} y={y+7} textAnchor="middle" fontSize="20" fontWeight="700" fill={ink}>{t}</text></g>;};
  return <div className="text-slate-900"><svg viewBox={`0 0 ${VIEW.w} ${VIEW.h}`} role="img" aria-label={speech} className="mx-auto w-full max-w-xl">
    {dims===3&&<polygon points={[[min,min,0],[max,min,0],[max,max,0],[min,max,0]].map(c=>{const q=pos(c);return `${q.x},${q.y}`;}).join(' ')} fill="#e7e0f5"/>}
    {ticks.map(t=><g key={t}>{line([min,t,0],[max,t,0],'#cdbff0')}{line([t,min,0],[t,max,0],'#cdbff0')}</g>)}
    {Array.from({length:dims},(_,axis)=><g key={axis}>{line(axisPoint(axis,min),axisPoint(axis,max),ink)}</g>)}
    {dims===2&&tickLabels.map(l=><circle key={`${l.axis}-${l.t}`} cx={l.p.x} cy={l.p.y} r="3" fill={ink}/>)}
    {axisNames.map(a=><text key={a.axis} x={a.x} y={a.y} fontSize="22" fill="#6d3bd1" fontWeight="800">{'xyz'[a.axis]}</text>)}
    {scene.edges?.map(([a,b],i)=><g key={`edge-${i}`}>{line(scene.points[a].values,scene.points[b].values,'#6d3bd1')}</g>)}
    {dims===3&&dropped.map((p,i)=><g key={i}>{line(p.values,[p.values[0],p.values[1],0],'#c76f00','6 5')}</g>)}
    {/* In this view a floor point can sit in line with a tick of the other axis, so guides show which x and y it has. */}
    {floorPoints.map(({x,y},i)=><g key={i}>{line([x,y,0],[x,0,0],'#c76f00','6 5')}{line([x,y,0],[0,y,0],'#c76f00','6 5')}<circle cx={pos([x,y,0]).x} cy={pos([x,y,0]).y} r="6" fill="#fff" stroke="#c76f00" strokeWidth="3"/></g>)}
    {/* In 3D a drop line can pass a tick of another axis; the tick dot sits on top with a white ring, so the line reads as passing behind it. */}
    {dims===3&&tickLabels.map(l=><circle key={`${l.axis}-${l.t}`} cx={l.p.x} cy={l.p.y} r="3" fill={ink} stroke="#fff" strokeWidth="2"/>)}
    {marks.map((m,i)=><circle key={i} cx={m.x} cy={m.y} r="8" fill="#6d3bd1" stroke="#fff" strokeWidth="2.5"/>)}
    {/* Tick numbers sit above the points and dashed lines, with a white halo, so neither can hide them. */}
    <g stroke="#fff" strokeWidth="4" paintOrder="stroke" strokeLinejoin="round">{tickLabels.filter(l=>l.numbered).map(l=><text key={`${l.axis}-${l.t}`} x={l.x} y={l.y} textAnchor="middle" fontSize="18" fontWeight="600" fill={ink}>{l.t}</text>)}</g>
    {marks.map((m,i)=><g key={i}>{chip(chips[i].x,chips[i].y,m.label)}</g>)}
  </svg><p className="mt-1 text-center text-sm font-semibold" style={{color:ink}}>{scene.caption}</p>{scene.showCoordinates!==false&&<div className="mt-2 flex flex-wrap justify-center gap-2">{scene.points.map((p,i)=><span key={i} className="rounded-lg px-3 py-1 text-base font-bold" style={{background:'#e7e0f5',color:ink}}>{p.label}: ({p.values.join(', ')})</span>)}</div>}<ReadAloudBtn text={speech} label="Read coordinate diagram"/></div>;
}
