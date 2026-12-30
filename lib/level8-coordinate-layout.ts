import {coordinateView3D,type QuestionDraft} from '@/data/activities/level8/shared';
import {pointRect,rectGap,segmentRectGap,type Rect,type XY} from '@/lib/level8-space-labels';

/**
 * Geometry and label layout for the Level 8 coordinate diagrams (flat grids and the fixed 3D view).
 * Kept free of React so a test can lay out every diagram and check that no tick number touches a line,
 * a marker or another label. Flat (2D) grids keep their fixed number offsets.
 */
export type CoordinateScene=NonNullable<NonNullable<QuestionDraft['spaceVisual']>['coordinate']>;
export const COORDINATE_VIEW={w:560,h:400};
type Line={a:XY;b:XY;kind:'axis'|'edge'|'drop'|'guide'};
type Tick={axis:number;t:number;p:XY;x:number;y:number;box:Rect;crowded:string[]};

// Tick numbers are 18 px semibold: digits about 10.5 px wide and 13 px tall, centred 6.5 px above the baseline.
const DIGIT_W=10.5,DIGIT_H=15,TICK_BASELINE=6.5;
const tickBox=(c:XY,text:string):Rect=>{const w=text.length*DIGIT_W+3;return {x:c.x-w/2,y:c.y-DIGIT_H/2,w,h:DIGIT_H};};
const HARD={line:2,marker:6,dot:1.5,label:3},TOUCH=50;

export function coordinateLayout(scene:CoordinateScene){
  const dims=scene.dimensions,values=scene.points.flatMap(p=>p.values);
  // A single point on a flat grid is usually reflected, turned or moved, so all four quadrants are shown and its image has room.
  const reach=Math.max(4,...values.map(Math.abs))+1,single=dims===2&&scene.points.length===1;
  const lo=single?-reach:Math.min(0,...values)-1,hi=single?reach:Math.max(4,...values)+1;
  const step=Math.max(1,Math.ceil((hi-lo)/(dims===3?6:10))),min=Math.floor(lo/step)*step,max=Math.ceil(hi/step)*step;
  const ticks=Array.from({length:Math.round((max-min)/step)+1},(_,i)=>min+i*step);
  const project=(p:number[])=>dims===2?{x:p[0],y:-p[1]}:coordinateView3D(p[0],p[1],p[2]??0);
  const corners=Array.from({length:2**dims},(_,i)=>project(Array.from({length:dims},(_,d)=>i&(1<<d)?max:min)));
  const xs=corners.map(p=>p.x),ys=corners.map(p=>p.y),left=Math.min(...xs),top=Math.min(...ys),scale=Math.min(440/(Math.max(...xs)-left),316/(Math.max(...ys)-top));
  const pos=(p:number[])=>{const q=project(p);return {x:65+(q.x-left)*scale,y:45+(q.y-top)*scale};};
  const origin=Array(dims).fill(0),axisPoint=(axis:number,n:number)=>origin.map((_,i)=>i===axis?n:0);
  const every=ticks.length>7?2:1;
  // A point on the z-axis already stands on its own axis, so it needs no floor point.
  const floorPoints=dims===3&&scene.floorGuides?scene.points.filter(p=>(p.values[2]??0)!==0&&(p.values[0]!==0||p.values[1]!==0)).map(p=>({x:p.values[0],y:p.values[1]})):[];
  const marks=scene.points.map(p=>({...pos(p.values),label:p.label}));
  const axisNames=Array.from({length:dims},(_,axis)=>{const p=pos(axisPoint(axis,max));return {axis,x:p.x+(axis===1&&dims===3?-18:16),y:p.y-8};});
  const axisNameBoxes=axisNames.map(a=>({x:a.x-2,y:a.y-20,w:18,h:24}));
  const shown=(axis:number,t:number,i:number)=>t!==0&&(dims===2||t>0)&&(axis===2||dims===2||i%every===0);
  const lines:Line[]=dims===3?[
    ...[0,1,2].map(axis=>({a:pos(axisPoint(axis,min)),b:pos(axisPoint(axis,max)),kind:'axis' as const})),
    ...(scene.edges??[]).map(([a,b])=>({a:pos(scene.points[a].values),b:pos(scene.points[b].values),kind:'edge' as const})),
    ...scene.points.map(p=>({a:pos(p.values),b:pos([p.values[0],p.values[1],0]),kind:'drop' as const})),
    ...floorPoints.flatMap(({x,y})=>[{a:pos([x,y,0]),b:pos([x,0,0]),kind:'guide' as const},{a:pos([x,y,0]),b:pos([0,y,0]),kind:'guide' as const}]),
  ].filter(l=>Math.hypot(l.b.x-l.a.x,l.b.y-l.a.y)>.5):[];
  const tickDots=Array.from({length:dims},(_,axis)=>ticks.flatMap((t,i)=>shown(axis,t,i)?[{axis,t,p:pos(axisPoint(axis,t))}]:[])).flat();
  const rings=floorPoints.map(({x,y})=>pos([x,y,0]));
  let tickLabels:Tick[];
  if(dims===2){
    tickLabels=tickDots.map(({axis,t,p})=>{const x=p.x+(axis===1?-16:0),y=p.y+(axis===1?6:22),c={x,y:y-TICK_BASELINE};return {axis,t,p,x,y,box:tickBox(c,String(t)),crowded:[]};});
  }else{
    // Each 3D number goes at the nearest spot beside its tick that keeps clear of the axes, edges, drop lines, floor
    // guides, markers, tick dots, axis names and the numbers already placed, and is nearer its own tick than any
    // other, so it cannot be read as another tick's number or a point's height. x and y numbers keep to the side
    // away from the floor (where the floor guides run), z numbers to the left, so the numbers line up along each axis.
    const o=pos(origin),unit=(v:XY)=>{const l=Math.hypot(v.x,v.y)||1;return {x:v.x/l,y:v.y/l};},along=(axis:number)=>{const p=pos(axisPoint(axis,1));return unit({x:p.x-o.x,y:p.y-o.y});};
    const ux=along(0),uy=along(1),prefer=[unit({x:-uy.x,y:-uy.y}),unit({x:-ux.x,y:-ux.y}),{x:-1,y:0}];
    const placed:Rect[]=[];
    tickLabels=tickDots.map(({axis,t,p})=>{
      const text=String(t);let best:Tick|undefined,bestCost=Infinity;
      for(const radius of [13,15,17,20,23,27,31,36,42])for(let k=0;k<36;k++){
        const a=k*Math.PI/18,d={x:Math.cos(a),y:Math.sin(a)},c={x:p.x+radius*d.x,y:p.y+radius*d.y},box=tickBox(c,text);
        let clash=0;const crowded:string[]=[],near=(gap:number,clear:number,what:string)=>{if(gap<clear){clash+=TOUCH+clear-gap;crowded.push(what);}};
        for(const l of lines)near(segmentRectGap(l,box),HARD.line,l.kind);
        for(const m of marks)near(pointRect(m,box)-8,HARD.marker,'marker');
        for(const r of rings)near(pointRect(r,box)-6,HARD.marker,'floor point');
        for(const o of tickDots)near(pointRect(o.p,box)-3,HARD.dot,'tick dot');
        for(const b of [...axisNameBoxes,...placed])near(rectGap(b,box),HARD.label,'label');
        if(box.x<2||box.y<2||box.x+box.w>COORDINATE_VIEW.w-2||box.y+box.h>COORDINATE_VIEW.h-2){clash+=TOUCH;crowded.push('edge of picture');}
        const other=Math.min(...tickDots.filter(o=>o.p!==p).map(o=>Math.hypot(o.p.x-c.x,o.p.y-c.y)),Math.hypot(pos(origin).x-c.x,pos(origin).y-c.y));
        if(radius>other*.9){clash+=radius-other*.9+2;crowded.push('another tick');}
        const cost=clash*1000+radius+20*(1-(d.x*prefer[axis].x+d.y*prefer[axis].y));
        if(cost<bestCost){bestCost=cost;best={axis,t,p,x:c.x,y:c.y+TICK_BASELINE,box,crowded};}
      }
      placed.push(best!.box);return best!;
    });
  }
  return {dims,min,max,step,ticks,pos,origin,axisPoint,floorPoints,marks,axisNames,axisNameBoxes,lines,tickLabels,rings};
}
