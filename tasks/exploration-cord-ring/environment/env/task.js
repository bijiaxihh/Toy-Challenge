import {simulation,V,add,mul,qmul,qaxis} from './physics.mjs';
import {visual} from './visual.js';
const SCALE_TIME=Math.sqrt(.1),clone=q=>({...q});
export default {id:'exploration-cord-ring',canvas:[960,720],async create({canvas,seed=1}){
 const p=await simulation(),v=visual(canvas,p),motions={left:null,right:null};
 let elapsed=0,remainder=0,selected='right',phase='active',ticks=0,stableSince=null,stableFor=0,actionEnd=0;
 for(let i=0;i<960;i++)p.step();
 const fail=error=>({accepted:false,error});
 function submit(a){
  if(a.action==='look'){
   if(!Number.isFinite(a.horizontal??0)||Math.abs(a.horizontal??0)>180||!Number.isFinite(a.vertical??0)||Math.abs(a.vertical??0)>90)return fail('Use camera angles within the public range.');
   v.look(a.horizontal??0,a.vertical??0,0);return{accepted:true};
  }
  if(a.action==='wait')return{accepted:true};
  const hand=a.hand??selected;
  if(!['left','right'].includes(hand))return fail('Choose a hand.');
  selected=hand;p.selectHand(hand);
  if(a.action==='release'){motions[hand]=null;p.release(hand);return{accepted:true};}
  if(a.action==='grab'){
   if(!Number.isFinite(a.x)||!Number.isFinite(a.y)||a.x<0||a.x>1||a.y<0||a.y>1)return fail('Select a point inside the image.');
   const hit=v.hit(a.x,a.y);
   if(!hit||p.objects.get(hit.id)?.fixed)return fail('Select a visible movable part.');
   if(Object.entries(p.grips).some(([h,g])=>h!==hand&&g?.o.id===hit.id))return fail('The other hand is holding that part.');
   if(!p.grab(hit.id,hand))return fail('Select a visible movable part.');
   motions[hand]=null;return{accepted:true};
  }
  if(a.action==='move'){
   const g=p.grips[hand];if(!g)return fail('This hand is empty.');
   if(!['dx','dy','dz','rx','ry','rz'].every(k=>Number.isFinite(a[k]??0)&&Math.abs(a[k]??0)<=(k.startsWith('d')?600:180)))return fail('Use increments within the public range.');
   const duration=a.duration??.75;
   if(!Number.isFinite(duration)||duration<.25||duration>3)return fail('Duration must be between 0.25 and 3 seconds.');
   let q1=clone(g.rotation);
   for(const [key,axis]of[['rx',V(1,0,0)],['ry',V(0,1,0)],['rz',V(0,0,1)]])q1=qmul(qaxis(axis,(a[key]??0)*Math.PI/180),q1);
   const q0=clone(g.rotation);
   if(Object.keys(q0).reduce((sum,k)=>sum+q0[k]*q1[k],0)<0)for(const k of Object.keys(q1))q1[k]*=-1;
   motions[hand]={hand,duration,started:elapsed,elapsed:0,from:clone(g.target),to:add(g.target,V((a.dx??0)/100,(a.dy??0)/100,(a.dz??0)/100)),q0,q1};
   return{accepted:true};
  }
  return fail('Unknown action.');
 }
 function advance(dt){
  // Always advance the full interval, including idle time and passive settlement.
  elapsed+=dt;remainder+=dt/SCALE_TIME;
  while(remainder>=p.w.timestep-1e-10){
   remainder-=p.w.timestep;
   for(const [hand,m]of Object.entries(motions)){
    if(!m)continue;
    m.elapsed+=p.w.timestep*SCALE_TIME;
    const t=Math.min(1,m.elapsed/m.duration),s=t*t*(3-2*t),q={};
    for(const k of ['x','y','z','w'])q[k]=m.q0[k]+(m.q1[k]-m.q0[k])*s;
    const norm=Math.hypot(q.x,q.y,q.z,q.w);for(const k of Object.keys(q))q[k]/=norm;
    p.selectHand(hand);p.target(add(mul(m.from,1-s),mul(m.to,s)),q);
    if(t===1)motions[hand]=null;
   }
   p.step();ticks++;
   // Assess rest on a solver-aligned grid, independent of the renderer or
   // caller's advance() chunk size. A flight apex is not sustained rest.
   if(ticks%12===0){
    const t=ticks*p.w.timestep*SCALE_TIME;
    if(p.separated()){stableSince??=t;stableFor=t-stableSince;if(stableFor>=.25)phase='success';}
    else{stableSince=null;stableFor=0;}
   }
  }
  // Finish the hand target on the public clock boundary. The discrete solver
  // may retain a fraction of one timestep; this never teleports a rigid body.
  for(const [hand,m]of Object.entries(motions))if(m&&elapsed-m.started>=m.duration-1e-10){p.selectHand(hand);p.target(m.to,m.q1);motions[hand]=null;}
 }
 function submitAction(a){
  const result=submit(a);
  if(result.accepted)actionEnd=Math.max(elapsed+.25,...Object.values(motions).filter(Boolean).map(m=>m.started+m.duration));
  return result;
 }
 return{submit:submitAction,advance,busy:()=>elapsed<actionEnd-1e-10||Object.values(motions).some(Boolean),time:()=>elapsed,
  observe:()=>({feedback:{},text:null}),status:()=>({phase,termination:phase==='success'?'success':null}),
  snapshot:()=>({...p.snapshot(),targets:v.targets(),camera:v.cameraState(),pending:motions,stableFor,
   handTargets:Object.fromEntries(Object.entries(p.grips).map(([h,g])=>[h,g?{position:clone(g.target),rotation:clone(g.rotation)}:null]))}),
  render:v.render,destroy:()=>{v.destroy();p.destroy();},
  gesture:e=>e.type==='pick'?{action:'grab',hand:selected,x:e.x,y:e.y}:e.type==='orbit'?{action:'look',horizontal:-(e.dx??0)*180,vertical:(e.dy??0)*100}:null,
  controls:{hint:'Click a visible part to grasp it. Moves use fixed world axes, millimeters and degrees. Commands finish before the next action; wait advances at least 0.25 seconds.',buttons:[{label:'Orbit 90°',action:{action:'look',horizontal:90}},{label:'Release left',action:{action:'release',hand:'left'}},{label:'Release right',action:{action:'release',hand:'right'}},{label:'Wait',action:{action:'wait'}}]}
 };
}};
