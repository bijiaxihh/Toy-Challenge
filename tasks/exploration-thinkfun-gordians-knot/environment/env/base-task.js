import {engine,vec,q,position,rotation,THREE} from './engine.js';
import {IMAGE_WIDTH,IMAGE_HEIGHT} from './control-layout.js';
const geometry=await(await fetch(new URL('./geometry.json',import.meta.url))).json();
const plates=await(await fetch(new URL('./plates.json',import.meta.url))).json();
const ID='exploration-thinkfun-gordians-knot',U=10;
const COLORS={Orange:'#ef9144',Blue:'#40a9d1',Yellow:'#efcc35',Red:'#d94a45',Green:'#66ae63',Purple:'#6856a5'};
const sourceWorld=([x,y,z])=>[(x-3)*U,65-z*U,(y-3)*U];

export default {id:ID,canvas:[IMAGE_WIDTH,IMAGE_HEIGHT],async create({canvas,seed=1}){
 const e=await engine(canvas,{
  physicsScale:1000,physicsStep:1/1920,solverIterations:40,contactFrequency:400,
  maxPenetrationMm:.35,auditInterval:1/60,density:1100,friction:.23,
  translation:60,rotation:90,moveTime:.4,catchup:.15,releaseTime:.25,waitTime:.5,
  stableTime:.35,normalizedPick:true,handFrequency:400,handForce:3,handTorque:.08,
  tableX:380,tableZ:300,cameraTarget:[23,43,-3],distance:285,elevation:24,azimuth:18
 });
 // Published solution after step 17. Seed 2 is the next genuine intermediate
 // state, after Blue carries Yellow left by one source unit (step 18a).
 const offsets={Orange:[-2,0,0],Blue:[2,0,0],Yellow:[6,-2,-3],Red:[0,0,0],Green:[0,0,0],Purple:[0,0,0]};
 if(seed%2===0){offsets.Blue[0]--;offsets.Yellow[0]--;}
 const pieces=[];
 for(const [id,cells] of Object.entries(geometry)){
  const mins=[0,1,2].map(k=>Math.min(...cells.map(c=>c[k]))),maxs=[0,1,2].map(k=>Math.max(...cells.map(c=>c[k])));
  const center=mins.map((n,k)=>(n+maxs[k])/2),plane=[0,1,2].find(k=>mins[k]===maxs[k]);
  const sourceCenter=center.map((n,k)=>n+offsets[id][k]),o=e.object(id,COLORS[id],sourceWorld(sourceCenter),q());
  const plate=plates[id];
  e.perforated(o,plate.outline,plate.holes,U-.3,[0,0,0],q(...plate.rotation));
  const ext=mins.map((n,k)=>(maxs[k]-n+1)*U/2);
  o.half=vec(ext[0],ext[2],ext[1]);o.sourceCenter=center;
  o.body.setLinearDamping(.8);o.body.setAngularDamping(1.2);pieces.push(o);
 }
 // Ordinary initial grip, matching the published suggestion to hold Purple.
 // Every piece remains dynamic; the player may release or regrip it.
 e.pick('Purple','left');
 function outerBox(o){const r=rotation(o);return {center:position(o),half:o.half,axes:[vec(1,0,0),vec(0,1,0),vec(0,0,1)].map(a=>a.applyQuaternion(r))};}
 function frameGap(a,b){
  const A=outerBox(a),B=outerBox(b),delta=B.center.clone().sub(A.center);
  const axes=[...A.axes,...B.axes,...A.axes.flatMap(u=>B.axes.map(v=>u.clone().cross(v)))];
  let gap=-Infinity;
  for(const n of axes){if(n.lengthSq()<1e-12)continue;n.normalize();
   const radius=X=>X.axes.reduce((s,u,k)=>s+Math.abs(n.dot(u))*X.half.getComponent(k),0);
   gap=Math.max(gap,Math.abs(delta.dot(n))-radius(A)-radius(B));
  }return gap;
 }
 const target=e.objects.get('Yellow');
 const gaps=()=>Object.fromEntries(pieces.filter(o=>o!==target).map(o=>[o.id,frameGap(target,o)]));
 e.goal=()=>!e.allGrips().some(g=>g.id==='Yellow')&&Object.values(gaps()).every(v=>v>.25);
 e.diagnostics=()=>({seed,experimental:true,sourceUnitsMm:U,sourceStep:seed%2?'17':'18a',initialSourceOffsets:offsets,
  target:'Yellow',outerFrameGapsMm:gaps(),source:'McFarren 2006 steps 17–23; dsplaisted voxel reconstruction',
  approximateClearanceMm:.3,wholeParts:pieces.map(o=>o.id)});
 e.publicText=()=> 'Take the complete yellow piece clear of all other pieces, then release it. Any physical route and reversible movement are allowed.';
 e.interface.controls.buttons=e.interface.controls.buttons.map(b=>b.action.action==='wait'?{...b,label:'等待 0.25 秒',action:{action:'wait',duration:.25}}:b);
 globalThis.gordian={e,pieces,target,U,geometry,offsets};return e.interface;
}};
