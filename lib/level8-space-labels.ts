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
/** The guides a lesson draws: no zero-length guide, and no guide "across to the z-axis" for a point on the floor (it would run to the origin). */
export const lessonGuides=(q:Point3)=>projectionLines(q).filter(([a,b],i)=>(a.x!==b.x||a.y!==b.y||a.z!==b.z)&&!(i===3&&q.z===0));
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

/** How much worse touching something is than a misleading spot (side by side, or nearer another anchor). */
const TOUCH=50;
/** Two labels on one line with a small gap read as one number ("2 1" as 21), so they need a wider gap. */
const SIDE_BY_SIDE=10;
const sideBySide=(a:Rect,b:Rect)=>Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y)>4&&Math.max(a.x-(b.x+b.w),b.x-(a.x+a.w))<SIDE_BY_SIDE;
export const rectGap=(a:Rect,b:Rect)=>Math.hypot(Math.max(0,a.x-(b.x+b.w),b.x-(a.x+a.w)),Math.max(0,a.y-(b.y+b.h),b.y-(a.y+a.h)));
export const pointRect=(p:XY,r:Rect)=>Math.hypot(Math.max(r.x-p.x,0,p.x-(r.x+r.w)),Math.max(r.y-p.y,0,p.y-(r.y+r.h)));
const pointSegment=(p:XY,a:XY,b:XY)=>{const dx=b.x-a.x,dy=b.y-a.y,len=dx*dx+dy*dy,t=len?Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/len)):0;return Math.hypot(p.x-a.x-t*dx,p.y-a.y-t*dy);};
const cross=(a:XY,b:XY,c:XY)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
const segmentsCross=(a:XY,b:XY,c:XY,d:XY)=>cross(a,b,c)*cross(a,b,d)<0&&cross(c,d,a)*cross(c,d,b)<0;
/** Distance between a segment and a rectangle (0 when they touch or cross). */
export function segmentRectGap({a,b}:{a:XY;b:XY},r:Rect){
  const inside=(p:XY)=>p.x>=r.x&&p.x<=r.x+r.w&&p.y>=r.y&&p.y<=r.y+r.h;
  if(inside(a)||inside(b))return 0;
  const k=[{x:r.x,y:r.y},{x:r.x+r.w,y:r.y},{x:r.x+r.w,y:r.y+r.h},{x:r.x,y:r.y+r.h}];
  if(k.some((p,i)=>segmentsCross(a,b,p,k[(i+1)%4])))return 0;
  return Math.min(pointRect(a,r),pointRect(b,r),...k.map(p=>pointSegment(p,a,b)));
}
const unit=(v:XY)=>{const l=Math.hypot(v.x,v.y)||1;return {x:v.x/l,y:v.y/l};};
/** Convex hull (screen points), used to keep numbers out of a box's faces. */
function hull(points:XY[]){
  const ps=[...points].sort((a,b)=>a.x-b.x||a.y-b.y),half=(list:XY[])=>{const h:XY[]=[];for(const p of list){while(h.length>=2&&cross(h[h.length-2],h[h.length-1],p)<=0)h.pop();h.push(p);}h.pop();return h;};
  return ps.length<3?ps:[...half(ps),...half([...ps].reverse())];
}
const insidePolygon=(p:XY,poly:XY[])=>poly.length>2&&poly.every((a,i)=>cross(a,poly[(i+1)%poly.length],p)>=0);

/** Everything drawn in one view, in screen units. */
export function spaceScene(spec:Space8,placed:Point3|null,turn:number){
  const project=spaceProjector(turn),point=placed??spec.point,corners=spec.box?boxCorners(spec.box):[];
  const seg=(kind:Segment['kind'])=>([a,b]:[Point3,Point3]):Segment=>({a:project(a),b:project(b),kind});
  const marked=[...(point?[{point,label:placed?'P':spec.pointLabel??'P'}]:[]),...(spec.extraPoints??[])];
  const segments:Segment[]=[
    ...[0,1,2,3,4].flatMap(n=>[[{x:n,y:0,z:0},{x:n,y:4,z:0}],[{x:0,y:n,z:0},{x:4,y:n,z:0}]] as [Point3,Point3][]).map(seg('grid')),
    ...(['x','y','z'] as const).map(axis=>[at(axis,0),at(axis,4)] as [Point3,Point3]).map(seg('axis')),
    ...boxEdges(corners).map(seg('edge')),
    ...marked.flatMap(m=>lessonGuides(m.point)).map(seg('dashed')),
  ];
  return {project,point,corners,segments,marked,markers:marked.map(m=>project(m.point)),view:spaceViewBox(project)};
}
export type SpaceScene=ReturnType<typeof spaceScene>;

/**
 * Places every label of a lesson diagram: each marker's letter, the axis numbers 1–4 and "0".
 * A label goes at the nearest spot beside its anchor whose text box keeps clear of every line (axes, box edges and
 * dashed guides; the pale floor grid only where it can), every marker and tick dot, the axis
 * letters and the other labels, stays inside the picture, and is nearer its own anchor than any other, so a number
 * cannot be read as another tick's number and a marker's letter as another marker's. Numbers also stay out of a box's faces where they can.
 * Spots facing away from the floor (and, for "0", away from the floor's corner) are preferred, so the layout reads
 * the same way in every rotation. Labels with the fewest clear spots are placed first, so a roomy label never takes
 * a crowded one's only spot. A label with no clear spot takes the least-crowded one and lists what crowds it.
 */
export function layoutSpaceLabels(scene:SpaceScene){
  const {project,segments,markers,marked,view}=scene,o=project(at('x',0));
  const along=(axis:Axis)=>unit({x:project(at(axis,1)).x-o.x,y:project(at(axis,1)).y-o.y}),ux=along('x'),uy=along('y');
  const floor=ux.x+uy.x,side=Math.abs(floor)>.5?-Math.sign(floor):markers.length&&markers.reduce((t,m)=>t+m.x-o.x,0)<0?1:-1;
  const corner=unit({x:-ux.x-uy.x,y:-ux.y-uy.y});
  const tickDots=(['x','y','z'] as const).flatMap(axis=>[1,2,3,4].map(n=>project(at(axis,n))));
  const ticksAndOrigin=[o,...tickDots];
  // Axis letters are drawn at fixed places just past the end of each axis.
  const letters=(['x','y','z'] as const).map(axis=>{const p=project(at(axis,4.6));return textBox({x:p.x,y:p.y+(axis==='z'?-BASELINE:12-BASELINE)},axis);});
  const faces=scene.corners.length?hull(scene.corners.map(project)):[];
  const prefer={x:{x:-uy.x,y:-uy.y},y:{x:-ux.x,y:-ux.y},z:{x:side,y:0}};
  const wanted=[
    ...marked.map((m,i)=>({key:`m${i}`,anchor:markers[i],text:m.label,prefer:unit({x:markers[i].x-o.x||1,y:-1}),isNumber:false})),
    {key:'0',anchor:o,text:'0',prefer:corner.y<-.7?{x:-corner.x,y:-corner.y}:corner,isNumber:true},
    ...[1,2,3,4].flatMap(n=>(['x','y','z'] as const).map(axis=>({key:`${axis}${n}`,anchor:project(at(axis,n)),text:String(n),prefer:prefer[axis],isNumber:true}))),
  ];
  // Every candidate spot with what it would touch among the fixed parts of the picture.
  const candidates=wanted.map(({anchor,text,prefer,isNumber})=>{
    const list:{c:XY;box:Rect;cost:number;clash:number;crowded:string[]}[]=[];
    for(const radius of [8,9,10,11,12,13,15,18,21,25,29,33])for(let k=0;k<48;k++){
      const a=k*Math.PI/24,d={x:Math.cos(a),y:Math.sin(a)},c={x:anchor.x+radius*d.x,y:anchor.y+radius*d.y},box=textBox(c,text);
      let clash=0,tight=0;const crowded:string[]=[],near=(gap:number,kind:keyof typeof CLEARANCE.hard,what:string)=>{
        if(gap<CLEARANCE.hard[kind]){clash+=TOUCH+CLEARANCE.hard[kind]-gap;crowded.push(what);}else if(gap<CLEARANCE.roomy[kind])tight+=CLEARANCE.roomy[kind]-gap;};
      // The pale floor grid may pass behind a label's white halo, but a spot clear of it is preferred.
      for(const s of segments)if(s.kind==='grid')tight+=Math.max(0,1.5-segmentRectGap(s,box));else near(segmentRectGap(s,box),'line',s.kind);
      for(const m of markers)near(pointRect(m,box)-5,'marker','marker');
      for(const t of tickDots)near(pointRect(t,box)-2,'tick','tick dot');
      for(const r of letters){near(rectGap(r,box),'label','label');if(sideBySide(r,box)){clash+=6;crowded.push('axis letter beside it');}}
      near(Math.min(box.x-view.x,box.y-view.y,view.x+view.w-box.x-box.w,view.y+view.h-box.y-box.h),'frame','edge of picture');
      // A number must not read as another tick's number (it is clearly nearer its own tick, ideally much nearer);
      // a marker's letter must not read as another marker's. Markers themselves are kept at a distance above.
      // Touching something weighs more, so in a crowded corner a label still never touches a line, marker or label.
      const own=Math.hypot(c.x-anchor.x,c.y-anchor.y),other=Math.min(...(isNumber?ticksAndOrigin:markers).filter(p=>Math.hypot(p.x-anchor.x,p.y-anchor.y)>.5).map(p=>Math.hypot(c.x-p.x,c.y-p.y)));
      if(own>other*.95){clash+=(own-other*.95+2)/3;crowded.push('another anchor');}else if(own>other*.7)tight+=(own-other*.7)/2;
      list.push({c,box,clash,crowded,cost:30*tight+(isNumber&&insidePolygon(c,faces)?40:0)+radius+6*(1-(d.x*prefer.x+d.y*prefer.y))});
    }
    return list;
  });
  const order=wanted.map((_,i)=>i).sort((i,j)=>candidates[i].filter(c=>!c.clash).length-candidates[j].filter(c=>!c.clash).length||i-j);
  type Candidate=(typeof candidates)[number][number];
  const placed=new Map<string,{spot:Candidate;label:PlacedLabel}>();
  /** A candidate's cost with the other labels where they are now, and what it would touch. */
  const score=(i:number,spot:Candidate)=>{
    const {key,anchor,text}=wanted[i];let total=spot.clash,roomCost=spot.cost;const crowded=[...spot.crowded];
    for(const [otherKey,{label:other}] of placed){
      if(otherKey===key)continue;
      const g=rectGap(other.box,spot.box);
      if(g<CLEARANCE.hard.label){total+=TOUCH+CLEARANCE.hard.label-g;crowded.push('label');}
      else if(sideBySide(other.box,spot.box)){total+=6;crowded.push('label beside it');}
      else if(g<CLEARANCE.roomy.label)roomCost+=30*(CLEARANCE.roomy.label-g);
    }
    return {cost:total*1000+roomCost,label:{text,x:spot.c.x,y:spot.c.y,box:spot.box,anchor,crowded}};
  };
  const settle=(i:number)=>{
    let best=placed.get(wanted[i].key)?.spot,bestCost=best?score(i,best).cost:Infinity;
    for(const spot of candidates[i]){const {cost}=score(i,spot);if(cost<bestCost-1e-9){bestCost=cost;best=spot;}}
    const changed=best!==placed.get(wanted[i].key)?.spot;placed.set(wanted[i].key,{spot:best!,label:score(i,best!).label});return changed;
  };
  for(const i of order)settle(i);
  // A later label can leave an earlier one a better spot, so every label is settled again until none moves.
  for(let pass=0;pass<6&&order.map(settle).some(Boolean);pass++);
  // What crowds each label is measured once every label has its final spot.
  for(const i of order)placed.set(wanted[i].key,{spot:placed.get(wanted[i].key)!.spot,label:score(i,placed.get(wanted[i].key)!.spot).label});
  const get=(key:string)=>placed.get(key)!.label;
  return {
    pointLabels:marked.map((_,i)=>get(`m${i}`)),origin:get('0'),letters,all:[...placed.values()].map(p=>p.label),
    ticks:{x:[1,2,3,4].map(n=>get(`x${n}`)),y:[1,2,3,4].map(n=>get(`y${n}`)),z:[1,2,3,4].map(n=>get(`z${n}`))},
  };
}
