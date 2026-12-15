import {C,trainBounds,crossings,trafficAt,firstContact} from './geometry.js';
export function createSimulation(seed=1){
 let x=0,v=C.initialSpeed,motor='coast',tick=0,t=0,elapsed=0,remainder=0,phase='active',impact=null;
 const events=[];
 function segment(duration){
  let a=motor==='accelerate'&&v<C.maxSpeed-1e-12?C.acceleration:motor==='brake'&&v>1e-12?-C.braking:0;
  const bound=a>0?(C.maxSpeed-v)/a:a<0?-v/a:Infinity;
  const dt=Math.min(duration,bound);
  const hit=firstContact(x,v,a,t,dt,seed),used=hit?Math.min(dt,hit.after):dt;
  x+=v*used+.5*a*used*used;v=Math.max(0,Math.min(C.maxSpeed,v+a*used));t+=used;
  if(hit){impact={...hit,t};delete impact.after;phase='failed';return;}
  if(x+trainBounds.rear>C.finish){phase='success';return;}
  if(duration-dt>1e-12)segment(duration-dt);
 }
 return {
  submit(action){if(phase!=='active')return {accepted:false,error:'Reset to retry'};
   if(!action||Object.keys(action).length!==1||!['accelerate','brake','coast','wait'].includes(action.action))return {accepted:false,error:'Use accelerate, brake, coast, or wait'};
   if(action.action!=='wait'){motor=action.action;events.push({action:motor,t});}return {accepted:true};},
  advance(dt){if(!Number.isFinite(dt)||dt<0)throw Error('Nonnegative finite dt required');if(phase!=='active')return;
   elapsed+=dt;remainder+=dt;const n=Math.floor((remainder+1e-12)/C.dt);remainder-=n*C.dt;if(Math.abs(remainder)<1e-12)remainder=0;
   for(let i=0;i<n&&phase==='active';i++){tick++;segment(C.dt);}
  },
  snapshot(){return {seed,tick,t,time:elapsed,x,v,motor,phase,impact:impact?{...impact}:null,cleared:crossings(seed).filter(r=>x+trainBounds.rear>r.x+.50).length,traffic:trafficAt(t,seed),events:events.map(e=>({...e}))};},
  status(){return {phase,termination:phase==='active'?null:phase==='success'?'The whole train cleared all three crossings':`Road ${impact.road}: ${impact.trainPart} hit traffic`};},
  observe(){return {feedback:{},text:null};},busy(){return false;},time(){return elapsed;},destroy(){}
 };
}
