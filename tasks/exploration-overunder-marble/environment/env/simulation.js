import * as THREE from 'three';
import RAPIER from './vendor/rapier.mjs';
import {boxes,radius,ballRadius,goal,starts} from './geometry.js';
await RAPIER.init();
const rad=Math.PI/180,clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export function createSimulation(seed=1){
 const variant=((Math.trunc(seed)-1)%starts.length+starts.length)%starts.length;
 const world=new RAPIER.World({x:0,y:-9.81,z:0});world.timestep=1/960;
 world.numSolverIterations=16;world.numInternalPgsIterations=2;
 world.integrationParameters.lengthUnit=.1;
 const toy=world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased());
 const floorHandles=new Set(),solids=[];
 for(const box of boxes){const c=world.createCollider(RAPIER.ColliderDesc.cuboid(...box.s.map(v=>v/2)).setTranslation(...box.p).setRotation(box.q?{x:box.q[0],y:box.q[1],z:box.q[2],w:box.q[3]}:{x:0,y:0,z:0,w:1}).setFriction(.48).setRestitution(.04),toy);solids.push({name:box.name,collider:c});if(box.name.endsWith('floor'))floorHandles.add(c.handle)}
 const shellGeo=new THREE.SphereGeometry(radius,48,24),indices=Array.from(shellGeo.index.array);
 for(let i=0;i<indices.length;i+=3)[indices[i+1],indices[i+2]]=[indices[i+2],indices[i+1]];
 world.createCollider(RAPIER.ColliderDesc.trimesh(shellGeo.attributes.position.array,new Uint32Array(indices)).setFriction(.3).setRestitution(.08),toy);shellGeo.dispose();
 const cupFloor=world.createCollider(RAPIER.ColliderDesc.cylinder(.001,goal.r).setTranslation(goal.x,goal.y-.002,goal.z).setFriction(.6).setRestitution(.02),toy);
 // Segmented round cup with open mouth into the lower trough, all solid parts visible.
 for(let i=0;i<32;i++){const a=(i+.5)*Math.PI*2/32;if(Math.cos(a-(goal.mouthAngle??0))>.60)continue;world.createCollider(RAPIER.ColliderDesc.cuboid(.002,.004,.0019).setTranslation(goal.x+Math.cos(a)*goal.r,goal.y+.002,goal.z+Math.sin(a)*goal.r).setRotation(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),-a)).setFriction(.6),toy)}
 const ball=world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(...starts[variant]).setCcdEnabled(true).setLinearDamping(.025).setAngularDamping(.04));
 const ballCol=world.createCollider(RAPIER.ColliderDesc.ball(ballRadius).setDensity(7800).setFriction(.48).setRestitution(.04),ball);
 // Physically settle a level, reachable mid-route state before episode time starts.
 for(let i=0;i<240;i++)world.step();
 let time=0,accumulator=0,phase='active',stable=0,actionEnd=0,angles={pitch:0,yaw:0,roll:0},target=new THREE.Quaternion(),rotation=new THREE.Quaternion(),camera={azimuth:0,elevation:-14,distance:.34};
 const local=()=>new THREE.Vector3().copy(ball.translation()).applyQuaternion(rotation.clone().invert());
 const contact=()=>{const c=ballCol.contactCollider(cupFloor,.0004);return !!c&&c.distance<=.0004};
 const inBowl=()=>{const p=local();return Math.hypot(p.x-goal.x,p.z-goal.z)<goal.r-ballRadius+.0005&&Math.abs(p.y-(goal.y-.001+ballRadius))<.0015&&contact()};
 const moving=()=>rotation.angleTo(target)>1e-6;
 function submit(a){
  if(a.action==='tilt') {angles={pitch:a.pitch??angles.pitch,yaw:a.yaw??angles.yaw,roll:a.roll??angles.roll};target.setFromEuler(new THREE.Euler(angles.pitch*rad,angles.yaw*rad,angles.roll*rad,'YXZ'));return {accepted:true,error:null}}
  if(a.action==='look'){camera={azimuth:a.azimuth??camera.azimuth,elevation:clamp(a.elevation??camera.elevation,-85,85),distance:clamp(a.distance??camera.distance,.23,.6)};return {accepted:true,error:null}}
  if(a.action==='wait')return {accepted:true,error:null};
  return {accepted:false,error:'Use tilt, look, or wait.'};
 }
 function advance(dt){
  // Always advance the full interval, including idle time and passive settlement.
  // Carry fractional substeps across calls so video frames and .25s observations
  // follow exactly the same physics, irrespective of rendering cadence.
  time+=dt;accumulator+=dt;const h=1/960;while(accumulator>=h-1e-12){rotation.rotateTowards(target,120*rad*h);toy.setNextKinematicRotation(rotation);world.timestep=h;world.step();accumulator-=h;
   const v=ball.linvel(),w=ball.angvel();if(!moving()&&inBowl()&&Math.hypot(v.x,v.y,v.z)<.006&&Math.hypot(w.x,w.y,w.z)<1.6)stable+=h;else stable=0;
   if(stable>=.5)phase='success';
  }
 }
 function submitAction(a){
  const result=submit(a);
  if(result.accepted)actionEnd=time+Math.max(.25,rotation.angleTo(target)/(120*rad));
  return result;
 }
 return {submit:submitAction,advance,busy:()=>time<actionEnd-1e-10||moving(),time:()=>time,status:()=>({phase,termination:phase==='success'?'success':null}),observe:()=>({feedback:{},text:null}),snapshot:()=>({seed,variant,time,phase,stable,angles,camera,quaternion:rotation.toArray(),ball:[ball.translation().x,ball.translation().y,ball.translation().z],ballQuaternion:[ball.rotation().x,ball.rotation().y,ball.rotation().z,ball.rotation().w],ballLocal:local().toArray(),velocity:[ball.linvel().x,ball.linvel().y,ball.linvel().z],angularVelocity:[ball.angvel().x,ball.angvel().y,ball.angvel().z],inBowl:inBowl(),bowlContact:contact(),contacts:solids.flatMap(({name,collider})=>{const c=ballCol.contactCollider(collider,.0004);return c&&c.distance<=.0004?[{name,distance:c.distance}]:[]})}),destroy:()=>world.free()};
}
