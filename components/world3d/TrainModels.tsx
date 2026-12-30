"use client";
import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import { TRAIN_WORLD_SCALE } from "@/lib/world3d/world-scale";
import { trainDesign } from '@/lib/world3d/train-catalogue';
import { Box, Ball, Pole } from './DetailedScenery';
const dark='#253640',glass='#9bdde9',brass='#dcb968';
function Drum({p,r,h,c,axis='y'}:{p:[number,number,number];r:number;h:number;c:string;axis?:'x'|'y'|'z'}){return <mesh position={p} rotation={axis==='x'?[0,0,Math.PI/2]:axis==='z'?[Math.PI/2,0,0]:[0,0,0]} castShadow><cylinderGeometry args={[r,r,h,20]}/><meshStandardMaterial color={c} roughness={.4} metalness={.3}/></mesh>;}
function Wheels(){return <group>{[-1,1].flatMap(side=>[-.48,.43].map(z=><group key={`${side}:${z}`}><Drum p={[side*.3,.18,z]} r={.18} h={.095} c={dark} axis="x"/><Drum p={[side*.355,.18,z]} r={.075} h={.012} c={brass} axis="x"/>{[0,1,2].map(i=><Box key={i} p={[side*.365,.18,z]} s={[.014,.27,.023]} r={[i*Math.PI/3,0,0]} c="#7c8b91"/>)}</group>))}<Box p={[0,.28,0]} s={[.64,.12,1.42]} c={dark}/>{[-.78,.78].map(z=><Box key={z} p={[0,.25,z]} s={[.14,.075,.22]} c="#647681"/>)}</group>;}
function Windows({z=0,count=3}:{z?:number;count?:number}){return <group>{[-1,1].flatMap(side=>Array.from({length:count},(_,i)=><group key={`${side}:${i}`}><Box p={[side*.345,.74,z+(i-(count-1)/2)*.29]} s={[.024,.28,.23]} c={brass}/><Box p={[side*.36,.75,z+(i-(count-1)/2)*.29]} s={[.012,.22,.18]} c={glass}/></group>))}</group>;}
function Lamp({p,c='#ffe7a6'}:{p:[number,number,number];c?:string}){return <group position={p}><Drum p={[0,0,0]} r={.105} h={.09} c={brass} axis="z"/><Ball p={[0,0,.055]} s={[.075,.075,.025]} c={c}/></group>;}
function Crystal({p,c,h=.45}:{p:[number,number,number];c:string;h?:number}){return <mesh position={p} castShadow><octahedronGeometry args={[h,0]}/><meshStandardMaterial color={c} metalness={.35} roughness={.23}/></mesh>;}
const red='#b8322e',iron='#2b2f33',smokeGrey='#e8ecee';
function Cone({p,r1,r2,h,c}:{p:[number,number,number];r1:number;r2:number;h:number;c:string}){return <mesh position={p} castShadow><cylinderGeometry args={[r2,r1,h,20]}/><meshStandardMaterial color={c} roughness={.4} metalness={.35}/></mesh>;}
function DriveWheel({x,z}:{x:number;z:number}){return <group><Drum p={[x,.2,z]} r={.2} h={.07} c={red} axis="x"/><Drum p={[x+Math.sign(x)*.002,.2,z]} r={.205} h={.05} c={iron} axis="x"/><Drum p={[x+Math.sign(x)*.04,.2,z]} r={.05} h={.02} c={brass} axis="x"/>{[0,1,2,3].map(i=><Box key={i} p={[x+Math.sign(x)*.03,.2,z]} s={[.012,.34,.025]} r={[i*Math.PI/4,0,0]} c={red}/>)}</group>;}
/** Puffs drift up from the chimney and fade, then start again. */
function Smoke({p}:{p:[number,number,number]}){
 const puffs=useRef<Group>(null);
 useFrame(({clock})=>{const group=puffs.current;if(!group)return;group.children.forEach((puff,i)=>{const t=(clock.elapsedTime*.55+i/3)%1;puff.position.set(0,t*.9,-t*.35);puff.scale.setScalar(.08+t*.2);});});
 return <group ref={puffs} position={p}>{[0,1,2].map(i=><mesh key={i} position={[0,i*.3,-i*.12]} scale={.08+i*.07}><sphereGeometry args={[1,10,8]}/><meshStandardMaterial color={smokeGrey} roughness={1} transparent opacity={.55}/></mesh>)}</group>;
}
/** The free starter train: a little tank engine with a red-wheeled chassis, brass domes, a cab with a curved roof and coal bunker, cowcatcher and chimney smoke. Faces +Z. */
function SteamEngine({colour,trim}:{colour:string;trim:string}){
 return <group>
  <Box p={[0,.33,0]} s={[.62,.07,1.5]} c={iron}/>{[-1,1].map(side=><Box key={side} p={[side*.32,.33,0]} s={[.04,.09,1.52]} c={red}/>)}
  {[-1,1].flatMap(side=>[-.42,-.02,.38].map(z=><DriveWheel key={`${side}:${z}`} x={side*.31} z={z}/>))}
  {[-1,1].map(side=><group key={side}><Pole a={[side*.37,.2,-.42]} b={[side*.37,.2,.38]} radius={.018} c="#c9ced1"/><Drum p={[side*.25,.27,.6]} r={.085} h={.24} c={colour} axis="z"/><Drum p={[side*.25,.27,.6]} r={.09} h={.03} c={brass} axis="z"/></group>)}
  <Drum p={[0,.62,.16]} r={.25} h={.72} c={colour} axis="z"/>
  {[-.12,.16,.44].map(z=><Drum key={z} p={[0,.62,z]} r={.258} h={.035} c={trim} axis="z"/>)}
  <Drum p={[0,.62,.59]} r={.262} h={.16} c={iron} axis="z"/><Drum p={[0,.62,.675]} r={.2} h={.02} c="#3a4045" axis="z"/><Ball p={[0,.62,.69]} s={[.035,.035,.02]} c={brass}/>
  <Cone p={[0,.98,.56]} r1={.075} r2={.11} h={.3} c={iron}/><Drum p={[0,1.14,.56]} r={.12} h={.04} c={trim}/>
  <Ball p={[0,.88,.2]} s={[.12,.11,.12]} c={brass}/><Drum p={[0,.85,.2]} r={.12} h={.06} c={brass}/>
  <Ball p={[0,.87,-.02]} s={[.08,.07,.08]} c={colour}/>
  <Box p={[0,.47,.22]} s={[.6,.24,.6]} c={colour}/>{[-1,1].map(side=><Box key={side} p={[side*.302,.47,.22]} s={[.008,.16,.5]} c={trim}/>)}
  <Box p={[0,.68,-.4]} s={[.66,.64,.46]} c={colour}/>
  {[-1,1].map(side=><group key={side}><Box p={[side*.333,.78,-.4]} s={[.01,.26,.26]} c={trim}/><Box p={[side*.336,.78,-.4]} s={[.008,.2,.2]} c={glass}/></group>)}
  {[-.16,.16].map(x=><group key={x}><Drum p={[x,.84,-.168]} r={.07} h={.012} c={trim} axis="z"/><Drum p={[x,.84,-.165]} r={.056} h={.012} c={glass} axis="z"/></group>)}
  <mesh position={[0,.46,-.4]} rotation={[Math.PI/2,0,0]} castShadow><cylinderGeometry args={[.6,.6,.58,24,1,false,Math.PI-.67,1.34]}/><meshStandardMaterial color={trim} roughness={.5} side={2}/></mesh>
  <Box p={[0,.48,-.7]} s={[.6,.3,.16]} c={colour}/><Box p={[0,.65,-.7]} s={[.5,.06,.12]} c="#1c1f22"/>
  <Pole a={[0,.98,-.15]} b={[0,1.1,-.15]} radius={.015} c={brass}/>
  {[-1,1].map(side=><Pole key={side} a={[side*.3,.45,-.62]} b={[side*.3,.85,-.62]} radius={.012} c={brass}/>)}
  <Box p={[0,.36,.76]} s={[.66,.1,.06]} c={red}/>{[-.22,.22].map(x=><group key={x}><Drum p={[x,.36,.81]} r={.035} h={.06} c={iron} axis="z"/><Drum p={[x,.36,.845]} r={.05} h={.012} c="#9aa3a8" axis="z"/></group>)}
  {[-.21,-.07,.07,.21].map(x=><Box key={x} p={[x,.2,.84]} s={[.05,.2,.03]} r={[-.6,0,x*-.9]} c={red}/>)}
  <Lamp p={[0,.92,.66]}/>
  <Smoke p={[0,1.2,.56]}/>
 </group>;
}
/** Each unit faces +Z. Carriages share the same rail gauge and independent route positions. */
export function TrainUnit({asset,car=0}:{asset:string;car?:number}){
 const design=trainDesign(asset);const style=design?.style??'steam',colour=design?.colour??'#347367',trim=design?.trim??brass;
 const carriage=car>0;
 if(style==='steam'&&!carriage)return <group scale={TRAIN_WORLD_SCALE}><SteamEngine colour={colour} trim={trim}/></group>;
 return <group scale={TRAIN_WORLD_SCALE}><Wheels/>
  {carriage? <group>
   {style==='freight'?<group><Box p={[0,.46,0]} s={[.72,.28,1.25]} c={car===1?'#895d3d':'#52717c'}/>{car===1?[-.21,0,.21].map(x=><Drum key={x} p={[x,.68,0]} r={.13} h={1.1} c="#b58b53" axis="z"/>):<group><Box p={[0,.75,0]} s={[.65,.55,1.15]} c="#617e87"/>{[-.46,-.23,0,.23,.46].map(z=><Box key={z} p={[0,.75,z]} s={[.68,.56,.024]} c={trim}/>)}</group>}</group>:
   <group><Box p={[0,.61,0]} s={[.68,.58,1.3]} c={colour}/><Windows/><Box p={[0,.98,0]} s={[.77,.12,1.4]} c={trim}/>{style==='space'?<Ball p={[0,1.11,0]} s={[.28,.23,.36]} c={glass}/>:style==='pattern'?[-.4,0,.4].map(z=><Crystal key={z} p={[0,1.17,z]} h={.22} c={trim}/>):style==='number'?<Box p={[0,1.18,0]} s={[.4,.4,.4]} r={[0,.6,0]} c={trim}/>:style==='measurement'?<group>{[-.4,0,.4].map(z=><Pole key={z} a={[-.3,1.08,z]} b={[.3,1.08,z]} radius={.028} c={brass}/>)}</group>:style==='statistics'?<group>{[.2,.35,.5].map((h,i)=><Box key={h} p={[(i-1)*.2,1+h/2,0]} s={[.12,h,.25]} c={trim}/>)}</group>:style==='chance'?<group><Box p={[0,1.23,0]} s={[.4,.4,.4]} r={[0,.25,0]} c="#f8e9cd"/>{[-.1,.1].map(x=><Ball key={x} p={[x,1.24,.21]} s={[.035,.035,.018]} c={colour}/>)}</group>:null}</group>}
  </group>:<group>
   {['steam','measurement','chance'].includes(style)?<group>
    <Drum p={[0,.59,.19]} r={.27} h={.86} c={colour} axis="z"/>{[-.12,.25,.52].map(z=><Drum key={z} p={[0,.59,z]} r={.279} h={.045} c={trim} axis="z"/>)}
    <Box p={[0,.66,-.45]} s={[.69,.65,.48]} c={colour}/><Windows z={-.45} count={1}/><Box p={[0,1.03,-.45]} s={[.82,.095,.66]} c={trim}/>
    <Drum p={[0,1,.4]} r={.095} h={.39} c={dark}/><Drum p={[0,1.21,.4]} r={.14} h={.08} c={trim}/><Drum p={[0,.91,.02]} r={.11} h={.16} c={trim}/>
    {[-1,1].map(side=><Pole key={side} a={[side*.38,.24,-.48]} b={[side*.38,.24,.43]} radius={.025} c={trim}/>)}
    {style==='measurement'?<group>{[-1,1].map(side=><group key={side}><Drum p={[side*.29,.6,.05]} r={.2} h={.04} c={brass} axis="x"/>{[0,1,2,3].map(i=><Box key={i} p={[side*.32,.6,.05]} s={[.025,.33,.045]} r={[i*Math.PI/4,0,0]} c="#694629"/>)}</group>)}</group>:style==='chance'?<group><Ball p={[0,1.07,-.45]} s={[.39,.23,.3]} c={colour}/>{[-.3,.3].map(x=><Lamp key={x} p={[x,.76,.57]} c={trim}/>)}</group>:null}
   </group>:style==='express'||style==='space'?<group>
    <Box p={[0,.59,-.14]} s={[.68,.48,1.08]} c={colour}/><Ball p={[0,.58,.39]} s={[.34,.25,.45]} c={colour}/><Ball p={[0,.8,.05]} s={[.28,.12,.37]} c={glass}/><Box p={[0,.46,0]} s={[.7,.08,1.22]} c={trim}/>
    {style==='space'?<group>{[-1,1].map(side=><group key={side}><Box p={[side*.38,.62,-.43]} s={[.08,.42,.48]} r={[0,0,-side*.5]} c={trim}/><Drum p={[side*.22,.64,-.69]} r={.12} h={.22} c={trim} axis="z"/></group>)}<Crystal p={[0,.98,-.35]} h={.2} c={trim}/></group>:<group><Pole a={[0,.89,-.5]} b={[0,1.17,-.18]} radius={.025} c={dark}/><Pole a={[0,1.17,-.18]} b={[0,.94,.1]} radius={.025} c={dark}/><Box p={[0,1.18,-.18]} s={[.48,.025,.09]} c={dark}/></group>}
   </group>:<group>
    <Box p={[0,.55,.22]} s={[.65,.43,.81]} c={colour}/><Box p={[0,.7,-.39]} s={[.69,.72,.58]} c={colour}/><Box p={[0,1.08,-.39]} s={[.79,.09,.68]} c={trim}/><Windows z={-.4} count={1}/><Box p={[0,.86,-.075]} s={[.49,.24,.022]} c={glass}/>
    {style==='freight'?<group>{[-.15,0,.15,.3,.45].map(z=><Box key={z} p={[0,.67,z]} s={[.68,.025,.05]} c={trim}/>)}<Pole a={[-.39,.4,-.6]} b={[-.39,.4,.62]} radius={.025} c={trim}/></group>:style==='number'?<group><Box p={[0,.94,.24]} s={[.37,.37,.37]} r={[0,.65,0]} c={trim}/>{[-1,1].map(side=><Box key={side} p={[side*.332,.57,.2]} s={[.015,.055,.65]} c={trim}/>)}</group>:style==='pattern'?<group>{[-.12,.2,.48].map((z,i)=><Crystal key={z} p={[0,.92+(i%2)*.1,z]} h={.2} c={i%2?colour:trim}/>)}</group>:style==='statistics'?<group><Pole a={[0,.8,.2]} b={[0,1.15,.2]} radius={.025} c={trim}/><mesh position={[0,1.18,.2]} rotation={[.4,0,0]}><sphereGeometry args={[.25,16,8,0,Math.PI*2,0,Math.PI/2]}/><meshStandardMaterial color={trim}/></mesh></group>:<Box p={[0,.5,.2]} s={[.68,.12,.8]} c={trim}/>}
   </group>}
   <Lamp p={[0,.53,.73]}/><Box p={[0,.29,.74]} s={[.77,.12,.1]} c={trim}/>
  </group>}
 </group>;
}
