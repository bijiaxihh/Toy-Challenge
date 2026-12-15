// Goliath Let's Go Fishin' — a disclosed engineering reconstruction of one last fish.
// The real product supplies the rotating 21-hole plate, cam-coupled opening fish
// and shouldered plastic lure. Dimensions, motor speed, cam waveform and spring
// are engineering approximations, not measurements of the commercial mechanism.
import {engine,vec,q,position,rotation,localPoint,localOf,THREE,RAPIER,clamp,rad} from './engine.js';
const G=await (await fetch(new URL('./geometry.json',import.meta.url))).json();
const PREFIX=await (await fetch(new URL('./initial-prefix.json',import.meta.url))).json();
const ID='temporal-timing-goliath-fishing';
const C={step:1/960,omega:.42,lobes:4,phase:-1.0,lift:7,rodSpeed:140,shaft:52,
  discY:32,discTop:35,fishIndex:18,holeRadius:14.4,closedFishY:34,jawDegrees:65};
const circle=(r,n=72)=>Array.from({length:n},(_,i)=>[r*Math.cos(i*2*Math.PI/n),r*Math.sin(i*2*Math.PI/n)]);
export default {id:ID,canvas:[960,720],async create({canvas,seed,setup=false}){
 const e=await engine(canvas,{physicsScale:1000,physicsStep:C.step,softCcdPrediction:1,solverIterations:32,contactFrequency:500,
  density:650,friction:.5,stableTime:.16,maxPenetrationMm:.8,pickable:[],tableX:460,tableZ:390,
  cameraTarget:[0,52,0],distance:510,elevation:48,azimuth:0});
 const blue='#05a9ec',yellow='#e3f21a',red='#ed3032';
 const phys=v=>v.clone().multiplyScalar(e.physical(1));
 function kinematic(id,color,p){const o=e.object(id,color,p);o.body.setBodyType(RAPIER.RigidBodyType.KinematicPositionBased,true);return o;}
 const base=e.object('yellow-housing',yellow,[0,10,0],q(),true);e.cylinder(base,157,20);
 const rim=e.object('housing-rim',yellow,[0,23,0],q(),true);e.ring(rim,146.5,158,8,[0,0,0],q(90,0,0),undefined,56);
 const switchBody=e.object('motor-switch','#293a40',[151,28,-34],q(),true);e.box(switchBody,[7,7,13]);
 const disc=kinematic('rotating-blue-disc',blue,[0,C.discY,0]);
 e.perforated(disc,circle(145),G.centers_mm.map(([x,z])=>({x,y:z,r:C.holeRadius})),6,[0,0,0],q(90,0,0));
 // Every original hole remains a complete physical aperture through the plate.
 const holeLocal=vec(G.centers_mm[C.fishIndex][0],0,G.centers_mm[C.fishIndex][1]);
 const cam=kinematic('concealed-cam-follower','#283c43',[holeLocal.x,20,holeLocal.z]);e.cylinder(cam,12.9,4);
 cam.group.visible=false;
 const fish=e.object('last-orange-fish','#fa6b16',[holeLocal.x,C.closedFishY,holeLocal.z]);
 e.cylinder(fish,11.8,8,[0,-8,0]);
 e.ring(fish,10.7,12.2,8,[0,0,0],q(90,0,0),undefined,24);
 fish.body.setLinearDamping(1);fish.body.setAngularDamping(5);
 // Two solid jaw halves meet along an extended mouth seam. The shaft can
 // hold that seam slightly open at any longitudinal position; there is no
 // fixed central threading hole. One half is fixed to the lower fish body and
 // one is sprung on a lower outer hinge (disclosed kinematic approximation).
 // Hollow curved mouth shells from the official photograph replace the
 // former flat half-disc lids. Both inner and outer surfaces collide; a shoulder
 // touching a sloping lip must actually remain below and support that shell.
 function halfJaw(o,side,offset){
  const outer=12.2,inner=10.7,polar=6,around=12;
  const point=(r,p,t)=>[r*Math.sin(p)*Math.cos(t)+offset[0],r*Math.cos(p)+offset[1],r*Math.sin(p)*Math.sin(t)];
  const start=side>0?-Math.PI/2:Math.PI/2;
  for(let i=0;i<polar;i++)for(let j=0;j<around;j++){
   const p0=i*Math.PI/(2*polar),p1=(i+1)*Math.PI/(2*polar),t0=start+j*Math.PI/around,t1=start+(j+1)*Math.PI/around;
   const points=[inner,outer].flatMap(r=>[[p0,t0],[p1,t0],[p1,t1],[p0,t1]].map(([p,t])=>point(r,p,t)));
   const center=points.reduce((v,p)=>v.add(vec(...p)),vec()).divideScalar(points.length);
   const faces=[[0,3,2],[0,2,1],[4,5,6],[4,6,7],[0,1,5],[0,5,4],[1,2,6],[1,6,5],[2,3,7],[2,7,6],[3,0,4],[3,4,7]].map(face=>{
    const [a,b,c]=face.map(k=>vec(...points[k])),normal=b.clone().sub(a).cross(c.clone().sub(a));
    return normal.dot(a.clone().sub(center))<0?face.slice().reverse():face;
   });
   e.convex(o,points,faces);
  }
 }
 halfJaw(fish,-1,[0,0]);
 const hingeAnchor=vec(12,-6,0);
 const jaw=e.object('orange-upper-jaw','#ff791d',localPoint(fish,hingeAnchor).toArray());
 halfJaw(jaw,1,[-12,6]);e.capsule(jaw,1,10,[0,6,0]);
 // Both eyes belong to the same facial shell, as in the source photograph.
 for(const z of [-4,4]){
  const eye=new THREE.Mesh(new THREE.SphereGeometry(.0025,20,12),new THREE.MeshStandardMaterial({color:'white'}));
  eye.position.set(-.006,.009,z/1000);eye.scale.set(1,.45,1);fish.group.add(eye);
  const pupil=new THREE.Mesh(new THREE.SphereGeometry(.0013,16,10),new THREE.MeshStandardMaterial({color:'#13365a'}));
  pupil.position.set(-.006,.010,z/1000);pupil.scale.set(1,.45,1);fish.group.add(pupil);
 }
 const hinge=e.world.createImpulseJoint(RAPIER.JointData.revolute(phys(hingeAnchor),vec(),vec(0,0,1)),fish.body,jaw.body,true);
 hinge.setContactsEnabled(false);hinge.setLimits(-rad(70),rad(2));jaw.body.setAngularDamping(2);jaw.body.setLinearDamping(1);
 // A finite-force rod tip follows a finite-speed hand target. The hanging
 // plastic shaft is freely hinged, so it can lag, swing and be resisted.
 const rod=e.object('rod-tip',red,[20,130,72]);e.sphere(rod,3);rod.body.setAdditionalMass(.005,true);
 rod.body.lockRotations(true,true);rod.body.setLinearDamping(0);
 const lure=e.object('hanging-plastic-lure',red,[20,104,72]);
 e.box(lure,[1.5,46,2],[0,3,0]);
 const arrow=[[-4.5,-21,-1.5],[4.5,-21,-1.5],[0,-28,-1.5],[-4.5,-21,1.5],[4.5,-21,1.5],[0,-28,1.5]];
 e.convex(lure,arrow,[[0,2,1],[3,4,5],[0,1,4],[0,4,3],[1,2,5],[1,5,4],[2,0,3],[2,3,5]]);
 lure.body.setLinearDamping(2);lure.body.setAngularDamping(2);
 const hangingJoint=e.world.createImpulseJoint(RAPIER.JointData.spherical(vec(),phys(vec(0,26,0))),rod.body,lure.body,true);hangingJoint.setContactsEnabled(false);
 const shaftLine=new THREE.Line(new THREE.BufferGeometry().setFromPoints([vec(),vec()]),new THREE.LineBasicMaterial({color:red,linewidth:3}));e.scene.add(shaftLine);
 // Joint-connected overlapping parts do not collide with each other. All
 // fish/lure/plate/housing/cam contacts are active.
 for(const o of e.objects.values())for(const c of o.colliders){
  const groups=o===fish?0x0001001c:o===jaw?0x0002001c:o===lure?0x0004001b:o===rod?0:o===cam?0x00100007:0x00080007;
  c.setCollisionGroups(groups);c.setFriction(o===disc?.65:.45);
 }
 let elapsed=0,physicsTime=0,angle=0,requested=position(rod),drive=position(rod),fault=null;
 let actualCamLift=0,desiredJaw=0,clear=false,supported=false,contactCount=0;
 const audit={maxRodLagMm:0,lureJawContacts:0,wholeClearSeen:false,supportedClearSteps:0};
 const contactTransitions=[];let oldContact=false,oldSupported=false,oldClear=false;
 const mouthAngle=()=>{const relative=rotation(fish).invert().multiply(rotation(jaw));return -2*Math.atan2(relative.z,relative.w);};
 function holeAt(a){return holeLocal.clone().applyQuaternion(q(0,a*180/Math.PI,0));}
 function camWave(a){return Math.pow(Math.max(0,Math.sin(C.lobes*a+C.phase)),.8);}
 e.beforeServo=dt=>{
  physicsTime+=dt;angle=C.omega*physicsTime;
  disc.body.setNextKinematicRotation(q(0,angle*180/Math.PI,0));
  actualCamLift=C.lift*camWave(angle);const hc=holeAt(angle);
  cam.body.setNextKinematicTranslation(phys(vec(hc.x,20+actualCamLift,hc.z)));
  // Smooth cam opening only while the fish is seated over its original follower.
  // Outside the well the passive jaw spring closes; no new catch joint is made.
  const fp=position(fish),seated=Math.hypot(fp.x-hc.x,fp.z-hc.z)<15 && fp.y< C.closedFishY+actualCamLift+4;
  desiredJaw=seated?rad(C.jawDegrees)*camWave(angle):0;
  const actual=mouthAngle(),axis=vec(0,0,1).applyQuaternion(rotation(fish));
  const relativeRate=vec().copy(jaw.body.angvel()).sub(vec().copy(fish.body.angvel())).dot(axis);
  const torque=clamp(.003*(actual-desiredJaw)-.000018*relativeRate,-.002,.002)*1e6;
  jaw.body.addTorque(axis.clone().multiplyScalar(torque),true);fish.body.addTorque(axis.clone().multiplyScalar(-torque),true);
  const delta=requested.clone().sub(drive);drive.add(delta.clampLength(0,C.rodSpeed*dt));
  const m=rod.body.mass(),v=vec().copy(rod.body.linvel());
  const force=phys(drive.clone().sub(position(rod))).multiplyScalar(m*55*55).addScaledVector(v,-2*m*55).add(vec(0,m*9810,0));
  rod.body.addForce(force.clampLength(0,1200),true);
  audit.maxRodLagMm=Math.max(audit.maxRodLagMm,position(rod).distanceTo(drive));
 };
 function minY(o){
  let minimum=Infinity;
  for(const c of o.colliders){
   const p=c.translation(),r=c.rotation(),shape=c.shape;
   if(shape.vertices){for(let i=0;i<shape.vertices.length;i+=3)minimum=Math.min(minimum,vec(shape.vertices[i],shape.vertices[i+1],shape.vertices[i+2]).applyQuaternion(r).y+p.y);}
   else if(shape.halfHeight!==undefined&&shape.radius!==undefined){
    const up=vec(0,1,0).applyQuaternion(r),radial=shape.type===RAPIER.ShapeType.Capsule?shape.radius:shape.radius*Math.sqrt(Math.max(0,1-up.y*up.y));minimum=Math.min(minimum,p.y-Math.abs(up.y)*shape.halfHeight-radial);
   }else if(shape.radius!==undefined)minimum=Math.min(minimum,p.y-shape.radius);
   else throw Error('Unsupported whole-fish clearance shape');
  }
  return minimum/e.physical(1);
 }
 function supportState(){
  let count=0,up=false;
  for(const a of lure.colliders)for(const b of [...jaw.colliders,...fish.colliders])e.world.contactPair(a,b,(m,flipped)=>{
   const n=vec().copy(m.normal()).multiplyScalar(flipped?-1:1);
   for(let i=0;i<m.numSolverContacts();i++)if(m.solverContactDist(i)<=.12){count++;if(n.y>.15)up=true;}
  });
  // The public goal is whole-body clearance of the pond, without an extra
  // invisible lift distance after both physical bodies have cleared it.
  contactCount=count;supported=up;clear=minY(fish)>C.discTop && minY(jaw)>C.discTop;
  return supported&&clear;
 }
 e.goal=()=>supportState();
 e.stepHook=(dt,stage)=>{if(stage!=='after')return;supportState();audit.lureJawContacts+=contactCount;if(clear)audit.wholeClearSeen=true;if(clear&&supported)audit.supportedClearSteps++;if((contactCount>0)!==oldContact||supported!==oldSupported||clear!==oldClear){if(contactTransitions.length<120)contactTransitions.push({physicsTime,contact:contactCount>0,supported,clear,shoulder:localPoint(lure,vec(0,-21,0)).toArray(),mouth:localPoint(fish,vec(0,12.2,0)).toArray(),mouthAngle:mouthAngle()*180/Math.PI});oldContact=contactCount>0;oldSupported=supported;oldClear=clear;}};
 const originalSubmit=e.interface.submit;
 e.interface.submit=a=>{
  if(fault)throw fault;
  if(a.action==='move'){
   if(!['x','y','z'].some(k=>Object.hasOwn(a,k)))return{accepted:false,error:'move requires at least one coordinate'};
   const next=requested.clone();for(const [i,k]of ['x','y','z'].entries())if(Object.hasOwn(a,k)){
    const low=k==='y'?65:-185,high=k==='y'?210:185;
    if(!Number.isFinite(a[k])||a[k]<low||a[k]>high)return{accepted:false,error:`${k} outside workspace`};next.setComponent(i,a[k]);
   }
   requested=next;return{accepted:true,error:null};
  }
  if(['look','front'].includes(a.action))return originalSubmit(a);
  return{accepted:false,error:'Use move to control the rod tip; the host provides noop.'};
 };
 // Fixed protocol: every host advance runs the motor, gravity and ongoing motion,
 // including idle. Requested elapsed time is exact; solver remainder is carried.
 e.interface.advance=dt=>{if(fault)throw fault;if(!Number.isFinite(dt)||dt<0)throw Error('Invalid advance');try{e.simulate(dt);elapsed+=dt;}catch(error){fault=error;throw error;}};
 e.interface.time=()=>elapsed;
 e.interface.busy=()=>drive.distanceTo(requested)>.5||position(rod).distanceTo(requested)>2;
 const originalRender=e.interface.render;
 e.interface.render=()=>{
  const p=position(rod);shaftLine.geometry.setFromPoints([p.clone().multiplyScalar(.001),p.clone().add(vec(0,25,68)).multiplyScalar(.001)]);originalRender();
 };
 e.diagnostics=()=>({rod:{position:position(rod).toArray(),target:requested.toArray(),drive:drive.toArray(),speed:C.rodSpeed},
  disc:{angle,omega:C.omega},fish:{position:position(fish).toArray(),mouthAngle:mouthAngle()*180/Math.PI,camLift:actualCamLift,holeCenter:holeAt(angle).toArray(),mouthSeamCenter:localPoint(fish,vec(0,12.2,0)).toArray(),openSide:vec(1,0,0).applyQuaternion(rotation(fish)).toArray(),wholeClear:clear,supportedByLure:supported},
  lure:{position:position(lure).toArray(),shoulderPosition:localPoint(lure,vec(0,-21,0)).toArray()},audit:{...audit},contactTransitions,engineering:{cam:'smooth four-lobe engineering approximation',dimensions:'photo-based approximations',formation:{actions:PREFIX.actions.length,seconds:PREFIX.actions.length*PREFIX.interval,view:'original camera'},fishCount:1,holeCount:21,mouthShell:'hollow curved half-shells, outer radius12.2mm inner10.7mm, angular facets15deg; dimensional approximation'}});
 const snapshot=e.interface.snapshot;e.interface.snapshot=()=>({...snapshot(),time:elapsed,...(fault?{environmentError:String(fault)}:{})});
 e.publicText=()=>`Rod tip (mm): x ${position(rod).x.toFixed(1)}, y ${position(rod).y.toFixed(1)}, z ${position(rod).z.toFixed(1)}. Target: x ${requested.x.toFixed(1)}, y ${requested.y.toFixed(1)}, z ${requested.z.toFixed(1)}. Catch and lift the last fish clear of the rotating plate.`;
 const oldGesture=e.interface.gesture;
 e.interface.gesture=a=>{
  if(a.type==='pick')return{action:'move',x:requested.x,z:requested.z};
  if(a.type==='drag'){
   if(a.alt)return{action:'move',y:clamp(requested.y-a.dy*260,65,210)};
   // Screen drag projected into the horizontal rod-tip plane, with current view.
   e.interface.render();const ray=new THREE.Raycaster(),plane=new THREE.Plane(vec(0,1,0),-position(rod).y/1000);
   const project=(x,y)=>{ray.setFromCamera(new THREE.Vector2(x*2-1,1-y*2),e.camera);return ray.ray.intersectPlane(plane,vec());};
   const before=project(a.x-a.dx,a.y-a.dy),after=project(a.x,a.y);if(!before||!after)return null;
   const d=after.sub(before).multiplyScalar(1000);return{action:'move',x:clamp(requested.x+d.x,-185,185),z:clamp(requested.z+d.z,-185,185)};
  }
  return ['orbit','zoom'].includes(a.type)?oldGesture(a):null;
 };
 e.interface.controls={hint:'Use XYZ sliders to position the rod. Drag also moves it; Alt-drag raises or lowers it. Mouse press submits one hold action before dragging. Every action advances 0.25 s. Wait keeps the motor running. Right-drag changes the view.',buttons:[
  {label:'Raise rod to 140 mm',action:{action:'move',y:140}},
  {label:'Lower rod to 90 mm',action:{action:'move',y:90}},
  {label:'Wait 0.25 s',action:{noop:true}},{label:'Initial view',action:{action:'front'}}],sliders:[
  {label:'Rod X',min:-185,max:185,step:1,value:20,unit:' mm',action:'move',field:'x'},
  {label:'Rod height',min:65,max:210,step:1,value:130,unit:' mm',action:'move',field:'y'},
  {label:'Rod Z',min:-185,max:185,step:1,value:72,unit:' mm',action:'move',field:'z'}]};
 // A documented public-action formation history supplies a natural uncaught
 // midgame. Nothing is attached or teleported. Preserve all linear/angular
 // velocities and the in-flight rod target; only the public time origin and
 // the initial framing are reset. This prefix is not a reference solution.
 e.world.propagateModifiedBodyPositionsToColliders();
 for(const action of (setup?[]:PREFIX.actions)){
  const result=e.interface.submit(action);if(!result.accepted)throw Error('Invalid formation action');
  e.interface.advance(PREFIX.interval);
  if(e.interface.status().phase!=='active')throw Error('Formation must not complete the catch');
 }
 if(supported||clear)throw Error('Midgame must begin without a supported or extracted fish');
 elapsed=0;originalSubmit({action:'front'});
 for(const slider of e.interface.controls.sliders)slider.value=requested[['x','y','z'].indexOf(slider.field)]??requested.getComponent(['x','y','z'].indexOf(slider.field));
 e.interface.render();return e.interface;
}};
