// Whole finite-box SAT for the disclosed quasi-static gripper. No world.step,
// snap, target fit or assembly-specific correction occurs during held motion.
import {THREE,vec,q,position,rotation} from './engine.js';
const DOT=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const SUB=(a,b)=>a.map((v,i)=>v-b[i]);
const CROSS=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const BASIS=[[1,0,0],[0,1,0],[0,0,1]];
export function axes(r){return BASIS.map(v=>vec(...v).applyQuaternion(r).toArray());}
export function boxes(o,pose=position(o),r=rotation(o)){
 const basis=axes(r);
 return o.cells.map(c=>({center:vec(...c).applyQuaternion(r).add(pose).toArray(),basis,half:[4.6,4.6,4.6],id:o.id}));
}
export function penetration(a,b){
 const d=SUB(b.center,a.center);
 if(a.id!=='table'&&b.id!=='table'&&DOT(d,d)>3*9.2**2+1e-8)return 0;
 let depth=Infinity;
 const test=axis=>{
  const n=Math.sqrt(DOT(axis,axis));if(n<1e-10)return true;
  const span=(box)=>box.half.reduce((s,h,i)=>s+h*Math.abs(DOT(box.basis[i],axis)),0);
  const overlap=(span(a)+span(b)-Math.abs(DOT(d,axis)))/n;
  depth=Math.min(depth,overlap);return overlap>0;
 };
 for(const v of a.basis)if(!test(v))return 0;
 for(const v of b.basis)if(!test(v))return 0;
 for(const av of a.basis)for(const bv of b.basis)if(!test(CROSS(av,bv)))return 0;
 return Math.max(0,depth);
}
export function installSweep(e,pieces){
 const base={...e.interface},resolution=.04,tolerance=.0001;
 let pending=null,sweepTime=0,lastSweep=null,totalChecks=0,trace=[];
 const table={center:[0,-5,0],basis:BASIS,half:[140,5,120],id:'table'};
 const overlap=(o,p,r,other)=>{
  let depth=0,pair=null;
  for(const a of boxes(o,p,r))for(const b of other){const v=penetration(a,b);if(v>depth){depth=v;pair=[o.id,b.id];}}
  return {depth,pair};
 };
 function remember(){trace.push({environmentTime:base.time()+sweepTime,dynamicPhysicsTime:base.time(),
  pose:pending?{id:pending.o.id,position:position(pending.o).toArray(),quaternion:rotation(pending.o).toArray()}:null,
  sweep:lastSweep?{...lastSweep}:null});}
 e.customMove=(a,hand)=>{
  const grip=e.hands[hand];if(!grip)return {accepted:false,error:'Hand is empty'};
  const o=e.objects.get(grip.id),start=position(o),from=rotation(o),delta=vec(a.right??0,a.lift??0,-(a.away??0));
  const angles=[a.pitch??0,a.yaw??0,a.roll??0],single=angles.filter(v=>Math.abs(v)>1e-10).length<=1;
  const count=single?Math.max(1,Math.ceil(Math.max(...angles.map(Math.abs))/90)):1;
  const segment=q(...angles.map(v=>v/count)),angle=2*Math.acos(Math.min(1,Math.abs(segment.w)));
  const radius=Math.max(...o.cells.map(c=>vec(...c).length()))+Math.sqrt(3)*4.6;
  const n=Math.max(1,Math.ceil((delta.length()/count+radius*angle)/resolution));
  const others=pieces.filter(p=>p!==o).flatMap(p=>boxes(p)).concat([table]);
  const initial=overlap(o,start,from,others),duration=Math.max(.12,delta.length()/60,count*angle/(Math.PI/2));
  pending={o,grip,start,from,delta,segment,count,n,next:1,total:count*n,time:0,duration,others,previousOverlap:initial.depth};
  lastSweep={requested:{...a},subdivisions:count*n,checked:0,acceptedPoses:0,blocked:false,
   initialOverlapMm:initial.depth,maximumAcceptedOverlapMm:0,resolutionMm:resolution,pair:null,duration};
  trace=[];remember();return {accepted:true,error:null};
 };
 e.interface.submit=a=>{
  if(pending)return {accepted:false,error:'busy'};
  return base.submit(a);
 };
 e.interface.advance=dt=>{
  if(!pending){base.advance(dt);return;}
  const p=pending,amount=Math.min(dt,p.duration-p.time);p.time+=amount;sweepTime+=amount;
  const until=Math.min(p.total,Math.floor((p.time/p.duration)*p.total+1e-8));
  for(;p.next<=until;p.next++){
   const k=Math.floor((p.next-1)/p.n),u=(p.next-k*p.n)/p.n;
   const r0=p.from.clone();for(let j=0;j<k;j++)r0.premultiply(p.segment);
   const r=r0.clone().slerp(p.segment.clone().multiply(r0),u),pos=p.start.clone().addScaledVector(p.delta,(k+u)/p.count);
   const contact=overlap(p.o,pos,r,p.others);totalChecks++;lastSweep.checked++;
   // Tiny pre-existing solver overlap may only decrease while withdrawing.
   if(contact.depth>tolerance&&contact.depth>=p.previousOverlap-1e-9){
    lastSweep.blocked=true;lastSweep.pair=contact.pair;lastSweep.rejectedOverlapMm=contact.depth;
    e.setContact('Motion stopped at contact');remember();pending=null;break;
   }
   e.setPose(p.o,pos.toArray(),r);p.grip.target.copy(p.o.body.translation());p.grip.quat.copy(p.o.body.rotation());
   p.previousOverlap=contact.depth;lastSweep.acceptedPoses++;lastSweep.maximumAcceptedOverlapMm=Math.max(lastSweep.maximumAcceptedOverlapMm,contact.depth);
  }
  if(pending){remember();if(p.next>p.total)pending=null;}
 };
 e.interface.busy=()=>!!pending||base.busy();
 e.interface.time=()=>base.time()+sweepTime;
 e.interface.snapshot=()=>({...base.snapshot(),time:base.time()+sweepTime,dynamicPhysicsTime:base.time(),quasiStaticTime:sweepTime,
  motionApproximation:'collision-limited quasi-static held motion; dynamic release/wait',
  sweep:lastSweep?{...lastSweep}:null,sweepChecksTotal:totalChecks,sweepFrames:trace});
 return {base};
}
