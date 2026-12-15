import {engine,THREE,RAPIER,vec,q,position,rotation} from './engine.js';
import {rotationWindow} from './rotation-window.mjs';
const ID='exploration-gear-windmill',RAD=Math.PI/180;
export default {id:ID,canvas:[960,720],async create({canvas,seed}){
 const initialOffset=(Math.max(1,Math.trunc(seed))%2?1:-1)*15;
 const initialOutputOffset=-Math.sign(initialOffset)*18;
 const e=await engine(canvas,{physicsScale:1000,physicsStep:1/960,solverIterations:48,
  contactFrequency:600,maxPenetrationMm:.4,auditInterval:1/60,softCcdPrediction:0,
  translation:30,rotation:90,moveTime:1,catchup:.3,releaseTime:1,waitTime:1,stableTime:.4,
  normalizedPick:true,handForce:4,handTorque:.035,handFrequency:60,density:650,friction:.25,
  tableX:660,tableZ:480,cameraTarget:[0,86,0],distance:610,elevation:17,azimuth:8});
 const frame=e.object('housing','#d2ae77',[0,0,0],q(),true);
 e.box(frame,[256,12,132],[0,6,0]);
 // An opaque front panel is the toy's bearing support, not a removable screen.
 e.perforated(frame,[[-116,-68.5],[116,-68.5],[116,68.5],[-116,68.5]],
  [{x:-64,y:8,r:8.5},{x:0,y:8,r:13.5},{x:64,y:8,r:8.5}],8,[0,80,27]);
 for(const x of [-120,120])e.box(frame,[8,130,100],[x,77,-5]);
 e.box(frame,[248,10,110],[0,147,-4],q(),'#a86546');
 for(const s of [-1,1])e.box(frame,[132,9,116],[s*57,165,-4],q(0,0,-s*16),'#ac684a');
 e.box(frame,[236,14,8],[0,19,-42],q(),'#a97952');
 // A plain rear cover swings directly on its hinge: no latch or scripted lock.
 const cover=e.object('back-cover','#bd9563',[-114,80,-55]);
 e.box(cover,[220,118,6],[114,0,0]);
 e.cylinder(cover,8,9,[210,0,-7.5],q(90,0,0),'#8e6346');
 for(const y of [30,130])e.cylinder(frame,3,12,[-114,y,-55],q(),'#8e8574');
 const hinge=e.world.createImpulseJoint(RAPIER.JointData.revolute(vec(-114,80,-55),vec(),vec(0,1,0)),frame.body,cover.body,true);
 hinge.setContactsEnabled(true);hinge.setLimits(0,165*RAD);
 for(const x of [-64,0,64]){
  e.cylinder(frame,3.2,98,[x,88,0],q(90,0,0),'#7b8986');
  e.cylinder(frame,8,3,[x,88,-46],q(90,0,0),'#afbab0');
 }
 // Material collars confine the sleeve; the rear grip gives asymmetric travel.
 for(const z of [-31,31])e.cylinder(frame,9,3,[0,88,z],q(90,0,0),'#7b8986');
 e.cylinder(frame,9,3,[64,88,-31],q(90,0,0),'#7b8986');
 e.ring(frame,9,13,3,[64,88,31],q(),'#7b8986',24);
 const pitch=32,base=pitch*Math.cos(20*RAD),inv=r=>{const a=Math.acos(Math.min(1,base/r));return Math.tan(a)-a;};
 function gear(id,color,x,z,angle){
  const o=e.object(id,color,[x,88,z],q(0,0,angle));
  e.ring(o,4.2,27,8,[0,0,0],q(),color,32);
  // Each entire tooth is convex. A single prism avoids false internal seam contacts.
  for(let i=0;i<16;i++){
   const center=i*2*Math.PI/16;
   const radii=[26.8,base,32,34,36];
   const half=r=>Math.PI/32+inv(pitch)-inv(Math.max(base,r));
   const polygon=[...radii.map(r=>[r,center-half(r)]),...radii.toReversed().map(r=>[r,center+half(r)])];
   const n=polygon.length,points=[-4,4].flatMap(z=>polygon.map(([r,t])=>[r*Math.cos(t),r*Math.sin(t),z])),faces=[];
   for(let k=1;k<n-1;k++)faces.push([0,k+1,k],[n,n+k,n+k+1]);
   for(let k=0;k<n;k++){const j=(k+1)%n;faces.push([k,j,j+n],[k,j+n,k+n]);}
   e.convex(o,points,faces);
  }
  e.ring(o,4.2,8,18,[0,0,0],q(),'#d8c39b',16);
  return o;
 }
 const drive=gear('handwheel','#d38a3c',-64,0,0);
 const middle=gear('sliding-gear','#4d9c96',0,initialOffset,11.25);
 const output=gear('windmill','#b68d50',64,initialOutputOffset,0);
 // A balanced crank wheel is rigidly part of the left gear and its shaft.
 e.ring(drive,4.2,7,40,[0,0,25],q(),'#7b8986',16);
 e.ring(drive,21,28,7,[0,0,48],q(),'#d56d3e',32);
 for(const a of [0,90,180,270])e.box(drive,[18,6,6],[16*Math.cos(a*RAD),16*Math.sin(a*RAD),48],q(0,0,a),'#d56d3e');
 for(const x of [-23,23])e.cylinder(drive,4.5,14,[x,0,59],q(90,0,0),'#f0cc8d');
 e.ring(middle,4.2,12,5,[0,0,-11],q(),'#76bcb0',24);
 // The longer output sleeve keeps every blade outside the housing throughout
 // the independent axial travel, including the rearward starting position.
 e.ring(output,4.2,7,64,[0,0,37],q(),'#7b8986',16);
 e.cylinder(output,10,8,[0,0,74],q(90,0,0),'#ba7452');
 for(let i=0;i<4;i++){
  const a=i*90,rad=a*RAD;
  e.box(output,[11,42,5],[-28*Math.sin(rad),28*Math.cos(rad),74],q(0,0,a),i%2?'#8fb6a2':'#e6bd76');
  e.box(output,[17,18,4],[-43*Math.sin(rad),43*Math.cos(rad),74],q(0,0,a),i%2?'#679989':'#dba25c');
 }
 const bearings=[];
 for(const [o,x] of [[drive,-64]]){
  const joint=e.world.createImpulseJoint(RAPIER.JointData.revolute(vec(x,88,0),vec(),vec(0,0,1)),frame.body,o.body,true);
  joint.setContactsEnabled(true);bearings.push(joint);
 }
 const locks=RAPIER.JointAxesMask.LinY|RAPIER.JointAxesMask.LinZ|RAPIER.JointAxesMask.AngY|RAPIER.JointAxesMask.AngZ;
 const guide=e.world.createImpulseJoint(RAPIER.JointData.generic(vec(0,88,0),vec(),vec(0,0,1),locks),frame.body,middle.body,true);
 guide.setContactsEnabled(true);
 const outputGuide=e.world.createImpulseJoint(RAPIER.JointData.generic(vec(64,88,0),vec(),vec(0,0,1),locks),frame.body,output.body,true);
 outputGuide.setContactsEnabled(true);
 const pieces=[drive,middle,output];
 function angle(o){const v=vec(1,0,0).applyQuaternion(rotation(o));return Math.atan2(v.y,v.x);}
 let previous=pieces.map(angle),turns=[0,0,0],engaged=false;
 const turnWindow=rotationWindow(.35);
 function overlaps(){return [8-Math.abs(position(middle).z-position(drive).z),8-Math.abs(position(middle).z-position(output).z)];}
 e.stepHook=(dt,when)=>{if(when!=='after')return;
  const current=pieces.map(angle);
  for(let i=0;i<3;i++)turns[i]+=Math.atan2(Math.sin(current[i]-previous[i]),Math.cos(current[i]-previous[i]));
  previous=current;
  engaged=overlaps().every(value=>value>0);
  turnWindow.update(turns,engaged);
 };
 e.goal=()=>turnWindow.complete&&e.empty()&&e.quiet([...pieces,cover],1,.05);
 e.diagnostics=()=>({initialOffset,initialOutputOffset,axialOffset:position(middle).z,outputOffset:position(output).z,axialOverlaps:overlaps(),engaged,
  shaftTurns:turns.map(a=>a/RAD),transmittedTurns:turnWindow.progress.map(a=>a/RAD),
  bearings:{contactsEnabled:[...bearings,guide,outputGuide,hinge].every(j=>j.contactsEnabled()),passive:true},
  geometry:{pitchRadius:32,toothCount:16,pressureAngle:20,gearDepth:8},
  approximation:'Original rigid geared windmill, sampled involute tooth contacts, passive ideal bearings and material axial collars. No automatic coupling or alignment.'});
 const submit=e.interface.submit;
 e.interface.submit=a=>a.action==='pick'&&('piece'in a||!Number.isFinite(a.x)||!Number.isFinite(a.y)||a.x<0||a.x>1||a.y<0||a.y>1)?{accepted:false,error:'Pick a visible image coordinate.'}:submit(a);
 e.interface.observe=()=>({feedback:{},text:null});
 e.simulate(.5);return e.interface;
}};
