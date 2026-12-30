import {coordinateView3D,type QuestionDraft} from '@/data/activities/level8/shared';
import {BESIDE_FIXED,besidePoint,pointRect,pointSegment,rectGap,segmentRectGap,type Rect,type XY} from '@/lib/level8-space-labels';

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

/** Where everything but the labels goes: the axes, ticks, markers, floor points and lines. */
function coordinateGeometry(scene:CoordinateScene){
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
  const shown=(axis:number,t:number,i:number)=>t!==0&&(dims===2||t>0)&&(axis===2||dims===2||i%every===0);
  const lines:Line[]=dims===3?[
    ...[0,1,2].map(axis=>({a:pos(axisPoint(axis,min)),b:pos(axisPoint(axis,max)),kind:'axis' as const})),
    ...(scene.edges??[]).map(([a,b])=>({a:pos(scene.points[a].values),b:pos(scene.points[b].values),kind:'edge' as const})),
    ...scene.points.map(p=>({a:pos(p.values),b:pos([p.values[0],p.values[1],0]),kind:'drop' as const})),
    ...floorPoints.flatMap(({x,y})=>[{a:pos([x,y,0]),b:pos([x,0,0]),kind:'guide' as const},{a:pos([x,y,0]),b:pos([0,y,0]),kind:'guide' as const}]),
  ].filter(l=>Math.hypot(l.b.x-l.a.x,l.b.y-l.a.y)>.5):[];
  const tickDots=Array.from({length:dims},(_,axis)=>ticks.flatMap((t,i)=>shown(axis,t,i)?[{axis,t,p:pos(axisPoint(axis,t))}]:[])).flat();
  const rings=floorPoints.map(({x,y})=>pos([x,y,0]));
  // Each axis letter sits just past the end of its axis. In 3D, if that spot touches a line or marker or sits beside a
  // point or its drop line (it would read with the point's chip), the letter moves a little further out or up.
  const nameBox=(a:{x:number;y:number})=>({x:a.x-2,y:a.y-20,w:18,h:24});
  const nameClear=(b:Rect)=>lines.every(g=>segmentRectGap(g,b)>=HARD.line)&&[...marks,...rings].every(m=>pointRect(m,b)-8>=HARD.line)&&!besidePoint(b,[...marks,...rings],lines.filter(l=>l.kind==='drop'),null,8,BESIDE_FIXED);
  const axisNames=Array.from({length:dims},(_,axis)=>{
    // In 3D the x-axis runs off to the left and the y-axis to the right (the origin is the nearest corner).
    const p=pos(axisPoint(axis,max)),home={axis,x:p.x+(dims===3&&axis===0?-24:dims===3&&axis===1?8:16),y:p.y-8};
    if(dims!==3)return home;
    const out=axis===0?-1:1,spots=[home,{...home,x:home.x+out*14},{...home,y:home.y-16},{...home,x:home.x+out*14,y:home.y-16},{...home,x:home.x+out*28}];
    return spots.find(a=>{const b=nameBox(a);return b.x>=2&&b.y>=2&&b.x+b.w<=COORDINATE_VIEW.w-2&&nameClear(b);})??home;
  });
  const axisNameBoxes=axisNames.map(nameBox);
  return {dims,min,max,step,ticks,pos,origin,axisPoint,floorPoints,marks,axisNames,axisNameBoxes,nameClear,lines,tickDots,rings};
}

export function coordinateLayout(scene:CoordinateScene){
  const geometry=coordinateGeometry(scene),{dims,pos,origin,axisPoint,marks,axisNameBoxes,lines,tickDots,rings,floorPoints}=geometry;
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
      for(const radius of [13,15,17,20,23])for(let k=0;k<36;k++){
        const a=k*Math.PI/18,d={x:Math.cos(a),y:Math.sin(a)},base=radius+20*(1-(d.x*prefer[axis].x+d.y*prefer[axis].y));
        // Clashes only add to a spot's cost, so a spot whose distance and direction alone already cost more is skipped.
        if(base>=bestCost)continue;
        const c={x:p.x+radius*d.x,y:p.y+radius*d.y},box=tickBox(c,text);
        let clash=0;const crowded:string[]=[],near=(gap:number,clear:number,what:string)=>{if(gap<clear){clash+=TOUCH+clear-gap;crowded.push(what);}};
        // Likewise a spot is dropped as soon as its clashes make it dearer than the best so far.
        const dearer=()=>clash*1000+base>=bestCost;
        for(const l of lines)near(segmentRectGap(l,box),HARD.line,l.kind);
        if(dearer())continue;
        for(const m of marks)near(pointRect(m,box)-8,HARD.marker,'marker');
        for(const r of rings)near(pointRect(r,box)-6,HARD.marker,'floor point');
        for(const o of tickDots)near(pointRect(o.p,box)-3,HARD.dot,'tick dot');
        if(dearer())continue;
        for(const b of [...axisNameBoxes,...placed])near(rectGap(b,box),HARD.label,'label');
        if(dearer())continue;
        if(box.x<2||box.y<2||box.x+box.w>COORDINATE_VIEW.w-2||box.y+box.h>COORDINATE_VIEW.h-2){clash+=TOUCH;crowded.push('edge of picture');}
        // A number is clearly nearer its own tick than any other, and never beside a point or its drop line, where it
        // could be read as that point's coordinate.
        const other=Math.min(...tickDots.filter(o=>o.p!==p).map(o=>Math.hypot(o.p.x-c.x,o.p.y-c.y)),Math.hypot(pos(origin).x-c.x,pos(origin).y-c.y));
        if(radius>=other*.8){clash+=radius-other*.8+2;crowded.push('another tick');}
        if(besidePoint(box,[...marks,...rings],lines.filter(l=>l.kind==='drop'),p,8,BESIDE_FIXED)){clash+=TOUCH;crowded.push('beside a point');}
        const cost=clash*1000+base;
        if(cost<bestCost){bestCost=cost;best={axis,t,p,x:c.x,y:c.y+TICK_BASELINE,box,crowded};}
      }
      placed.push(best!.box);return best!;
    });
  }
  const o=pos(origin),chips=placeChips(marks,rings,dims===3,[
    ...tickLabels.map(l=>l.box),...axisNameBoxes,...marks.map(m=>({x:m.x-10,y:m.y-10,w:20,h:20})),
    // In 3D the origin, where the three axes meet, stays in view.
    ...(dims===3?[{x:o.x-12,y:o.y-12,w:24,h:24}]:[]),
    ...floorPoints.flatMap(({x,y})=>[[x,0],[0,y]].flatMap(([ax,ay])=>[0,.25,.5,.75,1].map(t=>{const q=pos([x+(ax-x)*t,y+(ay-y)*t,0]);return {x:q.x-8,y:q.y-8,w:16,h:16};}))),
  ]);
  return {...geometry,tickLabels,chips};
}

const overlap=(a:Rect,b:Rect)=>Math.max(0,Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x))*Math.max(0,Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y));
/** Width of a marker's label chip for the given text; chips are 30 units tall. */
export const chipWidth=(t:string)=>t.length*11+16;
/**
 * Picks a place for each point's label chip: beside the point, on whichever side covers the least of the
 * tick numbers, axis letters, the origin, other points and labels already placed, and stays inside the picture; in 3D
 * it is also nearer its own point than any other point or floor point.
 */
function placeChips(points:{x:number;y:number;label:string}[],rings:XY[],in3D:boolean,obstacles:Rect[]){
  const placed:Rect[]=[];
  return points.map(p=>{
    // In 3D a chip is nearer its own point than any other point or floor point, so it never reads as another's label.
    const others=[...points.filter(q=>q!==p),...rings].filter(q=>Math.hypot(q.x-p.x,q.y-p.y)>.5),misleading=(c:XY)=>in3D&&others.some(q=>Math.hypot(q.x-c.x,q.y-c.y)<=Math.hypot(p.x-c.x,p.y-c.y));
    const w=chipWidth(p.label),h=30,side=w/2+14;
    // The near ring first; a crowded point (3D numbers all round it) tries a wider ring before covering anything.
    const near=[[side,-22],[-side,-22],[side,22],[-side,22],[0,-36],[0,36],[side+18,0],[-side-18,0]],offsets=[...near,...near.map(([dx,dy])=>[dx*1.6,dy*1.6])];
    let best:{x:number;y:number;box:Rect}|null=null,bestCost=Infinity;
    for(const [dx,dy] of offsets){
      const c={x:p.x+dx,y:p.y+dy},box={x:c.x-w/2,y:c.y-h/2,w,h};
      const outside=box.x<4||box.y<4||box.x+w>COORDINATE_VIEW.w-4||box.y+h>COORDINATE_VIEW.h-4?1e6:0;
      const cost=outside+(misleading(c)?1e5:0)+[...obstacles,...placed].reduce((sum,o)=>sum+overlap(box,o),0);
      if(cost<bestCost){bestCost=cost;best={...c,box};}
      if(cost===0)break;
    }
    placed.push(best!.box);
    return best!;
  });
}

/**
 * True when a fixed 3D diagram reads cleanly: no marker or floor point sits on a line that does not end at it (a drop
 * line through another marker, or a raised point drawn on an axis it is not on); every tick number found a clear spot
 * (nearest its own tick, touching nothing, not beside a point or drop line); the axis letters touch no line or marker
 * and sit beside no point; and each chip is nearer its own point than any other and covers no number, letter, other
 * marker or chip, or the origin.
 */
export function coordinateClear(scene:CoordinateScene){
  if(scene.dimensions!==3)return true;
  // Quizzes redraw the same few diagrams many times, so answers are remembered (a small cache, emptied when full).
  const key=JSON.stringify(scene),known=clearCache.get(key);
  if(known!==undefined)return known;
  if(clearCache.size>2000)clearCache.clear();
  const clear=measureClear(scene);
  clearCache.set(key,clear);
  return clear;
}
const clearCache=new Map<string,boolean>();
function measureClear(scene:CoordinateScene){
  // The markers are checked first: they need no labels, so most crowded draws are turned down without laying any out.
  const G=coordinateGeometry(scene),at=(p:XY,q:XY)=>Math.hypot(p.x-q.x,p.y-q.y)<.5;
  const points=[...G.marks.map((m,i)=>({m,v:scene.points[i].values})),...G.rings.map((m,i)=>({m,v:[G.floorPoints[i].x,G.floorPoints[i].y,0]}))];
  // A point whose other coordinates are 0 really is on that axis (the first three lines are the axes).
  const onAxis=(v:number[],axis:number)=>axis<3&&v.every((c,k)=>k===axis||!c);
  if(!points.every(({m,v})=>G.lines.every((g,i)=>at(g.a,m)||at(g.b,m)||onAxis(v,i)||pointSegment(m,g.a,g.b)>=8+HARD.line)))return false;
  const L=coordinateLayout(scene),o=L.pos(L.origin);
  // A chip may cover lines (it has a white background) but not a number, an axis letter, another marker or chip, or the origin.
  const chipClear=(c:{x:number;y:number;box:Rect},i:number)=>[...L.marks.filter((_,j)=>j!==i),...L.rings].every(q=>Math.hypot(q.x-L.marks[i].x,q.y-L.marks[i].y)<.5||Math.hypot(q.x-c.x,q.y-c.y)>Math.hypot(L.marks[i].x-c.x,L.marks[i].y-c.y))&&pointRect(o,c.box)>=4&&[...L.tickLabels.map(t=>t.box),...L.axisNameBoxes,...L.chips.filter((_,j)=>j!==i).map(d=>d.box)].every(b=>rectGap(b,c.box)>0)&&L.marks.every((m,j)=>j===i||pointRect(m,c.box)>8);
  return L.tickLabels.every(t=>!t.crowded.length)&&L.chips.every(chipClear)&&L.axisNameBoxes.every(L.nameClear);
}
