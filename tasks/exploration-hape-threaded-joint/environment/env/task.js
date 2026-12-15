import {IMAGE_WIDTH,IMAGE_HEIGHT} from './control-layout.js';
import {engine,THREE,RAPIER,vec,q,position,rotation,axis,localOf,localPoint,clamp} from './engine.js';
const panelHoles=[[-26,90],[26,90],[-45,25],[45,25]],wallHoles=[-78,-26,26,78],stripHoles=[-52,0,52];
const holeRadius=7.5,shaftRadius=6,threadLead=4;
function roundedPolygon(corners,trim=3){
 const out=[];for(let i=0;i<corners.length;i++){
  const p=vec(...corners[i]),a=p.clone().add(vec(...corners[(i+corners.length-1)%corners.length]).sub(p).normalize().multiplyScalar(trim));
  const b=p.clone().add(vec(...corners[(i+1)%corners.length]).sub(p).normalize().multiplyScalar(trim));
  for(let j=0;j<=5;j++){const t=j/5,v=a.clone().multiplyScalar((1-t)**2).addScaledVector(p,2*t*(1-t)).addScaledVector(b,t*t);out.push([v.x,v.y]);}
 }return out;
}
export default {id:'spatial-mechanism-hape-threaded-joint',canvas:[IMAGE_WIDTH,IMAGE_HEIGHT],async create({canvas,seed}){
 const e=await engine(canvas,{physicsScale:1000,contactFrequency:400,solverIterations:32,translation:140,rotation:360,moveTime:.7,catchup:.35,releaseTime:.5,waitTime:1,
  handForce:40,handTorque:.8,handAngularFrequency:600,stableTime:.75,density:650,friction:.5,physicsStep:1/960,softCcdPrediction:5,auditSnapshots:true,maxPenetrationMm:.7,
  normalizedPick:true,distance:600,elevation:10,azimuth:20,cameraTarget:[0,30,0],pickable:['box','strip','screw1','screw2','nut1','nut2']});
 e.world.integrationParameters.numInternalPgsIterations=4;
 const box=e.object('box','#258eac',[0,0,0]);e.box(box,[118,8,224],[0,4,0],q(),'#decfa8');
 const endOutline=[[-60,0],[60,0],[65,5],[65,85],...Array.from({length:24},(_,i)=>{const a=(i+1)*Math.PI/24;return [65*Math.cos(a),85+65*Math.sin(a)];}),[-65,5]];
 for(const z of [-116,116])e.perforated(box,endOutline,panelHoles.map(([x,y])=>({x,y,r:holeRadius})),8,[0,0,z]);
 for(const x of [-62,62])e.perforated(box,[[-112,8],[112,8],[112,58],[-112,58]],wallHoles.map(x=>({x,y:33,r:holeRadius})),6,[x,0,0],q(0,90,0),'#e1d6b4');
 e.cylinder(box,8,224,[0,130,0],q(90,0,0),'#a2c82e');
 const initialTilt=seed%2===1?5:-5,hardwareRotation=q(0,90,0);
 const strip=e.object('strip','#d83b36',[56,33,-26],hardwareRotation.clone().multiply(q(0,0,initialTilt)));
 e.perforated(strip,roundedPolygon([[-68,-16],[68,-16],[68,16],[-68,16]]),stripHoles.map(x=>({x,y:0,r:holeRadius})),6);
 function makeScrew(id,color,pos,quat){
  const o=e.object(id,color,pos,quat);e.cylinder(o,shaftRadius,38,[0,0,0],q(90,0,0));e.cylinder(o,14,2,[0,0,20],q(90,0,0));
  const slotAngle=Math.asin(3/14);for(const half of [0,Math.PI])e.perforated(o,Array.from({length:17},(_,i)=>{const a=half+slotAngle+(Math.PI-2*slotAngle)*i/16;return [14*Math.cos(a),14*Math.sin(a)];}),[],2,[0,0,22]);
  const points=Array.from({length:381},(_,i)=>{const z=-19+i*.1,a=(z+19)/4*Math.PI*2;return vec(6.1*Math.cos(a),6.1*Math.sin(a),z).multiplyScalar(.001);});
  const ridge=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),380,.00035,5,false),o.material);ridge.userData.piece=id;o.group.add(ridge);return o;
 }
 function makeNut(id,color,pos,quat){
  const o=e.object(id,color,pos,quat);e.perforated(o,Array.from({length:32},(_,i)=>{const a=i*Math.PI/16;return [14*Math.cos(a),14*Math.sin(a)];}),[{x:0,y:0,r:6.8}],2,[0,0,3]);
  e.perforated(o,roundedPolygon(Array.from({length:6},(_,i)=>{const a=i*Math.PI/3;return [11.5*Math.cos(a),11.5*Math.sin(a)];}),1),[{x:0,y:0,r:6.8}],6,[0,0,-1]);return o;
 }
 const screws=[makeScrew('screw1','#cf4140',[46,33,-26],hardwareRotation),makeScrew('screw2','#e4bc27',[140,14.1,165],hardwareRotation)];
 const nuts=[makeNut('nut1','#cf4140',[49,33,-26],hardwareRotation),makeNut('nut2','#e4bc27',[0,12.1,26],q(90,0,0))];
 // Each nut may engage either compatible screw. IDs never select a valid goal.
 const threads=new Map(),disengagements=[];
 const twist=(s,n)=>{const t=axis(n,vec(1,0,0)).applyQuaternion(rotation(s).invert());return Math.atan2(t.y,t.x);};
 function engage(s,n){
  const delta=localOf(s,position(n));
  const joint=e.world.createImpulseJoint(RAPIER.JointData.generic(
   vec(delta.x,delta.y,0).multiplyScalar(e.physical(1)),vec(),vec(0,0,1),
   RAPIER.JointAxesMask.LinY|RAPIER.JointAxesMask.LinZ),s.body,n.body,true);
  joint.setContactsEnabled(true);
  const guideOffset=localOf(s,localPoint(n,vec(0,0,3))).sub(delta);
  const guide=e.world.createImpulseJoint(RAPIER.JointData.generic(
   vec(delta.x,delta.y,0).add(guideOffset).multiplyScalar(e.physical(1)),vec(0,0,e.physical(3)),vec(0,0,1),
   RAPIER.JointAxesMask.LinY|RAPIER.JointAxesMask.LinZ),s.body,n.body,true);
  guide.setContactsEnabled(true);
  for(const motorAxis of [0,3])joint.rawSet.jointConfigureMotorModel(joint.handle,motorAxis,RAPIER.MotorModel.ForceBased);
  threads.set(n.id,{s,n,offset:delta.z,anchorZ:delta.z,radial:[delta.x,delta.y],last:twist(s,n),angle:0,frictionRest:twist(s,n),joint,guide});
 }
 // Preassembled ordinary thread; no joint or pose constraint on the strip.
 // Both seeds use exactly the same thread geometry. Public reassembly validates
 // the physical starting connection separately from this reset construction.
 engage(screws[0],nuts[0]);
 // A normally tightened starting fastener: a small real thread advance supplies
 // clamp preload. The strip remains a free rigid body with ordinary contacts.
 const startingThread=threads.get('nut1');
 startingThread.angle=.03;
 e.stepHook=(dt,when)=>{
  if(when!=='before')return;
  for(const n of nuts)if(!threads.has(n.id))for(const s of screws){
   if([...threads.values()].some(t=>t.s===s))continue;
   const delta=localOf(s,position(n)),parallel=axis(s,vec(0,0,1)).dot(axis(n,vec(0,0,1)));
   if(Math.hypot(delta.x,delta.y)+4*Math.sqrt(Math.max(0,1-parallel*parallel))<.7&&Math.abs(parallel)>.995&&delta.z>=-22.95&&delta.z<=-21.25){engage(s,n);break;}
  }
  for(const [id,t] of threads){
   const {s,n}=t,angle=twist(s,n),change=Math.atan2(Math.sin(angle-t.last),Math.cos(angle-t.last));t.angle+=change;t.last=angle;
   const goal=t.offset+threadLead*t.angle/(2*Math.PI);
   if(goal<-23.005){e.world.removeImpulseJoint(t.joint,true);e.world.removeImpulseJoint(t.guide,true);threads.delete(id);disengagements.push({nut:n.id,screw:s.id,time:e.elapsed});continue;}
   const actual=localOf(s,position(n)).z;
   const anchorZ=Math.min(15,goal),leadMetres=threadLead/1000/(2*Math.PI);
   const axialStiffness=50000,axialError=(anchorZ-actual)/1000;
   const helixStiffness=axialStiffness*leadMetres*leadMetres;
   const frictionError=Math.atan2(Math.sin(angle-t.frictionRest),Math.cos(angle-t.frictionRest));
   t.frictionRest=angle-clamp(frictionError,-.02,.02);
   // A compliant screw pair: axial thread error produces both axial force and
   // its reciprocal torque. Coulomb-like thread friction rises with that load.
   const normalLoad=Math.abs(axialStiffness*axialError);
   const frictionStiffness=.005+normalLoad*.5*.006/.02;
   const stiffness=helixStiffness+frictionStiffness;
   const torque=frictionStiffness*Math.atan2(Math.sin(angle-t.frictionRest),Math.cos(angle-t.frictionRest))+helixStiffness*axialError/leadMetres;
   // Velocity form makes the same torsional spring valid with either nut face
   // entering first. Implicit damping avoids an angle singularity at a flip.
   const damping=.00005+stiffness*dt;
   t.joint.rawSet.jointConfigureMotorPosition(t.joint.handle,0,e.physical(anchorZ),axialStiffness,5);
   t.joint.rawSet.jointConfigureMotorVelocity(t.joint.handle,3,-torque/damping,damping*s.physicsScale**2);
   t.anchorZ=anchorZ;
  }
 };
 e.beforeServo=()=>{
  for(const t of threads.values())for(const h of Object.values(e.hands))if(h?.id===t.n.id){
   const d=axis(t.s,vec(0,0,1)),axial=vec().copy(t.n.body.translation());
   h.target.addScaledVector(d,axial.sub(h.target).dot(d));
  }
 };
 let lastFits=[];
 function connectionFits(t){
  const {s,n}=t,d=axis(s,vec(0,0,1));
  if(Math.abs(d.dot(axis(box,vec(1,0,0))))<.97||Math.abs(d.dot(axis(strip,vec(0,0,1))))<.97)return [];
  const matches=[];
  for(const side of [-1,1])for(const u of wallHoles)for(const sh of stripHoles){
   const b=localOf(s,localPoint(box,vec(side*62,33,u))),p=localOf(s,localPoint(strip,vec(sh,0,0)));
   if(Math.hypot(b.x,b.y)>holeRadius-shaftRadius+.35||Math.hypot(p.x,p.y)>holeRadius-shaftRadius+.35)continue;
   const low=Math.min(b.z-3,p.z-3),high=Math.max(b.z+3,p.z+3);if(low<-17||high>20)continue;
   const headPiece=b.z>p.z?box:strip,nutPiece=b.z>p.z?strip:box;
   const contacts={head:e.touching(s,headPiece,.03,d.clone().negate()),nut:e.touching(n,nutPiece,.03,d),plates:e.touching(headPiece,nutPiece,.03,d.clone().negate())};
   if(contacts.head&&contacts.nut&&contacts.plates)matches.push({screw:s.id,nut:n.id,side,wallHole:u,stripHole:sh,contacts});
  }return matches;
 }
 function fit(){
  lastFits=[...threads.values()].map(connectionFits);if(lastFits.length<2)return null;
  for(const a of lastFits[0])for(const b of lastFits[1])if(a.side===b.side&&a.wallHole!==b.wallHole&&a.stripHole!==b.stripHole)return [a,b];return null;
 }
 e.goal=()=>e.empty()&&fit()!==null&&e.quiet([box,strip,...screws,...nuts]);
 e.diagnostics=()=>{
  const direction=axis(strip,vec(1,0,0)).applyQuaternion(rotation(box).invert()),seated=fit();
  return {seed,initialTilt,stripTilt:Math.atan2(direction.y,-direction.z)*180/Math.PI,seated,lastFits,
   threads:[...threads.values()].map(t=>({screw:t.s.id,nut:t.n.id,turns:t.angle/(2*Math.PI),offset:t.offset,anchorZ:t.anchorZ})),disengagements:disengagements.slice(),
   wallHoleWorld:wallHoles.map(u=>localPoint(box,vec(62,33,u)).toArray()),stripHoleWorld:stripHoles.map(u=>localPoint(strip,vec(u,0,0)).toArray()),nutEntry:screws.map(s=>localPoint(s,vec(0,0,-22)).toArray())};
 };
 e.simulate(.5);return e.interface;
}};
