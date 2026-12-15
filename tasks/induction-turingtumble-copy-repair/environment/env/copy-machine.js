import {createMechanism,LIMIT} from './mechanism.js';
import {insertionBlockers} from './clearance.js';
import {checkCopyFunction,COPY_CHECK} from './functional-check.js';

const endpoint=p=>!p||!Number.isFinite(p.angle)?null:Math.abs(p.angle)<=COPY_CHECK.endpointTolerance?0:Math.abs(p.angle-LIMIT)<=COPY_CHECK.endpointTolerance?1:null;
export function registerAt(sim,c,r){const parts=sim.s.parts.filter(p=>p.placed&&p.c===c&&p.r===r&&p.type!=='Washer');return parts.length===1&&parts[0].type==='Gearbit'?parts[0]:null;}
export function physicallyComplete(sim){return !sim.hasPendingRelease()&&sim.s.balls.length>0&&sim.s.balls.some(b=>b.mode==='caught'&&sim.s.parts.some(p=>p.placed&&p.type==='Interceptor'&&p.id===b.cup))&&sim.s.balls.every(b=>b.mode==='caught'||b.mode==='tray');}

export function createCopyMachine(seed=1,options={}){
 const sim=createMechanism(seed,options),rawSubmit=sim.submit.bind(sim),rawAdvance=sim.advance.bind(sim);
 let witness=null,stableFor=0;
 sim.s.verification=null;
 sim.submit=a=>{
  const p=sim.part(a.part??sim.s.held);let blockers=[];
  if(a.action==='pick'&&p?.placed&&!sim.s.held)blockers=insertionBlockers(sim.s.parts,p);
  if(a.action==='place'&&p){const q={...p,stack:sim.s.parts.filter(w=>w.type==='Washer'&&w.placed&&w.c===a.column&&w.r===a.row).length/3};blockers=insertionBlockers(sim.s.parts,q,a.column,a.row);}
  if(blockers.length)return{accepted:false,error:'The normal insertion path is obstructed.'};
  // A clean start captures the player's entire physical setup, before release.
  // No dispatcher or other non-input part is located, reset or normalized.
  const clean=a.action==='start'&&!sim.s.started&&sim.s.balls.length===0;
  const candidate=clean?{parts:sim.snapshotParts(),source:endpoint(registerAt(sim,2,5)),target:endpoint(registerAt(sim,8,5)),color:a.color??'blue',verified:false}:null;
  const result=rawSubmit(a);
  if(result.accepted&&a.action==='refill'){witness=null;stableFor=0;sim.s.verification=null;}
  if(result.accepted&&candidate){witness=candidate;stableFor=0;sim.s.verification=null;}
  return result;
 };
 sim.advance=dt=>{
  rawAdvance(dt);
  if(!witness||witness.verified||!sim.s.started||sim.s.disturbed){stableFor=0;return;}
  const a=endpoint(registerAt(sim,2,5)),b=endpoint(registerAt(sim,8,5));
  const live=witness.color==='blue'&&witness.source!==null&&witness.target!==null&&a===witness.source&&b===witness.source&&physicallyComplete(sim);
  stableFor=live?stableFor+dt:0;
  if(stableFor+1e-9<(COPY_CHECK.stableSamples-1)*COPY_CHECK.dt)return;
  witness.verified=true;
  const validation=checkCopyFunction(witness.parts,{createMechanism,seed,limit:LIMIT});
  sim.s.verification={live:{source:witness.source,target:witness.target,finalA:a,finalB:b,completed:true},...validation};
  if(validation.pass)sim.s.phase='success';
 };
 return sim;
}
