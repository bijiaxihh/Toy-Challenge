import RAPIER from './vendor/rapier.mjs';
import {C,LIFT,BASE_PARTS,BODY_PARTS,JAW_PARTS,FROG_PARTS,ARM_NAMES,motorAt,meshData,rotate,quatY,multiply,frogVertices,cheekPartsAt,liftPartsAt} from './geometry.js';
import {containsFly,floorTopContact} from './containment.js';
import {L,launchPose,responseFor,makeLauncher} from './launcher.js';
let ready;const vertices=frogVertices(),copy=v=>({x:v.x,y:v.y,z:v.z});
export async function createSimulation(seed=1,{suppressSuccess=false,spring=null,liftMotion=LIFT}={}){
 ready??=RAPIER.init();await ready;
 const world=new RAPIER.World({x:0,y:-C.gravity,z:0});world.timestep=C.dt;
 Object.assign(world.integrationParameters,{numSolverIterations:16,normalizedAllowedLinearError:.0001,normalizedPredictionDistance:.001,maxCcdSubsteps:4});
 const board=world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
 const floor=world.createCollider(RAPIER.ColliderDesc.cuboid(4,.10,4).setTranslation(0,-.20,0).setFriction(.8).setCollisionGroups(0x00020005),board);
 let motor=motorAt(-.5,seed,liftMotion);
 const rotor=world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(0,motor.lift,0).setRotation(motor.rotation));
 const jaw=world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(motor.jawPosition.x,motor.jawPosition.y,motor.jawPosition.z).setRotation(motor.jawRotation));
 const roles=new Map([[floor.handle,{role:'outside',id:'board'}]]),owners=new Map();
 function attach(part,body,role){
  const desc=part.shape==='box'?RAPIER.ColliderDesc.cuboid(...part.size.map(v=>v/2)):part.shape==='cylinder'?RAPIER.ColliderDesc.cylinder(part.height/2,part.radius):RAPIER.ColliderDesc.convexHull(new Float32Array(meshData(part).positions));
  if(!desc)throw Error('Invalid solid '+part.id);
  desc.setTranslation(part.position.x,part.position.y,part.position.z).setRotation(quatY(part.yaw??0)).setFriction(.85).setRestitution(.025).setDensity(part.density??(role==='fly'?.60:1)).setCollisionGroups(role==='fly'?0x00010007:role==='hand'?0x00040003:0x00020005);
  const c=world.createCollider(desc,body);roles.set(c.handle,{role:part.role==='outside'?'outside':role,id:part.id});return c;
 }
 for(const p of BASE_PARTS)attach(p,board,'outside');
 for(const p of BODY_PARTS)attach(p,rotor,'bowl');
 for(const p of JAW_PARTS)attach(p,jaw,'lid');
 const liftSleeves=liftPartsAt(motor.lift).map(p=>{
  const body=world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(p.position.x,p.position.y,p.position.z));
  attach({...p,position:{x:0,y:0,z:0}},body,'outside');return body;
 });
 const cheeks=cheekPartsAt(motor.jawAngle).map(p=>{
  const pos=rotate(p.position,motor.rotation);pos.y+=motor.lift;
  const body=world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(pos.x,pos.y,pos.z).setRotation(motor.rotation));
  return{body,collider:attach({...p,position:{x:0,y:0,z:0}},body,'lid')};
 });
 for(let i=0;i<4;i++){
  const a=i*Math.PI/2,q=quatY(a),center=rotate({x:0,y:.125,z:2.5},q);
  attach({id:'radial-arm-'+i,shape:'box',size:[.8,.25,2.9],position:center,yaw:a,role:'outside'},board,'outside');
  for(const side of[-1,1])attach({id:'bearing-'+i+'-'+side,shape:'box',size:[.12,.80,.25],position:rotate({x:side*.4,y:.65,z:3.2},q),yaw:a,role:'outside'},board,'outside');
 }
 const launchers=Array.from({length:4},(_,id)=>makeLauncher(RAPIER,world,attach,id));const response=spring??responseFor(seed);
 const flies=Array.from({length:4},(_,id)=>({id,arm:ARM_NAMES[id],target:true,body:null,colliders:[],shotAt:null,launchAt:null,inside:false,stable:0,supported:false,contacts:new Map(),lastDirect:-10,impacts:[],retrieve:null,holding:false}));
 let tick=-120,time=-.5,elapsed=-.5,remainder=0,phase='active',reason=null;const events=[];
 function muzzle(id){return launchPose(id).position;}
 for(const f of flies){const pose=launchPose(f.id);f.body=world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(...Object.values(pose.position)).setRotation(pose.rotation).setAngularDamping(1.4).setCanSleep(false).setCcdEnabled(true));f.colliders=FROG_PARTS.map(p=>attach(p,f.body,'fly'));for(const c of f.colliders)owners.set(c.handle,f.id);f.pressAt=null;}
 function bounds(f){const p=f.body.translation(),q=f.body.rotation();let radius=0,ymin=Infinity,ymax=-Infinity;
  for(const v of vertices){const u=rotate(v,q);radius=Math.max(radius,Math.hypot(p.x+u.x,p.z+u.z));ymin=Math.min(ymin,p.y+u.y);ymax=Math.max(ymax,p.y+u.y);}
  return{radius,ymin,ymax};
 }
 function step(){
  tick++;time=tick*C.dt;motor=motorAt(time,seed,liftMotion);rotor.setNextKinematicTranslation({x:0,y:motor.lift,z:0});rotor.setNextKinematicRotation(motor.rotation);jaw.setNextKinematicTranslation(motor.jawPosition);jaw.setNextKinematicRotation(motor.jawRotation);
  for(const [i,p]of liftPartsAt(motor.lift).entries())liftSleeves[i].setNextKinematicTranslation(p.position);
  for(const [i,p]of cheekPartsAt(motor.jawAngle).entries()){
   const cheek=cheeks[i],pos=rotate(p.position,motor.rotation);pos.y+=motor.lift;cheek.body.setNextKinematicTranslation(pos);cheek.body.setNextKinematicRotation(motor.rotation);
   cheek.collider.setShape(RAPIER.ColliderDesc.convexHull(new Float32Array(p.mesh.positions)).shape);
  }
  for(const f of flies){
   launchers[f.id].update(time,f.pressAt,response);
   if(f.retrieve||f.holding){const r=f.retrieve,p=f.body.translation(),target=r?r.points[r.index]:muzzle(f.id),v=f.body.linvel(),mass=f.body.mass(),d={x:target.x-p.x,y:target.y-p.y,z:target.z-p.z},n=Math.hypot(d.x,d.y,d.z);
    // A bounded force grip leaves the fly dynamic: all contacts and CCD remain active.
    const gain=Math.min(6,C.retrieveSpeed/Math.max(n,1e-8));
    const force={x:mass*22*(gain*d.x-v.x),y:mass*(22*(gain*d.y-v.y)+C.gravity),z:mass*22*(gain*d.z-v.z)},norm=Math.hypot(force.x,force.y,force.z),limit=mass*70;
    if(norm>limit)for(const axis of ['x','y','z'])force[axis]*=limit/norm;
    f.body.resetForces(true);f.body.addForce(force,true);
    const q=f.body.rotation(),err=multiply(launchPose(f.id).rotation,{x:-q.x,y:-q.y,z:-q.z,w:q.w}),sign=err.w<0?-1:1,av=f.body.angvel(),inertia=f.body.principalInertia(),scale=Math.max(inertia.x,inertia.y,inertia.z),torque={};
    for(const axis of ['x','y','z'])torque[axis]=scale*(100*err[axis]*sign-18*av[axis]);
    f.body.resetTorques(true);f.body.addTorque(torque,true);
    let handContact=false;
    if(r&&r.index===r.points.length-1)for(const c of f.colliders)world.contactPairsWith(c,other=>{if(other.parent()?.handle===launchers[f.id].body.handle)world.contactPair(c,other,m=>{for(let j=0;j<m.numContacts();j++)if(m.contactDist(j)<.002)handContact=true;});});
    const finalWaypoint=r&&r.index===r.points.length-1;
    if(r&&n<(finalWaypoint ? .08 : .035)&&Math.hypot(v.x,v.y,v.z)<.20&&(!finalWaypoint||handContact)){r.index++;if(r.index===r.points.length){f.retrieve=null;f.holding=true;f.shotAt=null;f.pressAt=null;f.inside=false;f.stable=0;events.push({kind:'reloaded',arm:f.arm,t:time});}}
   }
  }
  world.step();
  for(const f of flies){
   if(!f.body||f.retrieve||f.shotAt===null)continue;
   let load=0;const carrierLoads=new Map(),containmentContacts=[];
   for(const c of f.colliders)world.contactPairsWith(c,other=>{
    let solverContacts=0,contactPoints=0;
    let impulse=0,upward=0;world.contactPair(c,other,(m,flipped)=>{const sign=flipped?1:-1,n=m.normal(),ny=n.y*sign;for(let i=0;i<m.numContacts();i++){const j=m.contactImpulse(i);impulse+=j;upward+=j*ny;
    }solverContacts+=m.numSolverContacts();contactPoints+=m.numContacts();});
    // Solver manifolds retain pre-integration witnesses. Compare post-step
    // containment with geometry at that same time, only for this live pair.
    // Support still comes from actual solver impulses; caps stay unchanged.
    if(roles.get(other.handle)?.role==='bowl'&&contactPoints>0){
     const face=roles.get(other.handle).id,lobe=roles.get(c.handle).id;
     const fresh=c.contactCollider(other,world.integrationParameters.normalizedPredictionDistance*world.integrationParameters.lengthUnit);
     const contact=face==='bowl-floor'?floorTopContact(FROG_PARTS.find(p=>p.id===lobe),f.body.translation(),f.body.rotation(),rotor.translation().y):fresh&&{distance:fresh.distance,normal:fresh.normal2};
     if(contact)containmentContacts.push({lobe,face,distance:contact.distance,impulse,solverContacts,contactPoints,finiteFloorContact:face==='bowl-floor'&&contact.distance<0,normal:copy(contact.normal)});
    }
    if(impulse<=1e-9)return;const role=roles.get(other.handle);
    if(role?.role==='bowl'){load+=Math.max(0,upward);}
    if(role?.role==='bowl'||role?.role==='lid'){if(!f.impacts.some(x=>x.part===role.id))f.impacts.push({part:role.id,t:time});}
    if(owners.has(other.handle)){const id=owners.get(other.handle);carrierLoads.set(id,(carrierLoads.get(id)??0)+Math.max(0,upward));}
   });
   const minimum=f.body.mass()*C.gravity*C.dt*.12;if(load>minimum)f.lastDirect=time;
   for(const [id,l]of carrierLoads)if(l>minimum)f.contacts.set(id,time);
   const p=f.body.translation(),v=f.body.linvel();
   f.bounds=bounds(f);f.containment=containsFly({position:{x:p.x,y:p.y-rotor.translation().y,z:p.z},rotation:f.body.rotation(),yaw:motor.yaw,contacts:containmentContacts,linearError:world.integrationParameters.normalizedAllowedLinearError*world.integrationParameters.lengthUnit});f.inside=f.containment.inside;
   f.relativeSpeed=Math.hypot(v.x-motor.omega*p.z,v.y-rotor.linvel().y,v.z+motor.omega*p.x);
   if(f.target&&(p.y<-1||Math.abs(p.x)>5||Math.abs(p.z)>5)){phase='failed';reason='A required fly left the reachable play area';}
  }
  const support=new Set(flies.filter(f=>f.body&&f.shotAt!==null&&!f.retrieve&&time-f.lastDirect<.06).map(f=>f.id));
  for(let pass=0;pass<flies.length;pass++)for(const f of flies)if([...f.contacts].some(([id,t])=>support.has(id)&&time-t<.06))support.add(f.id);
  for(const f of flies){f.supported=support.has(f.id);f.stable=f.inside&&f.supported&&f.relativeSpeed<.6?f.stable+C.dt:0;}
  if(phase==='active'&&!suppressSuccess&&flies.filter(f=>f.target).every(f=>f.stable>=C.stable)){phase='success';reason='All four required flies are completely inside and physically supported';}
 }
 function snapshotFly(f){let p=muzzle(f.id),q=quatY(f.id*Math.PI/2),v=null;
  if(f.body){p=copy(f.body.translation());q={...f.body.rotation()};v=copy(f.body.linvel());}
  return{id:f.id,arm:f.arm,target:f.target,position:p,rotation:q,velocity:v,loaded:f.shotAt===null&&!f.retrieve,launchAt:f.launchAt,shotAt:f.shotAt,inside:f.inside,stable:f.stable,supported:f.supported,relativeSpeed:f.relativeSpeed??null,bounds:f.bounds??null,containment:f.containment??null,retrieving:!!f.retrieve,impacts:f.impacts.map(x=>({...x}))};
 }
 const api={
  submit(a){
   if(phase!=='active')return{accepted:false,error:'Reset to begin another attempt'};
   if(a?.action==='wait'&&Object.keys(a).length===1)return{accepted:true};
   if(!['launch','retrieve'].includes(a?.action)||Object.keys(a).length!==2||!ARM_NAMES.includes(a.arm))return{accepted:false,error:'Use launch/retrieve with a loaded colored arm, or wait'};
   const f=flies[ARM_NAMES.indexOf(a.arm)];
   if(a.action==='launch'){
    if(f.shotAt!==null||f.retrieve||f.launchAt!==null)return{accepted:false,error:'That fly is not ready in its hand'};
    f.body.resetForces(true);f.body.resetTorques(true);f.holding=false;f.pressAt=time;f.shotAt=time;f.inside=false;f.stable=0;f.contacts.clear();f.lastDirect=-10;f.impacts=[];events.push({kind:'press',arm:f.arm,t:time});return{accepted:true};
   }
   if(!f.body||f.shotAt===null||f.retrieve||f.inside)return{accepted:false,error:'There is no missed fly to retrieve from that arm'};
   if(f.body.translation().y<-1)return{accepted:false,error:'That fly is no longer reachable'};
   if(Math.hypot(...Object.values(f.body.linvel()))>.12)return{accepted:false,error:'Let the missed fly stop first'};
   if(flies.some(x=>x.retrieve))return{accepted:false,error:'The retrieving hand is still occupied'};
   const start=copy(f.body.translation()),end=muzzle(f.id),high=3.9+liftMotion.mean+liftMotion.amplitude;
   f.holding=false;f.retrieve={index:0,points:[{...start,y:high},{...end,y:high},end]};events.push({kind:'retrieve',arm:f.arm,t:time});return{accepted:true};
  },
  advance(dt){if(!Number.isFinite(dt)||dt<0)throw Error('Nonnegative finite dt required');if(phase!=='active')return;elapsed+=dt;remainder+=dt;const n=Math.floor((remainder+1e-12)/C.dt);remainder-=n*C.dt;if(Math.abs(remainder)<1e-12)remainder=0;for(let i=0;i<n&&phase==='active';i++)step();},
  snapshot(){return{seed,tick,t:time,time:elapsed,phase,reason,yaw:motor.yaw,opening:motor.opening,jawAngle:motor.jawAngle,lift:motor.lift,liftVelocity:rotor.linvel().y,launchers:launchers.map(l=>({position:{...l.body.translation()},rotation:{...l.body.rotation()}})),jawPosition:{...motor.jawPosition},jawRotation:{...motor.jawRotation},frogs:flies.map(snapshotFly),events:events.map(e=>({...e}))};},
  observe(){return{feedback:{},text:null};},status(){return{phase,termination:phase==='active'?null:reason};},time(){return elapsed;},busy(){return false;},destroy(){world.free();}
 };
 // Settle all four loaded flies with ordinary physics. Every launch is a
 // player action, and every visible fly is required for success.
 api.advance(.5);
 return api;
}
