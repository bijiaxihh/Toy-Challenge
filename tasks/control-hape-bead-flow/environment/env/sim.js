import * as THREE from './vendor/three.module.js';
import RAPIER from './vendor/rapier.mjs';
export {THREE};
export const C=Object.freeze({dt:1/7680,gravity:9.81,innerRadius:.0215,outerRadius:.0235,tubeHalf:.077,beadRadius:.0018,beadCount:72,rodRadius:.0025,maxTorque:.035,kp:.065,kd:.009,beadDensity:1050});
const P=1000;
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),Q=a=>new THREE.Quaternion().setFromAxisAngle(V(0,0,1),a);
export async function createSimulation(seed=1){
 await RAPIER.init();const world=new RAPIER.World({x:0,y:-C.gravity*P,z:0});world.timestep=C.dt;
 Object.assign(world.integrationParameters,{lengthUnit:.1*P,normalizedAllowedLinearError:.00003,normalizedPredictionDistance:.001,numSolverIterations:20,maxCcdSubsteps:4});
 world.integrationParameters.contact_natural_frequency=400;
 const body=world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(0,.145*P,0).lockTranslations().enabledRotations(false,false,true).setAngularDamping(.08).setCanSleep(false).setCcdEnabled(true));
 const solids=[],beads=[];let time=0,rem=0,angle=0,previousRaw=0,target=0,maxPenetration=0,maxOutside=0,maxTorque=0,flow=false,quietFor=0,flowStart=null;const events=[];let worstContact=null,worstOutside=null;
 function part(kind,desc,geometry,local=V(),quat=new THREE.Quaternion(),color='#159bc8',density=1150,transparent=false){
  const collider=world.createCollider(desc.setTranslation(local.x*P,local.y*P,local.z*P).setRotation(quat).setDensity(density/P**3).setFriction(.22).setRestitution(.08),body);
  solids.push({kind,collider,geometry,local,quat,color,transparent});return collider;
 }
 // Finite hollow shell, 48 matching convex radial sectors. Nothing fills its bore.
 for(let i=0;i<48;i++){
  const a=2*Math.PI*i/48,b=2*Math.PI*(i+1)/48,pts=[];
  for(const y of [-C.tubeHalf,C.tubeHalf])for(const [r,t]of [[C.innerRadius,a],[C.outerRadius,a],[C.outerRadius,b],[C.innerRadius,b]])pts.push(r*Math.cos(t),y,r*Math.sin(t));
  part('wall',RAPIER.ColliderDesc.convexHull(new Float32Array(pts.map(v=>v*P))),null,V(),new THREE.Quaternion(),'#b6e4e9',1180,true);
 }
 for(const sign of [-1,1]){
  part('end-cap',RAPIER.ColliderDesc.cylinder(.0115*P,.025*P),new THREE.CylinderGeometry(.025,.025,.023,48),V(0,sign*.0885,0),new THREE.Quaternion(),'#d3af79',700);
 }
 part('central-spine',RAPIER.ColliderDesc.cylinder(C.tubeHalf*P,.0025*P),new THREE.CylinderGeometry(.0025,.0025,C.tubeHalf*2,24),V(),new THREE.Quaternion(),'#29a9cf');
 // Photo-based perforated flower approximation. The five holes remain real bores.
 for(const y of [-.056,.056]){
  const outline=Array.from({length:60},(_,i)=>{const a=i*Math.PI*2/60,r=.0175+.0017*Math.cos(5*a);return new THREE.Vector2(r*Math.cos(a),r*Math.sin(a));});
  const holes=Array.from({length:5},(_,k)=>Array.from({length:16},(_,j)=>{const a=k*Math.PI*2/5,t=-j*Math.PI*2/16;return new THREE.Vector2(.0115*Math.cos(a)+.0037*Math.cos(t),.0115*Math.sin(a)+.0037*Math.sin(t));}));
  const vertices=[...outline,...holes.flat()],tris=THREE.ShapeUtils.triangulateShape(outline,holes),th=.0012;
  for(const tri of tris){const pts=[];for(const yy of [-th/2,th/2])for(const n of tri)pts.push(vertices[n].x,y+yy,vertices[n].y);part('flower-guide',RAPIER.ColliderDesc.convexHull(new Float32Array(pts.map(v=>v*P))),null,V(),new THREE.Quaternion(),'#99bf38');}
  const shape=new THREE.Shape(outline);for(const hole of holes)shape.holes.push(new THREE.Path(hole));const g=new THREE.ExtrudeGeometry(shape,{depth:th,bevelEnabled:false});g.rotateX(Math.PI/2);g.translate(0,y+th/2,0);solids.push({kind:'flower-render',geometry:g,local:V(),quat:new THREE.Quaternion(),color:'#99bf38'});
 }
 // Three finite sloped blue wings around the central spine, not solid cross-section dividers.
 for(const [j,y]of [-.028,0,.028].entries()){
  const az=j*2*Math.PI/3,half=[.0075,.0007,.006],quat=new THREE.Quaternion().setFromEuler(new THREE.Euler(.35,az,.3)),local=V(.010*Math.cos(az),y,-.010*Math.sin(az));
  part('blue-fin',RAPIER.ColliderDesc.cuboid(...half.map(v=>v*P)),new THREE.BoxGeometry(...half.map(x=>2*x)),local,quat,'#159bc8');
 }
 // Entire source toy nominal mass is .15 kg; approximation splits it across finite parts.
 body.recomputeMassPropertiesFromColliders();const beadMass=4/3*Math.PI*C.beadRadius**3*C.beadDensity;
 const extra=Math.max(0,.15-C.beadCount*beadMass-body.mass());body.setAdditionalMass(extra,true);
 // Non-overlapping reset layout in lower chamber, between cap and lower guide.
 let index=0;for(let layer=0;index<C.beadCount&&layer<4;layer++)for(let z=-4;z<=4;z++)for(let x=-4;x<=4;x++){
  if(index>=C.beadCount)break;const xx=x*.004,zz=z*.004,rr=Math.hypot(xx,zz);if(rr<.005||rr>.018)continue;
  const y=-.0748+layer*.0039;const b=world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(xx*P,(.145+y)*P,zz*P).setLinearDamping(.03).setAngularDamping(.03).setCcdEnabled(true).setCanSleep(true));
  const collider=world.createCollider(RAPIER.ColliderDesc.ball(C.beadRadius*P).setDensity(C.beadDensity/P**3).setFriction(.2).setRestitution(.12),b);beads.push({id:index,body:b,collider,color:['#73c4dd','#8ec43a','#149bc2'][index%3]});index++;
 }
 function submit(a){if(a.action==='tilt'&&Number.isFinite(a.angle)){target=a.angle*Math.PI/180;return{accepted:true,error:null};}if(a.action==='hold'){target=angle;return{accepted:true,error:null};}return{accepted:false,error:'Use tilt angle or hold.'};}
 function readMetrics(){
  const qt=new THREE.Quaternion().copy(body.rotation()),inv=qt.clone().invert(),center=V().copy(body.translation()).divideScalar(P),omega=V().copy(body.angvel());let active=0,kinetic=0,outside=0;
  for(const b of beads){const p=V().copy(b.body.translation()).divideScalar(P).sub(center),local=p.clone().applyQuaternion(inv),relative=V().copy(b.body.linvel()).divideScalar(P).sub(omega.clone().cross(p));kinetic+=.5*beadMass*relative.lengthSq();if(relative.length()>.012)active++;
   outside=Math.max(outside,Math.max(0,Math.hypot(local.x,local.z)+C.beadRadius-C.innerRadius,Math.abs(local.y)+C.beadRadius-C.tubeHalf));}
  if(outside>maxOutside){maxOutside=outside;worstOutside={time,angle,outsideMm:outside*1000};}return{active,relativeKineticEnergy:kinetic,outside};
 }
 function audit(){for(const b of beads)world.contactPairsWith(b.collider,other=>{const h=b.collider.contactCollider(other,0);if(h&&-h.distance/P>maxPenetration){maxPenetration=-h.distance/P;worstContact={time,bead:b.id,other:solids.find(x=>x.collider?.handle===other.handle)?.kind??'bead',distanceMm:h.distance,beadSleeping:b.body.isSleeping(),angle,angularVelocity:body.angvel().z};}});}
 function tick(){const raw=2*Math.atan2(body.rotation().z,body.rotation().w);let d=raw-previousRaw;while(d>Math.PI)d-=2*Math.PI;while(d<-Math.PI)d+=2*Math.PI;angle+=d;previousRaw=raw;
  const torque=Math.max(-C.maxTorque,Math.min(C.maxTorque,C.kp*(target-angle)-C.kd*body.angvel().z));body.resetTorques(false);body.addTorque({x:0,y:0,z:torque*P**2},true);maxTorque=Math.max(maxTorque,Math.abs(torque));world.step();time+=C.dt;
  const metrics=readMetrics();const moving=metrics.active>=2;
  if(moving){quietFor=0;if(!flow){flow=true;flowStart=time;events.push({kind:'beads-start',time});}}
  else {quietFor+=C.dt;if(flow&&quietFor>=.10){events.push({kind:'beads-rest',time:time-.10,duration:time-.10-flowStart});flow=false;flowStart=null;}}
  if(Math.round(time/C.dt)%8===0)audit();
 }
 function advance(dt){rem+=dt;while(rem>=C.dt-1e-12){tick();rem-=C.dt;}if(!beads.every(x=>Number.isFinite(x.body.translation().y)))throw Error('Nonfinite bead state');}
 function snapshot(){return{time,angle,target,angularVelocity:body.angvel().z,root:{translation:Object.fromEntries(Object.entries(body.translation()).map(([k,v])=>[k,v/P])),rotation:{...body.rotation()},mass:body.mass()},beads:beads.map(b=>({id:b.id,isSleeping:b.body.isSleeping(),position:Object.fromEntries(Object.entries(b.body.translation()).map(([k,v])=>[k,v/P])),rotation:{...b.body.rotation()},velocity:Object.fromEntries(Object.entries(b.body.linvel()).map(([k,v])=>[k,v/P]))})),metrics:readMetrics(),events:[...events],diagnostics:{maxPenetrationMm:maxPenetration*1000,maxOutsideMm:maxOutside*1000,maxTorque,beads:beads.length,worstContact,worstOutside}};}
 return{world,body,solids,beads,physicsScale:P,submit,advance,snapshot,get time(){return time;},get angle(){return angle;},get target(){return target;},busy:()=>Math.abs(target-angle)>.015||Math.abs(body.angvel().z)>.04,destroy:()=>world.free()};
}
