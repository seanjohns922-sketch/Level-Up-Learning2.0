import {coordinateView3D,type QuestionDraft} from '@/data/activities/level8/shared';
import {BESIDE_FIXED,acrossAxis,besidePoint,pointRect,pointSegment,rectGap,segmentRectGap,type Rect,type XY} from '@/lib/level8-space-labels';

/**
 * Geometry and label layout for the Level 8 coordinate diagrams (flat grids and the fixed 3D view).
 * Kept free of React so a test can lay out every diagram and check every label. Flat (2D) grids keep their fixed
 * number offsets and chip placement. In 3D every label has one fixed place: a number sits at the same offset from its
 * own tick every time (or is left out when that place is taken), and each axis letter sits just past its axis.
 * A diagram whose points would crowd those places is redrawn by its generator (`coordinateClear`).
 */
export type CoordinateScene=NonNullable<NonNullable<QuestionDraft['spaceVisual']>['coordinate']>;
export const COORDINATE_VIEW={w:560,h:400};
type Line={a:XY;b:XY;kind:'axis'|'edge'|'drop'|'guide'};
/** A tick and its number. `numbered` is false when the number's fixed place is taken, so the tick shows only its dot. */
type Tick={axis:number;t:number;p:XY;x:number;y:number;box:Rect;numbered:boolean;crowded:string[]};

// Tick numbers are 18 px semibold: digits about 10.5 px wide and 13 px tall, centred 6.5 px above the baseline.
const DIGIT_W=10.5,DIGIT_H=15,TICK_BASELINE=6.5;
const tickBox=(c:XY,text:string):Rect=>{const w=text.length*DIGIT_W+3;return {x:c.x-w/2,y:c.y-DIGIT_H/2,w,h:DIGIT_H};};
/**
 * Gaps in drawing units: `line`, the least a label keeps from any line; `label`, between two labels; `readable`, the gap
 * that keeps two things from reading as one (two numbers, a marker and an axis, its end or its letter).
 */
const GAP={line:2,label:4,readable:6};
/** Markers and floor points are drawn about 8 units in radius. */
const MARKER_R=8;
/** How far each 3D number's centre sits from its own tick. */
const NUMBER_OFFSET=17;
/** The least gap between a 3D chip and a number, axis letter or other chip. */
const CHIP_LABEL_GAP=10;
/** The numbered step on a 3D axis: the smallest of 1, 2, 5, 10, 20, … that gives at most 8 steps. */
const step3D=(span:number)=>[1,2,5,10,20,50,100].find(s=>span/s<=8)??200;

/** Where everything but the labels goes: the axes, ticks, markers, floor points and lines. */
function coordinateGeometry(scene:CoordinateScene){
  const dims=scene.dimensions,values=scene.points.flatMap(p=>p.values);
  // A single point on a flat grid is usually reflected, turned or moved, so all four quadrants are shown and its image has room.
  const reach=Math.max(4,...values.map(Math.abs))+1,single=dims===2&&scene.points.length===1;
  // In 3D the axes start at the origin unless a coordinate is negative, so no stub of axis runs in front of the floor.
  const lo=single?-reach:Math.min(0,...values)-(dims===3&&values.every(v=>v>=0)?0:1),hi=single?reach:Math.max(4,...values)+1;
  const step=dims===3?step3D(hi-lo):Math.max(1,Math.ceil((hi-lo)/10)),min=Math.floor(lo/step)*step,max=Math.ceil(hi/step)*step;
  const ticks=Array.from({length:Math.round((max-min)/step)+1},(_,i)=>min+i*step);
  const project=(p:number[])=>dims===2?{x:p[0],y:-p[1]}:coordinateView3D(p[0],p[1],p[2]??0);
  const corners=Array.from({length:2**dims},(_,i)=>project(Array.from({length:dims},(_,d)=>i&(1<<d)?max:min)));
  // In 3D the origin is the lowest corner, so the picture leaves room below it for a chip on a point at the origin.
  const xs=corners.map(p=>p.x),ys=corners.map(p=>p.y),left=Math.min(...xs),top=Math.min(...ys),scale=Math.min(440/(Math.max(...xs)-left),(dims===3?296:316)/(Math.max(...ys)-top));
  const pos=(p:number[])=>{const q=project(p);return {x:65+(q.x-left)*scale,y:45+(q.y-top)*scale};};
  const origin=Array(dims).fill(0),axisPoint=(axis:number,n:number)=>origin.map((_,i)=>i===axis?n:0);
  const every=ticks.length>7?2:1;
  // A point on the z-axis already stands on its own axis, so it needs no floor point, and no drop line (it would run down the axis).
  const floorPoints=dims===3&&scene.floorGuides?scene.points.filter(p=>(p.values[2]??0)!==0&&(p.values[0]!==0||p.values[1]!==0)).map(p=>({x:p.values[0],y:p.values[1]})):[];
  const dropped=scene.points.filter(p=>p.values[0]!==0||p.values[1]!==0);
  const marks=scene.points.map(p=>({...pos(p.values),label:p.label}));
  const shown=(axis:number,t:number,i:number)=>t!==0&&(dims===2||t>0)&&(axis===2||dims===2||i%every===0);
  const lines:Line[]=dims===3?[
    ...[0,1,2].map(axis=>({a:pos(axisPoint(axis,min)),b:pos(axisPoint(axis,max)),kind:'axis' as const})),
    ...(scene.edges??[]).map(([a,b])=>({a:pos(scene.points[a].values),b:pos(scene.points[b].values),kind:'edge' as const})),
    ...dropped.map(p=>({a:pos(p.values),b:pos([p.values[0],p.values[1],0]),kind:'drop' as const})),
    ...floorPoints.flatMap(({x,y})=>[{a:pos([x,y,0]),b:pos([x,0,0]),kind:'guide' as const},{a:pos([x,y,0]),b:pos([0,y,0]),kind:'guide' as const}]),
  ].filter(l=>Math.hypot(l.b.x-l.a.x,l.b.y-l.a.y)>.5):[];
  const tickDots=Array.from({length:dims},(_,axis)=>ticks.flatMap((t,i)=>shown(axis,t,i)?[{axis,t,p:pos(axisPoint(axis,t))}]:[])).flat();
  const rings=floorPoints.map(({x,y})=>pos([x,y,0]));
  // Each axis letter sits just past the end of its axis (in 3D the x-axis runs off to the left and the y-axis to the right).
  const nameBox=(a:{x:number;y:number})=>({x:a.x-2,y:a.y-20,w:18,h:24});
  const axisNames=Array.from({length:dims},(_,axis)=>{const p=pos(axisPoint(axis,max));return {axis,x:p.x+(dims===3&&axis===0?-24:dims===3&&axis===1?8:16),y:p.y-8};});
  const axisNameBoxes=axisNames.map(nameBox);
  return {dims,min,max,step,ticks,pos,origin,axisPoint,floorPoints,dropped,marks,axisNames,axisNameBoxes,lines,tickDots,rings};
}

/** In 3D, the fixed offset of each axis's numbers from their ticks: straight out from the front of the floor for x and y, left for z. */
function numberOffsets(pos:(p:number[])=>XY){
  const o=pos([0,0,0]),unit=(v:XY)=>{const l=Math.hypot(v.x,v.y)||1;return {x:v.x/l,y:v.y/l};};
  const ux=unit({x:pos([1,0,0]).x-o.x,y:pos([1,0,0]).y-o.y}),uy=unit({x:pos([0,1,0]).x-o.x,y:pos([0,1,0]).y-o.y});
  // Across each floor axis, on the side away from the other floor axis (the floor lies between them).
  const out=(u:XY,other:XY)=>{const n={x:-u.y,y:u.x},s=n.x*other.x+n.y*other.y>0?-1:1;return {x:s*n.x*NUMBER_OFFSET,y:s*n.y*NUMBER_OFFSET};};
  return [out(ux,uy),out(uy,ux),{x:-NUMBER_OFFSET,y:0}];
}

export function coordinateLayout(scene:CoordinateScene){
  const geometry=coordinateGeometry(scene),{dims,pos,origin,marks,axisNameBoxes,lines,tickDots,rings}=geometry;
  const o=pos(origin),offsets=dims===3?numberOffsets(pos):[];
  let tickLabels:Tick[];
  if(dims===2){
    tickLabels=tickDots.map(({axis,t,p})=>{const x=p.x+(axis===1?-16:0),y=p.y+(axis===1?6:22),c={x,y:y-TICK_BASELINE};return {axis,t,p,x,y,box:tickBox(c,String(t)),numbered:true,crowded:[]};});
  }else{
    // Each 3D number sits at its axis's fixed offset from its own tick and never moves. If that place would touch a line,
    // a marker, a floor point, a tick dot, an axis letter or another number, sit beside a point or its drop line, or be
    // nearer another tick, the tick keeps its dot and goes unnumbered.
    const drops=lines.filter(l=>l.kind==='drop'),numbered:Rect[]=[];
    tickLabels=tickDots.map(({axis,t,p})=>{
      const c={x:p.x+offsets[axis].x,y:p.y+offsets[axis].y},box=tickBox(c,String(t)),crowded:string[]=[];
      if(lines.some(l=>segmentRectGap(l,box)<GAP.line))crowded.push('line');
      if([...marks,...rings].some(m=>pointRect(m,box)-MARKER_R<GAP.readable))crowded.push('marker');
      if(tickDots.some(d=>d.p!==p&&pointRect(d.p,box)-3<GAP.line))crowded.push('tick dot');
      if(axisNameBoxes.some(b=>rectGap(b,box)<GAP.label))crowded.push('axis letter');
      if(numbered.some(b=>rectGap(b,box)<GAP.readable))crowded.push('number');
      if(box.x<2||box.y<2||box.x+box.w>COORDINATE_VIEW.w-2||box.y+box.h>COORDINATE_VIEW.h-2)crowded.push('edge of picture');
      if(besidePoint(box,[...marks,...rings],drops,p,MARKER_R,BESIDE_FIXED))crowded.push('beside a point');
      if([o,...tickDots.map(d=>d.p)].some(q=>q!==p&&Math.hypot(q.x-c.x,q.y-c.y)*.8<=NUMBER_OFFSET))crowded.push('another tick');
      if(!crowded.length)numbered.push(box);
      return {axis,t,p,x:c.x,y:c.y+TICK_BASELINE,box,numbered:!crowded.length,crowded};
    });
  }
  const shown=tickLabels.filter(t=>t.numbered);
  const chips=dims===3?placeChips3D(marks,rings,[...shown.map(t=>t.box),...axisNameBoxes],lines,o):placeChips(marks,[
    ...shown.map(l=>l.box),...axisNameBoxes,...marks.map(m=>({x:m.x-10,y:m.y-10,w:20,h:20})),
  ]);
  return {...geometry,tickLabels,chips,offsets,view:drawnView(geometry,shown,chips)};
}

/** Space kept round the drawing when the picture is cropped to it. */
const VIEW_MARGIN=10;
/**
 * The band of the picture that is drawn on: the full width (so the drawing keeps its size), cropped to the top and
 * bottom of everything drawn plus a margin. The 3D view fits its box to the corner straight above the floor's far
 * corner, which is never drawn, so without the crop a flat picture leaves an empty band above it and pushes the
 * quiz's Next button off an iPad screen (Level 8 Starpath Week 7). Nothing moves: only the empty band is cut away.
 */
function drawnView(geometry:ReturnType<typeof coordinateGeometry>,numbers:Tick[],chips:Chip[]){
  const {dims,min,max,pos,axisPoint,marks,rings,axisNameBoxes,lines,tickDots}=geometry;
  const around=(p:XY,r:number):Rect=>({x:p.x-r,y:p.y-r,w:2*r,h:2*r});
  // The grid (or the 3D floor) reaches its four corners; every other line ends at an axis end, a point or the floor.
  const corners=[[min,min],[max,min],[max,max],[min,max]].map(([x,y])=>around(pos(dims===3?[x,y,0]:[x,y]),1));
  const axisEnds=Array.from({length:dims},(_,axis)=>[min,max].map(n=>around(pos(axisPoint(axis,n)),1))).flat();
  const boxes=[...corners,...axisEnds,...lines.flatMap(l=>[around(l.a,1),around(l.b,1)]),...tickDots.map(d=>around(d.p,3)),
    ...[...marks,...rings].map(m=>around(m,MARKER_R+3)),...axisNameBoxes,...numbers.map(t=>t.box),...chips.map(c=>c.box)];
  const top=Math.max(0,Math.min(...boxes.map(b=>b.y))-VIEW_MARGIN),bottom=Math.min(COORDINATE_VIEW.h,Math.max(...boxes.map(b=>b.y+b.h))+VIEW_MARGIN);
  return {x:0,y:top,w:COORDINATE_VIEW.w,h:bottom-top};
}

const overlap=(a:Rect,b:Rect)=>Math.max(0,Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x))*Math.max(0,Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y));
/** Width of a marker's label chip for the given text; chips are 30 units tall. */
export const chipWidth=(t:string)=>t.length*11+16;
/**
 * Flat grids: each point's chip goes beside its point, on whichever side covers the least of the tick numbers, axis
 * letters, other points and chips already placed, and stays inside the picture.
 */
function placeChips(points:{x:number;y:number;label:string}[],obstacles:Rect[]){
  const placed:Rect[]=[];
  return points.map(p=>{
    const w=chipWidth(p.label),h=30,side=w/2+14;
    // The near ring first; a crowded point tries a wider ring before covering anything.
    const near=[[side,-22],[-side,-22],[side,22],[-side,22],[0,-36],[0,36],[side+18,0],[-side-18,0]],offsets=[...near,...near.map(([dx,dy])=>[dx*1.6,dy*1.6])];
    let best:Chip|null=null,bestCost=Infinity;
    for(const [dx,dy] of offsets){
      const c={x:p.x+dx,y:p.y+dy},box={x:c.x-w/2,y:c.y-h/2,w,h};
      const outside=box.x<4||box.y<4||box.x+w>COORDINATE_VIEW.w-4||box.y+h>COORDINATE_VIEW.h-4?1e6:0;
      const cost=outside+[...obstacles,...placed].reduce((sum,o)=>sum+overlap(box,o),0);
      if(cost<bestCost){bestCost=cost;best={...c,box,crowded:[]};}
      if(cost===0)break;
    }
    placed.push(best!.box);
    return best!;
  });
}
type Chip={x:number;y:number;box:Rect;crowded:string[]};
/** Where a 3D chip may go: what it would cover or sit too near, or nothing when the place is clear. */
function chipProblems(own:XY,box:Rect,c:XY,others:XY[],labels:Rect[],lines:{a:XY;b:XY}[],origin:XY){
  const found:string[]=[];
  if(lines.some(l=>segmentRectGap(l,box)<GAP.readable))found.push('line');
  // A chip on the far side of an axis from its point reads as labelling whatever is over there (the first three lines are the axes).
  if(acrossAxis(own,c,lines.slice(0,3)))found.push('across an axis');
  if([own,...others].some(m=>pointRect(m,box)-MARKER_R<GAP.label))found.push('marker');
  // A number or letter right beside a chip would read with it ("1 C"), so the gap is wider than between numbers.
  if(labels.some(b=>rectGap(b,box)<CHIP_LABEL_GAP))found.push('label');
  if(pointRect(origin,box)<GAP.readable)found.push('origin');
  if(box.x<4||box.y<4||box.x+box.w>COORDINATE_VIEW.w-4||box.y+box.h>COORDINATE_VIEW.h-4)found.push('edge of picture');
  // Clearly nearest its own point: under 60% of the distance to any other point or floor point.
  const d=Math.hypot(c.x-own.x,c.y-own.y);
  if(others.some(q=>Math.hypot(q.x-own.x,q.y-own.y)>.5&&Math.hypot(q.x-c.x,q.y-c.y)*.6<=d))found.push('nearer another point');
  return found;
}
/**
 * 3D: each point's chip goes at the nearest place round its point that covers no line, number, axis letter, marker,
 * floor point, other chip or the origin and is clearly nearer its own point than any other. If there is no such place
 * the chip takes the least crowded one and lists what crowds it, and the diagram is redrawn.
 */
function placeChips3D(points:{x:number;y:number;label:string}[],rings:XY[],labels:Rect[],lines:{a:XY;b:XY}[],origin:XY){
  const placed:Rect[]=[];
  return points.map(p=>{
    const w=chipWidth(p.label),h=30,others=[...points.filter(q=>q!==p),...rings];
    let best:Chip|null=null;
    for(const r of [26,30,36,44,54])for(let k=0;k<16;k++){
      const a=k*Math.PI/8,c={x:p.x+Math.cos(a)*(r+w/4),y:p.y+Math.sin(a)*r},box={x:c.x-w/2,y:c.y-h/2,w,h};
      const crowded=chipProblems(p,box,c,others,[...labels,...placed],lines,origin);
      if(!best||crowded.length<best.crowded.length)best={...c,box,crowded};
      if(!crowded.length)break;
    }
    placed.push(best!.box);
    return best!;
  });
}

/**
 * True when an axis of a fixed 3D diagram keeps at least two numbers and is not numbered only at its far end: one number
 * sits in the two thirds nearest the origin, so the scale can be read where the points are (never just "6" and "7" at the
 * top of a z-axis whose low numbers a point crowded out).
 */
export function numberedNearOrigin(L:ReturnType<typeof coordinateLayout>,axis:number){
  const numbered=L.tickLabels.filter(t=>t.axis===axis&&t.numbered);
  return numbered.length>=2&&numbered.some(t=>t.t<=L.max*2/3);
}
/**
 * True when a fixed 3D diagram reads cleanly: no marker or floor point overlaps another, sits on a line that does not
 * end at it (a drop line through another marker, or a point drawn on an axis it is not on) or within a readable gap of
 * an axis, an axis end or an axis letter; no axis letter touches a line or sits beside a point or its drop line; every
 * axis keeps at least two numbers, not only at its far end; and every chip found a clear place on its own point's side of every axis.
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
/** The markers and floor points with the 3D coordinates they stand for. */
const pointsOf=(scene:CoordinateScene,G:ReturnType<typeof coordinateGeometry>)=>[...G.marks.map((m,i)=>({m,v:scene.points[i].values})),...G.rings.map((m,i)=>({m,v:[G.floorPoints[i].x,G.floorPoints[i].y,0]}))];
/** What crowds the markers and floor points, before any label is placed. */
function markerProblems(scene:CoordinateScene){
  const G=coordinateGeometry(scene),at=(p:XY,q:XY)=>Math.hypot(p.x-q.x,p.y-q.y)<.5,found:string[]=[];
  const points=pointsOf(scene,G);
  // A point whose other coordinates are 0 really is on that axis (the first three lines are the axes).
  const onAxis=(v:number[],axis:number)=>v.every((c,k)=>k===axis||!c);
  points.forEach(({m,v},i)=>{
    if(points.some((q,j)=>j!==i&&!at(q.m,m)&&Math.hypot(q.m.x-m.x,q.m.y-m.y)<2*MARKER_R+GAP.readable))found.push('markers overlap');
    G.lines.forEach((g,k)=>{
      if(at(g.a,m)||at(g.b,m)||(k<3&&onAxis(v,k)))return;
      if(pointSegment(m,g.a,g.b)<MARKER_R+(k<3?GAP.readable:GAP.line))found.push(k<3?'marker by an axis':'marker on a line');
    });
    if(G.lines.slice(0,3).some((g,k)=>!onAxis(v,k)&&[g.a,g.b].some(e=>Math.hypot(e.x-m.x,e.y-m.y)<MARKER_R+GAP.readable)))found.push('marker by an axis end');
    if(G.axisNameBoxes.some(b=>pointRect(m,b)-MARKER_R<GAP.readable))found.push('marker by an axis letter');
  });
  // An axis letter beside a point or its drop line would read with it, and none touches a line.
  const drops=G.lines.filter(l=>l.kind==='drop');
  if(G.axisNameBoxes.some(b=>G.lines.some(l=>segmentRectGap(l,b)<GAP.line)||besidePoint(b,points.map(p=>p.m),drops,null,MARKER_R,BESIDE_FIXED)))found.push('axis letter by a point');
  return found;
}
function measureClear(scene:CoordinateScene){
  // The markers are checked first: they need no labels, so most crowded draws are turned down without laying any out.
  if(markerProblems(scene).length)return false;
  const L=coordinateLayout(scene);
  return [0,1,2].every(axis=>numberedNearOrigin(L,axis))&&L.chips.every(c=>!c.crowded.length);
}
