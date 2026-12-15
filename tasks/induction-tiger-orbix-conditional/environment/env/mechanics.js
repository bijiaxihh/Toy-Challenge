import RAPIER from './vendor/rapier.mjs';
import {THREE,RADIUS,REST,CYLINDERS,DOTS,surfaceClearance,fingerCenters} from './geometry.js';
import {NORMALS,INITIAL,tap,ALL,on} from './rules.js';
const vec=x=>new THREE.Vector3(x.x,x.y,x.z),quat=x=>new THREE.Quaternion(x.x,x.y,x.z,x.w);
let ready;export async function createMechanics(){ready??=RAPIER.init();await ready;return new Mechanics();}
export class Mechanics{
 constructor(){
  this.world=new RAPIER.World({x:0,y:0,z:-30});this.world.timestep=1/480;this.world.numSolverIterations=24;this.world.numInternalPgsIterations=8;this.world.integrationParameters.maxCcdSubsteps=4;this.world.integrationParameters.normalizedAllowedLinearError=.0001;this.world.integrationParameters.contact_natural_frequency=100;
  this.world.createCollider(RAPIER.ColliderDesc.cuboid(1000,1000,1).setTranslation(0,0,-1).setFriction(.7));
  this.body=this.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(0,0,REST).setCanSleep(true).setCcdEnabled(true).setLinearDamping(2).setAngularDamping(2));
  this.world.createCollider(RAPIER.ColliderDesc.ball(RADIUS).setDensity(1).setFriction(.65).setRestitution(.04),this.body);
  for(const d of CYLINDERS){const q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),d.normal);this.world.createCollider(RAPIER.ColliderDesc.cylinder(d.halfHeight,d.radius).setTranslation(d.center.x,d.center.y,d.center.z).setRotation(q).setDensity(1).setFriction(.65).setRestitution(.04),this.body);}
  for(const d of DOTS)this.world.createCollider(RAPIER.ColliderDesc.ball(d.radius).setTranslation(d.center.x,d.center.y,d.center.z).setDensity(1).setFriction(.65).setRestitution(.04),this.body);
  this.state=INITIAL;this.held=false;this.grip=null;this.motion=null;this.time=0;this.remainder=0;this.actions=0;this.last=null;this.tapVisual=null;this.minClearance=Infinity;this.sweepStops=0;
 }
 position(){return vec(this.body.translation());}orientation(){return quat(this.body.rotation());}
 clearance(pos,q,grip=this.grip){let z=surfaceClearance(pos,q);for(const p of fingerCenters(grip))z=Math.min(z,p.applyQuaternion(q).z+pos.z-.17);return z;}
 submit(a,hit){
  this.actions++;if(this.motion)return this.record(false,'gesture-in-progress');
  const p=this.position(),q=this.orientation();
  if(a.action==='wait'){this.motion={type:'wait',elapsed:0,duration:.25};return this.record(true);}
  if(a.action==='grasp'){
   if(!hit)return this.record(false,'not-visible');const grip={button:hit.button,point:hit.point,normal:hit.normal??NORMALS[hit.button]};
   // Picking a near-vertical cap grips a lateral opposite pair so the
   // fingers never have to pass underneath a ball resting on the table.
   if(Math.abs(new THREE.Vector3(...grip.normal).applyQuaternion(q).z)>.7)grip.normal=NORMALS.slice().sort((a,b)=>Math.abs(new THREE.Vector3(...a).applyQuaternion(q).z)-Math.abs(new THREE.Vector3(...b).applyQuaternion(q).z))[0];
   if(fingerCenters(grip).some(v=>v.applyQuaternion(q).z+p.z-.17<0))return this.record(false,'grip-table-contact');
   this.held=true;this.grip=grip;this.body.setBodyType(RAPIER.RigidBodyType.KinematicPositionBased,true);this.body.setLinvel({x:0,y:0,z:0},true);this.body.setAngvel({x:0,y:0,z:0},true);this.motion={type:'grasp',elapsed:0,duration:.25};return this.record(true);
  }
  if(a.action==='release'){
   this.held=false;this.grip=null;this.body.setBodyType(RAPIER.RigidBodyType.Dynamic,true);this.body.setLinvel({x:0,y:0,z:0},true);this.body.setAngvel({x:0,y:0,z:0},true);this.motion={type:'release',elapsed:0,duration:8,stable:0};return this.record(true);
  }
  if(a.action==='tap'){
   if(!hit)return this.record(false,'not-visible');const n=NORMALS[hit.button];
   const worldN=new THREE.Vector3(...n).applyQuaternion(q),hitZ=new THREE.Vector3(...hit.point).applyQuaternion(q).z+p.z;
   if(Math.min(hitZ+worldN.z*.14,hitZ+worldN.z*.69)-.13<0)return this.record(false,'tap-path-table-contact');
   const origin=new THREE.Vector3(...hit.point),normal=new THREE.Vector3(...n);
   for(const c of fingerCenters(this.grip)){const d=Math.max(.14,Math.min(.69,c.clone().sub(origin).dot(normal))),nearest=origin.clone().addScaledVector(normal,d);if(c.distanceTo(nearest)<.3)return this.record(false,'tap-path-grip-contact');}
   this.motion={type:'tap',button:hit.button,point:hit.point,elapsed:0,duration:.32,committed:false};return this.record(true);
  }
  if(a.action==='move'||a.action==='rotate'){
   if(!this.held)return this.record(false,'not-held');
   const targetP=p.clone(),targetQ=q.clone();let angle=0,axis;
   if(a.action==='move'){const delta=new THREE.Vector3(a.dx??0,a.dy??0,a.dz??0);targetP.add(delta);}
   else{axis=new THREE.Vector3(a.axis_x??0,a.axis_y??0,a.axis_z??0);if(axis.length()<1e-9)return this.record(false,'zero-axis');axis.normalize();angle=a.degrees*Math.PI/180;}
   this.motion={type:a.action,elapsed:0,duration:Math.max(.3,a.action==='move'?targetP.distanceTo(p)/4:Math.abs(a.degrees)/140),p0:p,q0:q,targetP,targetQ,axis,angle};return this.record(true);
  }
  return this.record(false,'unknown-action');
 }
 record(accepted,reason=null){this.last={accepted,reason};return{accepted};}
 at(m,u){return{p:m.p0.clone().lerp(m.targetP,u),q:m.type==='rotate'?new THREE.Quaternion().setFromAxisAngle(m.axis,m.angle*u).multiply(m.q0):m.q0.clone()};}
 advance(dt){
  this.time+=dt;this.remainder+=dt;
  for(;this.remainder>=1/480-1e-12;){const h=1/480;this.remainder-=h;let m=this.motion;
   if(m){const prev=m.elapsed;m.elapsed+=h;
    if(m.type==='move'||m.type==='rotate'){
     const u=Math.min(1,m.elapsed/m.duration),old=Math.min(1,prev/m.duration),a=this.at(m,u);
     if(this.clearance(a.p,a.q)<.001){let lo=old,hi=u;for(let k=0;k<18;k++){const mid=(lo+hi)/2,t=this.at(m,mid);if(this.clearance(t.p,t.q)>=.001)lo=mid;else hi=mid;}const c=this.at(m,lo);this.body.setNextKinematicTranslation(c.p);this.body.setNextKinematicRotation(c.q);this.motion=null;this.last={accepted:true,reason:'stopped-at-table'};this.sweepStops++;}
     else{this.body.setNextKinematicTranslation(a.p);this.body.setNextKinematicRotation(a.q);}
    }else if(m.type==='tap'){
     this.tapVisual={button:m.button,point:m.point,u:Math.min(1,m.elapsed/m.duration)};
     if(!m.committed&&m.elapsed>=m.duration/2){this.state=tap(this.state,m.button);m.committed=true;}
    }
    if(m.type!=='release'&&m.elapsed>=m.duration){this.motion=null;this.tapVisual=null;}
   }
   this.world.timestep=h;this.world.step();
   if(m?.type==='release'){
    const slow=vec(this.body.linvel()).length()<.025&&vec(this.body.angvel()).length()<.025;m.stable=slow?m.stable+h:0;if(m.stable>.35||m.elapsed>=m.duration)this.motion=null;
   }
   this.minClearance=Math.min(this.minClearance,this.clearance(this.position(),this.orientation()));
  }
 }
 goal(){return this.state===ALL;}
 snapshot(){return{state:this.state,on:on(this.state),held:this.held,grip:this.grip,position:this.position().toArray(),quaternion:this.orientation().toArray(),time:this.time,actions:this.actions,goal:this.goal(),last:this.last,motion:this.motion?{type:this.motion.type,elapsed:this.motion.elapsed,duration:this.motion.duration}:null,minClearance:this.minClearance,sweepStops:this.sweepStops,velocity:this.body.linvel(),angularVelocity:this.body.angvel()};}
 destroy(){this.world.free();}
}
