import {engine,THREE,RAPIER,vec,q,rad,position,rotation,localPoint,localOf,clamp} from './engine.js';
const ID='temporal-timing-fatbrain-swingin-shoes-ringer';
export default {id:ID,canvas:[960,720],async create({canvas,setup=false,seed=1}){
 const C={height:609.6,spacing:203.2,cord:320,rodRadius:6,shoeInner:36,shoeOuter:51,shoeDepth:8,
  handSpeed:3000,preparationFirstTwoHandSpeed:4000,rivalAimZ:120,handAcceleration:18000,handAngularSpeed:180,handForce:12,handTorque:.25,
  standingReachCenter:[0,600,1150],standingReach:720,handProxyMass:.03,handProxyInertiaRadius:35};
 const e=await engine(canvas,{physicsScale:1000,physicsStep:1/3840,solverIterations:48,contactFrequency:400,
  density:950,friction:.65,stableTime:.3,tableX:5000,tableZ:5000,pickable:[],handFrequency:60,handForce:C.handForce,handTorque:C.handTorque,
  cameraTarget:[0,500,630],distance:2700,elevation:30,azimuth:18,maxPenetrationMm:1});
 const phys=v=>v.clone().multiplyScalar(e.physical(1));
 e.table.material.color.set('#ded1b8');
 const rig=e.object('three-blue-platforms','#08a9cf',[0,550,0]);
 const platforms=[];
 for(const [i,r] of [130,107.5,80].entries()){
  const y=(i-1)*C.spacing,start=rig.colliders.length;
  e.cylinder(rig,r,4,[0,y,0]);
  e.ring(rig,r-2.4,r,2,[0,y+3,0],q(90,0,0),undefined,48);
  e.cylinder(rig,13,12,[0,y+8,0]);
  platforms.push({index:i,y,radius:r,colliders:rig.colliders.slice(start)});
 }
 e.cylinder(rig,C.rodRadius,C.height,[0,C.spacing/2,0],q(),'#aeb5b7');
 e.cylinder(rig,8,12,[0,2*C.spacing,0],q(),'#aeb5b7');
 rig.body.setLinearDamping(.015);rig.body.setAngularDamping(.018);
 // Thin plastic platforms and a hollow pole. All displayed material collides.
 for(const co of rig.colliders)co.setDensity(450/1000**3);
 rig.body.recomputeMassPropertiesFromColliders();
 const anchor=e.object('door-frame-hanger','#075e80',[0,550+2*C.spacing+C.cord,0],q(),true);
 e.box(anchor,[54,32,24]);
 const ceiling=e.object('door-lintel','#f4f0e8',[0,550+2*C.spacing+C.cord+30,-62.5],q(),true);e.box(ceiling,[900,28,225]);
 const lintelBottom=550+2*C.spacing+C.cord+16;
 for(const x of [-465,465]){const post=e.object(`door-post-${x<0?'left':'right'}`,'#e7e2d8',[x,lintelBottom/2,-125],q(),true);e.box(post,[50,lintelBottom,100]);}
 // A tension-only rope constraint; gravity and contact drive every swing.
 const rope=e.world.createImpulseJoint(RAPIER.JointData.rope(e.physical(C.cord),vec(),phys(vec(0,2*C.spacing,0))),anchor.body,rig.body,true);
 rope.setContactsEnabled(false);
 const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints([vec(),vec()]),new THREE.LineBasicMaterial({color:'#55534c'}));e.scene.add(line);
 // A visible control proxy marks this episode's existing standing position.
 // This is a human-workspace approximation, not a manufacturer throwing line.
 const standing=vec(...C.standingReachCenter),handLine=new THREE.Line(new THREE.BufferGeometry().setFromPoints([vec(),vec()]),new THREE.LineDashedMaterial({color:'#9a7354',dashSize:.016,gapSize:.012}));
 const handMarker=new THREE.Mesh(new THREE.SphereGeometry(.012,16,10),new THREE.MeshBasicMaterial({color:'#c69b78',wireframe:true}));
 const stanceMarker=new THREE.Mesh(new THREE.RingGeometry(.07,.075,32),new THREE.MeshBasicMaterial({color:'#9a7354',side:THREE.DoubleSide}));stanceMarker.rotation.x=-Math.PI/2;stanceMarker.position.set(standing.x/1000,.002,standing.z/1000);e.scene.add(handLine,handMarker,stanceMarker);
 const platformByCollider=new Map(platforms.flatMap(p=>p.colliders.map(co=>[co.handle,p.index])));
 const faces=[[0,3,2],[0,2,1],[4,5,6],[4,6,7],[0,1,5],[0,5,4],[1,2,6],[1,6,5],[2,3,7],[2,7,6],[3,0,4],[3,4,7]];
 function shoe(id,color,p){
  const o=e.object(id,color,p);
  // Open U, radial bridges around real through-slots, and raised end lips.
  function band(a,b,inner,outer,lo,hi){
   const pts=[lo,hi].flatMap(y=>[[inner,a],[outer,a],[outer,b],[inner,b]].map(([r,t])=>[r*Math.sin(t),y,r*Math.cos(t)]));
   // The xz parameterization reverses winding; convex() rebuilds physical hulls.
   e.convex(o,pts,faces.map(f=>f.slice().reverse()));
  }
  const start=rad(46),span=rad(268),n=36;
  for(let i=0;i<n;i++){
   const a=start+span*i/n,b=start+span*(i+1)/n;
   band(a,b,C.shoeInner,C.shoeInner+4,-4,4);
   band(a,b,C.shoeOuter-4,C.shoeOuter,-4,4);
   if(i%3===0||i===n-1)band(a,b,C.shoeInner+4,C.shoeOuter-4,-4,4);
  }
  for(const a of [start,start+span]){
   const p=vec(43.5*Math.sin(a),0,43.5*Math.cos(a)),t=q(0,a*180/Math.PI,0);
   e.box(o,[19,3,10],[p.x,5.5,p.z],t);
   e.box(o,[3,4,10],p.clone().add(vec(8,7,0).applyQuaternion(t)).toArray(),t);
   e.box(o,[3,4,10],p.clone().add(vec(-8,7,0).applyQuaternion(t)).toArray(),t);
  }
  o.body.setLinearDamping(.018);o.body.setAngularDamping(.025);
  for(const co of o.colliders){co.setFriction(.7);co.setRestitution(.08);}
  return o;
 }
 const previous=shoe('previous-green-shoe','#a4d434',[-900,550,0]);
 const previousSecond=shoe('previous-second-green-shoe','#88bc2d',[-300,8,1100]);
 const previousThird=shoe('previous-third-green-shoe','#95c92e',[300,8,1100]);
 const orange=shoe('orange-shoe','#f4802f',[0,500,1300]);
 const orangeSecond=shoe('second-orange-shoe','#e86616',[160,8,1300]);
 const rival=shoe('next-green-shoe','#7cae1d',[900,550,0]);
 orangeSecond.body.setRotation(q(0,180,0),true);
 orange.body.setRotation(q(0,180,0),true);
 e.hands.left={id:orange.id,target:phys(position(orange)),quat:q(0,180,0),velocity:vec(),angularVelocity:vec()};
 e.hands.opponent={id:rival.id,target:phys(position(rival)),quat:q(),velocity:vec(),angularVelocity:vec()};
 const shoes=[previous,previousSecond,previousThird,orange,orangeSecond,rival];
 let rivalStart=null,rivalReleased=false;const rivalHand=vec(900,550,0),rivalVelocity=vec();
 let preparationSpeed=C.preparationFirstTwoHandSpeed;
 let now=0,offset=0,forming=true,held=previous,hand=position(previous),target=hand.clone(),handQ=q(),targetQ=q(),handVelocity=vec(),released=false;
 let tossCount=0,contactCount=0,firstContact=null,events=[];
 let physicalHand=null,armBase=null,armLimit=null,gripJoint=null,heldLimit=null;
 const reachAudit={maxHandDistance:0,maxHeldCenterDistance:0,maxDriveDistance:0,maxHandExtension:0,maxHeldExtension:0,maxRadialHandSpeed:0,maxRadialHeldSpeed:0,maxGripSeparation:0,releaseVelocityChanges:[],pickEvents:[]};
 const energyAudit={units:'SI: metres, kilograms, seconds, Newtons, Joules',interpretation:'External impulse and energy residuals include rope reaction, contact, damping and solver integration; not direct joint impulses.',steps:0,maxForceN:0,maxTorqueNm:0,actuatorWorkJ:0,mechanicalChangeJ:0,energyResidualJ:0,maxPositiveStepResidualJ:0,maxExternalImpulseNs:0,boundarySteps:0,boundaryContactSteps:0,boundaryExternalImpulseNs:0,boundaryEnergyResidualJ:0,peakExternalImpulse:null};
 let auditBefore=null;
 function mechanical(o){
  const b=o.body,m=b.mass(),v=vec().copy(b.linvel()).divideScalar(1000),p=vec().copy(b.worldCom()).divideScalar(1000),w=vec().copy(b.angvel());
  const iw=w.clone().applyQuaternion(rotation(o).invert()).applyQuaternion(new THREE.Quaternion().copy(b.principalInertiaLocalFrame()).invert()),I=b.principalInertia();
  return {id:o.id,m,p,w,momentum:v.multiplyScalar(m),energy:.5*m*vec().copy(b.linvel()).divideScalar(1000).lengthSq()+.5*(I.x*iw.x**2+I.y*iw.y**2+I.z*iw.z**2)/1e6+m*9.81*p.y};
 }
 function contacting(o){let yes=false;for(const c of o.colliders)e.world.contactPairsWith(c,other=>e.world.contactPair(c,other,m=>{for(let i=0;i<m.numSolverContacts();i++)if(m.solverContactDist(i)<=e.physical(.1))yes=true;}));return yes;}
 function auditEnergy(dt,stage){
  if(!physicalHand)return;
  if(stage==='before'){
   const drive=e.hands.right.appliedWrench;
   auditBefore={bodies:[physicalHand,...(held?[held]:[])].map(mechanical),force:drive.force.clone(),torque:drive.torque.clone()};return;
  }
  if(!auditBefore)return;
  const after=[physicalHand,...(held?[held]:[])].map(mechanical),a=auditBefore,before=a.bodies,mass=before.reduce((s,b)=>s+b.m,0);
  const dp=after.reduce((v,b,i)=>v.add(b.momentum).sub(before[i].momentum),vec()),residual=dp.addScaledVector(a.force,-dt).add(vec(0,mass*9.81*dt,0));
  const work=a.force.dot(after[0].p.clone().sub(before[0].p))+a.torque.dot(before[0].w.clone().add(after[0].w).multiplyScalar(.5*dt));
  const change=after.reduce((s,b,i)=>s+b.energy-before[i].energy,0),extra=change-work,J=residual.length();
  energyAudit.steps++;energyAudit.maxForceN=Math.max(energyAudit.maxForceN,a.force.length());energyAudit.maxTorqueNm=Math.max(energyAudit.maxTorqueNm,a.torque.length());energyAudit.actuatorWorkJ+=work;energyAudit.mechanicalChangeJ+=change;energyAudit.energyResidualJ+=extra;energyAudit.maxPositiveStepResidualJ=Math.max(energyAudit.maxPositiveStepResidualJ,extra);
  if(J>energyAudit.maxExternalImpulseNs){energyAudit.maxExternalImpulseNs=J;energyAudit.peakExternalImpulse={time:now-offset,impulse:residual.toArray(),hand:actualHand().toArray(),held:held?position(held).toArray():null,workJ:work,energyResidualJ:extra};}
  if(actualHand().distanceTo(standing)>=C.standingReach-.1||held&&position(held).distanceTo(standing)>=C.standingReach-.1){energyAudit.boundarySteps++;if(held&&contacting(held))energyAudit.boundaryContactSteps++;energyAudit.boundaryExternalImpulseNs+=J;energyAudit.boundaryEnergyResidualJ+=extra;}
 }
 function actualHand(){return physicalHand?position(physicalHand):hand.clone();}
 function addGrip(o){
  // Preserve both bodies' current transforms. The grip anchor on the hand is
  // the existing offset to the shoe centre, rather than snapping either body.
  gripJoint=e.fixedJoint(physicalHand,o);gripJoint.setContactsEnabled(false);
  heldLimit=e.world.createImpulseJoint(RAPIER.JointData.rope(e.physical(C.standingReach),vec(),vec()),armBase.body,o.body,true);heldLimit.setContactsEnabled(false);
 }
 function hold(o){
  held=o;
  if(!physicalHand){hand=position(o);target=hand.clone();handQ=rotation(o);targetQ=handQ.clone();handVelocity.set(0,0,0);e.hands.right={id:o.id,target:phys(hand),quat:handQ.clone(),velocity:vec(),angularVelocity:vec()};return;}
  const before={hand:position(physicalHand).toArray(),shoe:position(o).toArray(),velocity:vec().copy(o.body.linvel()).toArray()};
  addGrip(o);hand=position(physicalHand);target=hand.clone();handQ=rotation(physicalHand);targetQ=handQ.clone();handVelocity.copy(physicalHand.body.linvel()).divideScalar(e.physical(1));
  reachAudit.pickEvents.push({time:now-offset,before,after:{hand:position(physicalHand).toArray(),shoe:position(o).toArray(),velocity:vec().copy(o.body.linvel()).toArray()}});
 }
 hold(previous);
 function ringerState(o,visited=new Set()){
  visited=new Set(visited);visited.add(o.id);
  const normal=vec(0,1,0).applyQuaternion(rotation(o)),a=localOf(o,localPoint(rig,vec(0,-C.spacing,0))),b=localOf(o,localPoint(rig,vec(0,2*C.spacing,0))),axis=b.clone().sub(a);
  if(Math.abs(axis.y)<1e-6)return {ringer:false,supported:false,platform:null};
  const u=-a.y/axis.y,center=a.clone().addScaledVector(axis,u);
  let encircles=u>=0&&u<=1;
  const rigX=vec(1,0,0).applyQuaternion(rotation(rig)),rigZ=vec(0,0,1).applyQuaternion(rotation(rig));
  for(let i=0;i<24;i++){
   const t=i*Math.PI/12,off=rigX.clone().multiplyScalar(C.rodRadius*Math.cos(t)).addScaledVector(rigZ,C.rodRadius*Math.sin(t)).applyQuaternion(rotation(o).invert());
   const p=center.clone().add(off).addScaledVector(axis,-off.y/axis.y);
   // Every pole cross-section point must lie inside the U, behind its tip line.
   if(Math.hypot(p.x,p.z)>=C.shoeInner||p.z>=C.shoeInner*Math.cos(rad(46)))encircles=false;
  }
  let supported=false,platform=null;
  for(const cb of o.colliders)e.world.contactPairsWith(cb,ca=>{
   if(!platformByCollider.has(ca.handle))return;
   e.world.contactPair(ca,cb,(m,flipped)=>{
    const up=m.normal().y*(flipped?-1:1);if(up<.25)return;
    for(let i=0;i<m.numSolverContacts();i++)if(m.solverContactDist(i)<=e.physical(.1)&&m.solverContactPoint(i).y<o.body.worldCom().y){supported=true;platform=platformByCollider.get(ca.handle);}
   });
  });
  let supportVia=null;
  if(!supported&&encircles){
   for(const lower of shoes){
    if(visited.has(lower.id)||lower===held||position(lower).y>=position(o).y||!e.touching(lower,o,.1))continue;
    if(!e.supports(lower,o,.1))continue;
    const base=ringerState(lower,visited);
    if(base.supported){supported=true;platform=base.platform;supportVia=lower.id;break;}
   }
  }
  return {ringer:encircles&&supported,encircles,supported,platform,supportVia,poleInShoe:center.toArray(),normal:normal.toArray()};
 }
 e.goal=()=>!forming&&held!==orange&&held!==orangeSecond&&ringerState(orange).ringer&&ringerState(orangeSecond).ringer;
 e.beforeServo=dt=>{
  now+=dt;
  if(!forming&&!rivalReleased&&e.hands.left){
   if(rivalStart!==null&&now>=rivalStart){
    if(now>=rivalStart+.25){e.release('left');rivalReleased=true;events.push({type:'opponent-release',time:now-offset,position:position(rival).toArray()});}
    else{
     const d=vec(-300,750,C.rivalAimZ).sub(rivalHand),speed=Math.min(C.handSpeed,Math.sqrt(2*C.handAcceleration*d.length()));
     const wanted=d.length()>1e-8?d.normalize().multiplyScalar(speed):vec();
     rivalVelocity.add(wanted.sub(rivalVelocity).clampLength(0,C.handAcceleration*dt));
     rivalHand.addScaledVector(rivalVelocity,dt);
     e.hands.left.target.copy(phys(rivalHand));e.hands.left.velocity.copy(phys(rivalVelocity));
    }
   }
  }
  const old=hand.clone(),oldQ=handQ.clone(),delta=target.clone().sub(hand),speed=Math.min(forming?preparationSpeed:C.handSpeed,Math.sqrt(2*C.handAcceleration*delta.length()));
  const wanted=delta.length()>1e-8?delta.normalize().multiplyScalar(speed):vec();
  handVelocity.add(wanted.sub(handVelocity).clampLength(0,C.handAcceleration*dt));
  const step=handVelocity.clone().multiplyScalar(dt);
  if(step.length()>hand.distanceTo(target)){hand.copy(target);handVelocity.set(0,0,0);}else hand.add(step);
  handQ.rotateTowards(targetQ,rad(C.handAngularSpeed)*dt);
  if(held||physicalHand){const h=e.hands.right;h.target.copy(phys(hand));h.quat.copy(handQ);h.velocity.copy(phys(hand.clone().sub(old).divideScalar(dt)));
   if(physicalHand)h.servoMass=physicalHand.body.mass()+(held?.body.mass()??0);
   const d=handQ.clone().multiply(oldQ.invert());if(d.w<0)d.set(-d.x,-d.y,-d.z,-d.w);h.angularVelocity.set(d.x,d.y,d.z).normalize().multiplyScalar(2*Math.acos(clamp(d.w,-1,1))/dt);
  }
 };
 e.stepHook=(dt,stage)=>{auditEnergy(dt,stage);if(stage!=='after')return;
  if(physicalHand){
   const hp=position(physicalHand),hr=hp.distanceTo(standing),hv=vec().copy(physicalHand.body.linvel()).divideScalar(e.physical(1));
   reachAudit.maxHandDistance=Math.max(reachAudit.maxHandDistance,hr);reachAudit.maxHandExtension=Math.max(reachAudit.maxHandExtension,hr-C.standingReach);reachAudit.maxDriveDistance=Math.max(reachAudit.maxDriveDistance,hand.distanceTo(standing));
   reachAudit.maxRadialHandSpeed=Math.max(reachAudit.maxRadialHandSpeed,hv.dot(hp.clone().sub(standing).normalize()));
   if(held){const p=position(held),r=p.distanceTo(standing),v=vec().copy(held.body.linvel()).divideScalar(e.physical(1));reachAudit.maxHeldCenterDistance=Math.max(reachAudit.maxHeldCenterDistance,r);reachAudit.maxHeldExtension=Math.max(reachAudit.maxHeldExtension,r-C.standingReach);reachAudit.maxRadialHeldSpeed=Math.max(reachAudit.maxRadialHeldSpeed,v.dot(p.clone().sub(standing).normalize()));
    const ga=gripJoint.anchor1(),worldAnchor=vec(ga.x,ga.y,ga.z).divideScalar(e.physical(1)).applyQuaternion(rotation(physicalHand)).add(hp);reachAudit.maxGripSeparation=Math.max(reachAudit.maxGripSeparation,worldAnchor.distanceTo(p));
   }
  }
  if(rivalReleased&&e.touching(rig,rival,.1)&&!events.some(x=>x.type==='opponent-contact'))events.push({type:'opponent-contact',time:now-offset,shoe:position(rival).toArray(),rig:position(rig).toArray()});
  if(released&&e.touching(rig,orange,.1)){contactCount++;if(firstContact===null){firstContact=now-offset;events.push({type:'first-contact',time:firstContact,shoe:position(orange).toArray(),rig:position(rig).toArray(),middle:localPoint(rig,vec()).toArray()});}}
 };
 const oldSubmit=e.interface.submit;
 e.interface.submit=a=>{
  if(['look','front'].includes(a.action))return oldSubmit(a);
  if(a.action==='move'){
   const p=target.clone();for(const k of ['x','y','z'])if(a[k]!==undefined){if(!Number.isFinite(a[k]))return{accepted:false,error:'Hand coordinate outside the room.'};p[k]=a[k];}
   // Echoed physical coordinates can exceed a constraint by solver roundoff.
   // Project only the command target, never a body or the servo drive. The
   // feasible projection is conservative, not claimed to be the nearest point.
   const safe=p.clone().clamp(vec(-3000,20,-3000),vec(3000,3000,3000));
   if(!forming&&safe.distanceTo(standing)>C.standingReach)safe.sub(standing).setLength(C.standingReach-1e-6).add(standing);
   if(p.distanceTo(safe)>.002)return{accepted:false,error:Math.abs(p.x)>3000||p.y<20||p.y>3000||Math.abs(p.z)>3000?'Hand coordinate outside the room.':'That point is beyond the current standing player’s 720 mm arm-and-lean reach.'};
   target.copy(safe);return{accepted:true,error:null};
  }
  if(a.action==='rotate'){targetQ.copy(q(a.pitch??0,a.yaw??0,a.roll??0));return{accepted:true,error:null};}
  if(a.action==='release'){
   if(!held)return{accepted:false,error:'The hand is empty.'};const o=held;
   const before={linear:vec().copy(o.body.linvel()).toArray(),angular:vec().copy(o.body.angvel()).toArray()};
   if(physicalHand){if(gripJoint)e.world.removeImpulseJoint(gripJoint,true);if(heldLimit)e.world.removeImpulseJoint(heldLimit,true);gripJoint=null;heldLimit=null;}
   else e.release('right');held=null;
   const after={linear:vec().copy(o.body.linvel()).toArray(),angular:vec().copy(o.body.angvel()).toArray()};if(physicalHand)reachAudit.releaseVelocityChanges.push({time:now-offset,before,after});
   if(o===orange||o===orangeSecond){released=true;tossCount++;if(o===orange&&rivalStart===null){rivalStart=now+1.25;events.push({type:'opponent-turn-pending',time:now-offset});}}
   events.push({type:'release',id:o.id,time:now-offset,position:position(o).toArray(),velocity:vec().copy(o.body.linvel()).divideScalar(e.physical(1)).toArray(),rig:position(rig).toArray(),rigVelocity:vec().copy(rig.body.linvel()).divideScalar(e.physical(1)).toArray()});return{accepted:true,error:null};
  }
  if(a.action==='pick'){
   if(held)return{accepted:false,error:'The hand is occupied.'};const o=shoes.find(o=>o.id===(a.id??'orange-shoe'));
   if(!o||actualHand().distanceTo(position(o))>55)return{accepted:false,error:'Move the empty hand within 55 mm of that shoe.'};
   if(position(o).distanceTo(standing)>C.standingReach)return{accepted:false,error:'The shoe centre is outside the current arm-and-lean workspace.'};hold(o);return{accepted:true,error:null};
  }
  return{accepted:false,error:'Use move, rotate, release or pick.'};
 };
 e.interface.advance=dt=>e.simulate(dt);e.interface.busy=()=>actualHand().distanceTo(target)>1;
 e.interface.observe=()=>({feedback:{held:held?.id??null,hand:actualHand().toArray(),handTarget:target.toArray(),tosses:tossCount},text:'Make a ringer with the orange horseshoe. Wait, move, rotate, release, or retrieve a missed shoe.'});
 const oldRender=e.interface.render;e.interface.render=()=>{line.geometry.setFromPoints([position(anchor).multiplyScalar(.001),localPoint(rig,vec(0,2*C.spacing,0)).multiplyScalar(.001)]);handMarker.position.copy(actualHand().multiplyScalar(.001));handLine.geometry.setFromPoints([standing.clone().multiplyScalar(.001),handMarker.position]);handLine.computeLineDistances();oldRender();};
 e.diagnostics=()=>({rig:{position:position(rig).toArray(),quaternion:rotation(rig).toArray(),velocity:vec().copy(rig.body.linvel()).divideScalar(e.physical(1)).toArray(),platforms:platforms.map(p=>({index:p.index,center:localPoint(rig,vec(0,p.y,0)).toArray(),radius:p.radius})),ropeDistance:position(anchor).distanceTo(localPoint(rig,vec(0,2*C.spacing,0)))},shoes:Object.fromEntries(shoes.map(o=>[o.id,{position:position(o).toArray(),quaternion:rotation(o).toArray(),velocity:vec().copy(o.body.linvel()).divideScalar(e.physical(1)).toArray(),...ringerState(o)}])),hand:{position:actualHand().toArray(),target:target.toArray(),velocity:physicalHand?vec().copy(physicalHand.body.linvel()).divideScalar(e.physical(1)).toArray():handVelocity.toArray(),held:held?.id??null,drivePosition:hand.toArray(),driveVelocity:handVelocity.toArray()},reachAudit,energyAudit,firstContact,contactCount,events,opponent:{start:rivalStart===null?null:rivalStart-offset,released:rivalReleased},configuration:C,formation:{seconds:offset}});
 e.interface.controls={hint:'Move the hand and release during its motion. Flight and the hanging target continue through every 0.25-second interval.',buttons:[
  {label:'Release',key:' ',action:{action:'release'}},{label:'Pick orange',action:{action:'pick',id:'orange-shoe'}},{label:'Wait 0.25 s',action:{noop:true}},{label:'Initial view',action:{action:'front'}}],sliders:[
  {label:'Hand X',min:-1500,max:1500,step:5,value:0,unit:' mm',action:'move',field:'x'},
  {label:'Hand Y',min:20,max:1500,step:5,value:500,unit:' mm',action:'move',field:'y'},
  {label:'Hand Z',min:-1500,max:2000,step:5,value:1300,unit:' mm',action:'move',field:'z'},
  {label:'Pitch',min:-90,max:90,step:5,value:0,unit:'°',action:'rotate',field:'pitch'}]};
 e.interface.gesture=a=>a.type==='orbit'?{action:'look',horizontal:-a.dx*180,vertical:a.dy*100}:a.type==='zoom'?{action:'look',zoom:-Math.sign(a.delta)*70}:null;
 e.world.propagateModifiedBodyPositionsToColliders();
 if(!setup){
  // Three ordinary earlier green throws use the original eight-shoe set.
  // The first two stronger strokes use the same finite-force servo; each next
  // shoe is picked up and carried before throwing. Motion comes only from
  // actual contact. No target pose or velocity is assigned.
  e.interface.submit({action:'move',x:300,y:750,z:0});e.interface.advance(.25);
  e.interface.submit({action:'release'});e.interface.advance(.25);e.interface.advance(.25);
  const pickupMove=e.interface.submit({action:'move',x:-300,y:20,z:1100});
  if(!pickupMove.accepted)throw Error('Previous shoe preparation move rejected: '+pickupMove.error);
  e.interface.advance(.75);
  const pickup=e.interface.submit({action:'pick',id:'previous-second-green-shoe'});
  if(!pickup.accepted)throw Error('Previous shoe preparation could not pick up: '+pickup.error);
  e.interface.submit({action:'move',x:-900,y:550,z:0});e.interface.advance(.75);
  for(let i=0;i<5;i++)e.interface.advance(.25);
  e.interface.submit({action:'move',x:300,y:750,z:0});e.interface.advance(.25);
  e.interface.submit({action:'release'});e.interface.advance(.25);e.interface.advance(.25);
  // A third ordinary green toss comes from the perpendicular player azimuth
  // near a lateral turning point. Its real impact excites depth and angular
  // motion while retaining all earlier contact effects.
  preparationSpeed=C.handSpeed;
  e.interface.submit({action:'move',x:300,y:20,z:1100});e.interface.advance(.75);
  const pickupThird=e.interface.submit({action:'pick',id:'previous-third-green-shoe'});
  if(!pickupThird.accepted)throw Error('Third preceding shoe pickup failed: '+pickupThird.error);
  e.interface.submit({action:'move',x:100,y:346.8,z:900});
  e.interface.submit({action:'rotate',yaw:90});e.interface.advance(.75);
  e.interface.advance(.25);
  e.interface.submit({action:'move',x:100,y:546.8,z:-300});e.interface.advance(.25);
  e.interface.submit({action:'release'});e.interface.advance(.25);e.interface.advance(.25);
 }
 e.release('left');hold(orange);offset=now;
 // The actuator proxy is introduced at the actual held pose after physical
 // preparation. Its force is sized for the coupled mass, not a new impulse.
 armBase=e.object('standing-arm-base','#c69b78',C.standingReachCenter,q(),true);
 physicalHand=e.object('physical-hand','#c69b78',position(orange).toArray(),rotation(orange));
 const proxyMesh=e.sphere(physicalHand,C.handProxyInertiaRadius);proxyMesh.visible=false;
 physicalHand.colliders[0].setMass(C.handProxyMass);physicalHand.colliders[0].setCollisionGroups(0);
 physicalHand.body.recomputeMassPropertiesFromColliders();physicalHand.body.setLinearDamping(0);physicalHand.body.setAngularDamping(0);
 armLimit=e.world.createImpulseJoint(RAPIER.JointData.rope(e.physical(C.standingReach),vec(),vec()),armBase.body,physicalHand.body,true);armLimit.setContactsEnabled(false);
 addGrip(orange);e.hands.right={id:physicalHand.id,target:phys(hand),quat:handQ.clone(),velocity:vec(),angularVelocity:vec(),servoMass:physicalHand.body.mass()+orange.body.mass()};
 forming=false;
 e.hands.left=e.hands.opponent;delete e.hands.opponent;
 const snap=e.interface.snapshot,time=e.interface.time;e.interface.time=()=>time()-offset;e.interface.snapshot=()=>({...snap(),time:time()-offset});
 e.interface.render();return e.interface;
}};
