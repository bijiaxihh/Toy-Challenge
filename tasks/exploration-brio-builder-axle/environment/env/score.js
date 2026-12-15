// Functional geometric/contact score. No camera, repair order, fastener state,
// named attachment station, or exact wheel axial placement is required.
import {vec,position,rotation,axis,localPoint,localOf} from './engine.js';
export function functionalScore(e,{body,rail,brace,front,rear,wheelLoose,bore=3.8,shaft=3,radius=24}){
 const nearHoles=Array.from({length:12},(_,i)=>vec((i%4)*20,24+Math.floor(i/4)*20,35)),farHoles=[0,20,40,60].map(x=>vec(x,0,0));
 const contactTolerance=.12,shaftHalf=74,hubHalf=7;let lastTime=-1,last=false,record=null,previous=null,travel=0,spin=[0,0,0],lastGeometry=null;
 function through(part,point,r,depth,whole=true){
  const c=localPoint(part,point),normal=axis(part,vec(0,0,1)),d=axis(rear,vec(0,0,1)),dot=normal.dot(d),parallel=Math.abs(dot);if(parallel<1e-6)return null;
  const p=position(rear),t=c.clone().sub(p).dot(normal)/dot,at=p.clone().addScaledVector(d,t),offset=at.distanceTo(c),lo=Math.max(-shaftHalf,t-depth/(2*parallel)),hi=Math.min(shaftHalf,t+depth/(2*parallel)),overlap=Math.max(0,hi-lo);
  // Evaluate the actual radial center at both ends of the occupied bore span.
  // Adding offset and tilt magnitudes would incorrectly reject opposite directions.
  const radial=x=>{const v=p.clone().addScaledVector(d,x).sub(c);return v.addScaledVector(normal,-v.dot(normal)).length();},needed=Math.max(radial(lo),radial(hi))+shaft/parallel;
  return needed<=r+contactTolerance&&overlap>=(whole?depth/parallel-.01:.01)?{t,offset,parallel,needed}:null;
 }
 function groundAt(o,localZ){for(const ca of o.colliders){const at=vec().copy(ca.translation()).multiplyScalar(1000/o.physicsScale),z=localOf(o,at).z;if(Math.abs(z-localZ)>1)continue;for(const cb of e.table.colliders){const c=ca.contactCollider(cb,e.physical(contactTolerance));if(c&&c.distance<=e.physical(contactTolerance)&&c.distance>=-e.physical(contactTolerance))return true;}}return false;}
 function geometry(){const near=nearHoles.map(h=>through(body,h,bore,8)).filter(Boolean),far=farHoles.map(h=>through(rail,h,bore,8)).filter(Boolean),hub=through(wheelLoose,vec(),3.3,14,false);if(!near.length||!far.length||!hub)return {valid:false,near,far,hub};let separated=null;for(const a of near)for(const b of far){const low=Math.min(a.t,b.t),high=Math.max(a.t,b.t),w0=hub.t,w1=70;if(high-low>=30&&Math.min(w0,w1)<low-4&&Math.max(w0,w1)>high+4)separated=[a,b];}if(!separated)return {valid:false,near,far,hub};const contacts=[groundAt(front,-70),groundAt(front,70),groundAt(rear,70),groundAt(wheelLoose,0)];return {valid:contacts.every(Boolean),near,far,hub,contacts,separated};}
 function heldVehicle(){const parts=[body,rail,brace,front,rear,wheelLoose];return Object.values(e.hands).some(h=>h&&(parts.some(o=>o.id===h.id)||parts.some(o=>e.touching(e.objects.get(h.id),o,contactTolerance))));}
 function update(){if(e.elapsed-lastTime<.04)return last;lastTime=e.elapsed;lastGeometry=geometry();if(!lastGeometry.valid||heldVehicle()){previous=null;record=null;travel=0;spin=[0,0,0];return last=false;}const wheels=[front,rear,wheelLoose],center=position(body);if(previous){const d=center.clone().sub(previous.center);d.y=0;travel=Math.hypot(center.x-record.center[0],center.z-record.center[2]);wheels.forEach((o,i)=>{const dq=rotation(o).multiply(previous.qs[i].clone().invert());const v=vec(dq.x,dq.y,dq.z),amount=2*Math.abs(Math.atan2(v.dot(axis(o,vec(0,0,1))),Math.abs(dq.w)));spin[i]+=amount;});}else record={at:e.elapsed,center:center.toArray()};previous={center,qs:wheels.map(rotation)};last=travel>=20&&spin.every(a=>a*radius>=12);return last;}
 return {goal:update,diagnostics(){update();return {functionalAssembly:lastGeometry,rolling:{travel,spin,record,passed:last}};}};
}
