import type {Point3,Space8} from '@/data/assessments/revisions/level8StarpathFiveForms';

/**
 * Geometry and label layout for the Level 8 rotatable 3D axes (Starpath lessons, `clearLabels`).
 * Kept free of React so a test can lay out every lesson diagram in every rotation and check that no
 * label box touches a drawn line, a marker or another label.
 */
export type XY={x:number;y:number};
export type Rect={x:number;y:number;w:number;h:number};
export type Segment={a:XY;b:XY;kind:'axis'|'edge'|'dashed'|'grid'};
/** `crowded` lists what the chosen spot is too close to; it is empty when the label sits clear. */
export type PlacedLabel={text:string;x:number;y:number;box:Rect;anchor:XY;crowded:string[]};
type Axis='x'|'y'|'z';

const SCALE=29;
/** Screen position of a point after `turn` quarter turns of the view. */
export function spaceProjector(turn:number){
  const angle=Math.PI/4+turn*Math.PI/2;
  return (p:Point3):XY=>({x:210+SCALE*(p.x*Math.cos(angle)-p.y*Math.sin(angle)),y:245+SCALE*.4*(p.x*Math.sin(angle)+p.y*Math.cos(angle))-SCALE*p.z});
}
/** The drawing's viewBox: the 0–4 cube with a margin for the numbers and axis letters. */
export function spaceViewBox(project:(p:Point3)=>XY):Rect{
  const extent=Array.from({length:8},(_,i)=>project({x:i&1?4:0,y:i&2?4:0,z:i&4?4:0})),xs=extent.map(p=>p.x),ys=extent.map(p=>p.y);
  return {x:Math.min(...xs)-30,y:Math.min(...ys)-38,w:Math.max(...xs)-Math.min(...xs)+60,h:Math.max(...ys)-Math.min(...ys)+68};
}
const at=(axis:Axis,n:number):Point3=>({x:0,y:0,z:0,[axis]:n});
/** A marker's dashed guides: down to the floor, along the floor to the x- and y-axes, and across to the z-axis. */
export const projectionLines=(q:Point3):[Point3,Point3][]=>[[q,{...q,z:0}],[{...q,z:0},{x:q.x,y:0,z:0}],[{...q,z:0},{x:0,y:q.y,z:0}],[q,{x:0,y:0,z:q.z}]];
/**
 * The guides a lesson draws: no zero-length guide, no guide "across to the z-axis" for a point on the floor (it would run
 * to the origin), and no floor guide for a point above an axis (it would run along the other axis to the origin).
 */
export const lessonGuides=(q:Point3)=>projectionLines(q).filter(([a,b],i)=>(a.x!==b.x||a.y!==b.y||a.z!==b.z)&&!(i===3&&q.z===0)&&!(i===1&&q.x===0)&&!(i===2&&q.y===0));
export const boxCorners=(box:NonNullable<Space8['box']>)=>Array.from({length:8},(_,i)=>({x:i&1?box.max.x:box.min.x,y:i&2?box.max.y:box.min.y,z:i&4?box.max.z:box.min.z}));
export const boxEdges=(corners:Point3[])=>corners.flatMap((c,i)=>[1,2,4].filter(bit=>!(i&bit)).map(bit=>[c,corners[i|bit]] as [Point3,Point3]));

// Text boxes for the 13 px bold labels: digits are about 8 px wide and 9.5 px tall; the box adds a hair of room.
const CHAR_W=8.2,TEXT_H=12;
export const textBox=(c:XY,text:string):Rect=>{const w=text.length*CHAR_W+3;return {x:c.x-w/2,y:c.y-TEXT_H/2,w,h:TEXT_H};};
/** Baseline offset that centres 13 px digits on a label's centre. */
export const BASELINE=4.5;
// Clearances in drawing units (the drawing shows at roughly 1.6× on an iPad). A label must keep at least the `hard`
// gap (it never touches anything); spots with the `roomy` gap are preferred.
export const CLEARANCE={hard:{line:1.5,marker:1.5,tick:1,label:2,frame:0},roomy:{line:3.5,marker:6,tick:2,label:3.5,frame:2}};

/** Two labels on one line with a small gap read as one number ("2 1" as 21), so they need a wider gap. */
const SIDE_BY_SIDE=10;
const sideBySide=(a:Rect,b:Rect)=>Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y)>4&&Math.max(a.x-(b.x+b.w),b.x-(a.x+a.w))<SIDE_BY_SIDE;
export const rectGap=(a:Rect,b:Rect)=>Math.hypot(Math.max(0,a.x-(b.x+b.w),b.x-(a.x+a.w)),Math.max(0,a.y-(b.y+b.h),b.y-(a.y+a.h)));
export const pointRect=(p:XY,r:Rect)=>Math.hypot(Math.max(r.x-p.x,0,p.x-(r.x+r.w)),Math.max(r.y-p.y,0,p.y-(r.y+r.h)));
export const pointSegment=(p:XY,a:XY,b:XY)=>{const dx=b.x-a.x,dy=b.y-a.y,len=dx*dx+dy*dy,t=len?Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/len)):0;return Math.hypot(p.x-a.x-t*dx,p.y-a.y-t*dy);};
const cross=(a:XY,b:XY,c:XY)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
const segmentsCross=(a:XY,b:XY,c:XY,d:XY)=>cross(a,b,c)*cross(a,b,d)<0&&cross(c,d,a)*cross(c,d,b)<0;
/** True when the straight path from a point to its label's centre crosses an axis: the label would read as the far side's. */
export const acrossAxis=(own:XY,c:XY,axes:{a:XY;b:XY}[])=>axes.some(g=>segmentsCross(own,c,g.a,g.b));
/** Distance between a segment and a rectangle (0 when they touch or cross). */
export function segmentRectGap({a,b}:{a:XY;b:XY},r:Rect){
  const inside=(p:XY)=>p.x>=r.x&&p.x<=r.x+r.w&&p.y>=r.y&&p.y<=r.y+r.h;
  if(inside(a)||inside(b))return 0;
  const k=[{x:r.x,y:r.y},{x:r.x+r.w,y:r.y},{x:r.x+r.w,y:r.y+r.h},{x:r.x,y:r.y+r.h}];
  if(k.some((p,i)=>segmentsCross(a,b,p,k[(i+1)%4])))return 0;
  return Math.min(pointRect(a,r),pointRect(b,r),...k.map(p=>pointSegment(p,a,b)));
}
const unit=(v:XY)=>{const l=Math.hypot(v.x,v.y)||1;return {x:v.x/l,y:v.y/l};};

/** Everything drawn in one view, in screen units. */
export function spaceScene(spec:Space8,placed:Point3|null,turn:number){
  const project=spaceProjector(turn),point=placed??spec.point,corners=spec.box?boxCorners(spec.box):[];
  const seg=(kind:Segment['kind'])=>([a,b]:[Point3,Point3]):Segment=>({a:project(a),b:project(b),kind});
  const marked=[...(point?[{point,label:placed?'P':spec.pointLabel??'P'}]:[]),...(spec.extraPoints??[])];
  // A marker at a corner of the box needs no dashed guides: the box's own edges already lead to the axes.
  const guides=marked.map(m=>corners.some(c=>c.x===m.point.x&&c.y===m.point.y&&c.z===m.point.z)?[]:lessonGuides(m.point));
  const segments:Segment[]=[
    ...[0,1,2,3,4].flatMap(n=>[[{x:n,y:0,z:0},{x:n,y:4,z:0}],[{x:0,y:n,z:0},{x:4,y:n,z:0}]] as [Point3,Point3][]).map(seg('grid')),
    ...(['x','y','z'] as const).map(axis=>[at(axis,0),at(axis,4)] as [Point3,Point3]).map(seg('axis')),
    ...boxEdges(corners).map(seg('edge')),
    ...guides.flat().map(seg('dashed')),
  ];
  return {project,point,corners,segments,marked,guides,markers:marked.map(m=>project(m.point)),view:spaceViewBox(project)};
}
export type SpaceScene=ReturnType<typeof spaceScene>;

/** Room kept above the highest thing drawn when the picture drops its empty top band. */
const TOP_MARGIN=12;
/**
 * The viewBox a view is drawn in: `view` with the empty band at the top cut away. The box is fitted to the whole 0–4
 * cube, but its top far corners are drawn only for a box, so a single point leaves a band of nothing above the z-axis
 * that pushed the quiz's Next button off an iPad screen (Level 8 Starpath Week 7). Only the top moves; the labels are
 * laid out (and checked) against the full `view`, so nothing they measure changes.
 */
export function drawnSpaceView(scene:SpaceScene,layout:ReturnType<typeof layoutSpaceLabels>|null):Rect{
  const {view,segments,markers,project}=scene;
  const tops=[...segments.flatMap(g=>[g.a.y,g.b.y]),
    // Without a layout a point's letter sits 8 units above it and the z letter just past the axis end.
    ...(layout?[...layout.letters,...layout.all.map(l=>l.box)].map(b=>b.y):[...markers.map(m=>m.y-8-TEXT_H),project(at('z',4.6)).y-TEXT_H])];
  const top=Math.max(view.y,Math.min(...tops)-TOP_MARGIN);
  return {...view,y:top,h:view.h-(top-view.y)};
}


/** A number closer than this to a point's marker or beside its drop line could be read as that point's coordinate. */
export const BESIDE=10;
/** The same gap in the fixed coordinate view, whose numbers are larger. */
export const BESIDE_FIXED=12;
/** The least gap between a marker's letter and an axis letter. */
export const LETTER_GAP=12;
/** Where a number goes: `radius` across its axis on `side`, and `shift` back along the axis towards the origin. */
type NumberSpot={side:1|-1;radius:number;shift:number};
const RADII=[13,15,17],SHIFTS=[0,4,7,-4];

/**
 * True when a label's box is within `gap` of a marker or beside a drop line, except a marker standing on, or a drop line
 * ending at, the number's own tick (that point's coordinate is this number).
 */
export function besidePoint(box:Rect,markers:XY[],drops:{a:XY;b:XY}[],ownTick:XY|null,markerRadius=5,gap=BESIDE){
  if(markers.some(m=>pointRect(m,box)-markerRadius<gap&&!(ownTick&&Math.hypot(m.x-ownTick.x,m.y-ownTick.y)<.5)))return true;
  return drops.some(d=>{
    if(ownTick&&Math.hypot(d.b.x-ownTick.x,d.b.y-ownTick.y)<.5)return false;
    const top=Math.min(d.a.y,d.b.y),bottom=Math.max(d.a.y,d.b.y),x=d.a.x;
    return box.y<bottom+gap&&box.y+box.h>top-gap&&Math.max(box.x-x,x-box.x-box.w)<gap;
  });
}

/**
 * Places every label of a lesson diagram: the axis letters, the axis numbers, "0" and each marker's letter.
 * Numbers follow a rule rather than a free search: each sits a short way across its axis from its tick (13–17 units,
 * with at most a small shift along the axis), so it is always far nearer its own tick than any other. An axis whose two
 * neighbours lie on one side of it (in the front view, the x- and y-axes) takes all four numbers on the other, empty
 * side. The axis between them (in the front view, the z-axis, which runs up through the floor and any box) is numbered
 * at 2 and 4 only, on whichever side lets both keep clear of every line, marker, tick dot and label without sitting
 * beside a point's marker or drop line. Marker letters are then placed at the nearest clear spot beside their marker.
 * Anything a label could not keep clear of is listed in its `crowded`.
 */
export function layoutSpaceLabels(scene:SpaceScene){
  const {project,segments,markers,marked,view}=scene,o=project(at('x',0));
  const along=(axis:Axis)=>unit({x:project(at(axis,1)).x-o.x,y:project(at(axis,1)).y-o.y});
  const dir={x:along('x'),y:along('y'),z:along('z')},across=(u:XY)=>({x:-u.y,y:u.x});
  /** The side (across the axis) both other axes lie on, or 0 when they lie on opposite sides. */
  const neighbourSide=(axis:Axis)=>{const n=across(dir[axis]),[a,b]=(['x','y','z'] as const).filter(o=>o!==axis).map(o=>Math.sign(n.x*dir[o].x+n.y*dir[o].y));return a===b?a:0;};
  const tickDots=(['x','y','z'] as const).flatMap(axis=>[1,2,3,4].map(n=>project(at(axis,n))));
  const ticksAndOrigin=[o,...tickDots];
  const lines=segments.filter(g=>g.kind!=='grid'),axes=segments.filter(g=>g.kind==='axis'),drops=segments.filter(g=>g.kind==='dashed'&&Math.abs(g.a.x-g.b.x)<.01&&g.a.y<g.b.y-.5);
  const placed:PlacedLabel[]=[],letters:Rect[]=[];let crowdedLetters=0;
  /** What a label at `box` would touch or sit beside; `own` is the anchor it labels, `isNumber` for the axis numbers. */
  const problems=(box:Rect,c:XY,own:XY,isNumber:boolean,others:Rect[])=>{
    const found:string[]=[];
    for(const g of lines)if(segmentRectGap(g,box)<CLEARANCE.hard.line)found.push(g.kind);
    if(markers.some(m=>pointRect(m,box)-5<CLEARANCE.hard.marker))found.push('marker');
    // A marker's letter keeps well apart from the axis letters, so the two never read as one label ("P z").
    if(!isNumber&&letters.some(r=>rectGap(r,box)<LETTER_GAP))found.push('axis letter');
    if(tickDots.some(t=>pointRect(t,box)-2<CLEARANCE.hard.tick))found.push('tick dot');
    if([...letters,...others].some(r=>rectGap(r,box)<CLEARANCE.hard.label))found.push('label');
    if(Math.min(box.x-view.x,box.y-view.y,view.x+view.w-box.x-box.w,view.y+view.h-box.y-box.h)<CLEARANCE.hard.frame)found.push('edge of picture');
    const anchors=isNumber?ticksAndOrigin:markers,ownGap=Math.hypot(c.x-own.x,c.y-own.y);
    if(anchors.some(p=>Math.hypot(p.x-own.x,p.y-own.y)>.5&&Math.hypot(c.x-p.x,c.y-p.y)*.8<=ownGap))found.push('another anchor');
    if(isNumber&&besidePoint(box,markers,drops,own))found.push('beside a point');
    if(!isNumber&&acrossAxis(own,c,axes))found.push('across an axis');
    if(others.some(r=>sideBySide(r,box)))found.push('label beside it');
    return found;
  };
  const spots=(anchor:XY,u:XY,{side,radius,shift}:NumberSpot)=>{const n=across(u);return {x:anchor.x+side*radius*n.x-shift*u.x,y:anchor.y+side*radius*n.y-shift*u.y};};
  /**
   * Lays out one axis's numbers, all on one side of it. Each number takes the first offset from the short list at which it
   * clears everything (or, failing that, the least crowded one), so the numbers line up unless a box edge or guide is in the way.
   */
  const placeAxis=(axis:Axis)=>{
    const u=dir[axis],taken=neighbourSide(axis),outer=taken!==0,sides:(1|-1)[]=outer?[taken>0?-1:1]:[1,-1];
    let best:PlacedLabel[]=[],bestCount=Infinity;
    for(const side of sides){
      const labels:PlacedLabel[]=[];
      for(const k of outer?[1,2,3,4]:[2,4]){
        const anchor=project(at(axis,k));let pick:PlacedLabel|null=null;
        for(const shift of SHIFTS)for(const radius of RADII){
          if(pick&&!pick.crowded.length)break;
          const c=spots(anchor,u,{side,radius,shift}),box=textBox(c,String(k)),crowded=problems(box,c,anchor,true,[...placed,...labels].map(l=>l.box));
          if(!pick||crowded.length<pick.crowded.length)pick={text:String(k),x:c.x,y:c.y,box,anchor,crowded};
        }
        labels.push(pick!);
      }
      const count=labels.reduce((t,l)=>t+l.crowded.length,0);
      if(count<bestCount){best=labels;bestCount=count;}
      if(!count)break;
    }
    placed.push(...best);
    return best;
  };
  // Axis letters sit past the end of each axis, where no line runs: one unit past it, or a little nearer, further or to
  // one side if a dashed line or marker is there. "z" sits above the axis and any box top it would cross.
  const zTop=project(at('z',5)),topLine=Math.min(zTop.y,...lines.filter(g=>Math.min(g.a.x,g.b.x)<zTop.x+12&&Math.max(g.a.x,g.b.x)>zTop.x-12).map(g=>Math.min(g.a.y,g.b.y)-12));
  for(const axis of ['x','y','z'] as const){
    const n=across(dir[axis]),spots=axis==='z'?[0,-14,-28].flatMap(up=>[0,-16,16].map(dx=>({x:zTop.x+dx,y:topLine+up})))
      :[5,4.6,5.4,5.8].flatMap(k=>[0,12,-12].map(off=>{const c=project(at(axis,k));return {x:c.x+off*n.x,y:c.y+off*n.y};}));
    // A letter beside a marker or its drop line would read with it ("P y"), so it keeps as far from them as from a marker's letter.
    const clear=spots.map(c=>textBox(c,axis)).find(box=>!besidePoint(box,markers,drops,null,5,LETTER_GAP)&&!problems(box,{x:box.x+box.w/2,y:box.y+box.h/2},o,false,letters).filter(p=>p!=='another anchor').length);
    if(!clear)crowdedLetters++;
    letters.push(clear??textBox(spots[0],axis));
  }
  // Outer axes first (their spot is fixed), then the axis between them.
  const ticks={} as Record<Axis,PlacedLabel[]>;
  for(const axis of (['x','y','z'] as Axis[]).sort((a,b)=>Number(!neighbourSide(a))-Number(!neighbourSide(b))))ticks[axis]=placeAxis(axis);
  // "0" sits in the empty corner outside the floor, opposite the floor's diagonal.
  const corner=unit({x:-dir.x.x-dir.y.x,y:-dir.x.y-dir.y.y});
  let origin:PlacedLabel|null=null;
  for(const radius of RADII){
    const c={x:o.x+radius*corner.x,y:o.y+radius*corner.y},box=textBox(c,'0'),crowded=problems(box,c,o,true,placed.map(p=>p.box));
    if(!origin||crowded.length<origin.crowded.length)origin={text:'0',x:c.x,y:c.y,box,anchor:o,crowded};
    if(!crowded.length)break;
  }
  placed.push(origin!);
  // Each marker's letter: the nearest clear spot beside it, preferring above and away from the z-axis.
  const pointLabels=marked.map((m,i)=>{
    const anchor=markers[i],prefer=unit({x:anchor.x-o.x||1,y:-1});let best:PlacedLabel|null=null,bestCost=Infinity;
    for(const radius of [9,10,11,12,13,15,18,21,25])for(let k=0;k<48;k++){
      const a=k*Math.PI/24,d={x:Math.cos(a),y:Math.sin(a)},c={x:anchor.x+radius*d.x,y:anchor.y+radius*d.y},box=textBox(c,m.label);
      // A letter keeps a wider gap from the numbers and axis letters, so "P" and "y" never read as one label.
      const crowded=problems(box,c,anchor,false,placed.map(p=>p.box)),apart=[...letters,...placed.map(p=>p.box)].some(r=>rectGap(r,box)<CLEARANCE.roomy.label+2);
      const cost=crowded.length*1000+(apart?200:0)+radius+6*(1-(d.x*prefer.x+d.y*prefer.y));
      if(cost<bestCost){bestCost=cost;best={text:m.label,x:c.x,y:c.y,box,anchor,crowded:apart?[...crowded,'near another label']:crowded};}
    }
    placed.push(best!);
    return best!;
  });
  return {pointLabels,origin:origin!,letters,crowdedLetters,all:placed,ticks};
}

/**
 * In the front view (turn 2) the origin is the corner nearest the viewer: the x- and y-axes run away from it along the
 * front of the floor, so every point, box and dashed line sits behind them and their numbers have an empty side.
 */
export const FRONT_VIEW=2;
const crowding=(spec:Space8,turn:number)=>{const layout=layoutSpaceLabels(spaceScene(spec,null,turn));return layout.all.reduce((t,l)=>t+l.crowded.length,layout.crowdedLetters)+(markersClear(spec,turn)?0:1);};
/**
 * The quarter turns a lesson diagram offers, first shown first: the front view, and for a rotation lesson (`rotate`)
 * also the quarter turn, left or right, whose labels lie clearer (right on a tie).
 */
export function lessonViews(spec:Space8){
  if(!spec.rotate)return [FRONT_VIEW];
  return [FRONT_VIEW,crowding(spec,FRONT_VIEW-1)<crowding(spec,FRONT_VIEW+1)?FRONT_VIEW-1:FRONT_VIEW+1];
}

/**
 * True when, in the front view (or another `turn`), every marker keeps clear of the lines that do not end at it (another
 * point's dashed guides, a box edge, an axis) and of the other markers, so no point looks as if it sits on an axis or
 * on another point's guide.
 */
export function markersClear(spec:Space8,turn=FRONT_VIEW){
  const {segments,markers}=spaceScene(spec,null,turn),at=(p:XY,m:XY)=>Math.hypot(p.x-m.x,p.y-m.y)<.5;
  return markers.every((m,i)=>markers.every((n,j)=>i===j||Math.hypot(m.x-n.x,m.y-n.y)>=16)&&segments.every(g=>g.kind==='grid'||at(g.a,m)||at(g.b,m)||pointSegment(m,g.a,g.b)>=6.5));
}
/** True when the front view's markers keep clear of other lines (`markersClear`) and every label finds a clear spot. */
export const frontViewClear=(spec:Space8)=>markersClear(spec)&&crowding(spec,FRONT_VIEW)===0;
