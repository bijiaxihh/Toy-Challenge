import {engine,THREE,RAPIER,vec,q,position,rotation,localPoint,localOf} from './engine.js';
const SLOT=[-42,0,42],ID='exploration-divider-box-sliding-slot';
const EDGES=[[0,1],[0,2],[0,4],[1,3],[1,5],[2,3],[2,6],[3,7],[4,5],[4,6],[5,7],[6,7]];
export default {id:ID,canvas:[960,720],async create({canvas,seed}){
 const initialOffset=(Math.max(1,Math.trunc(seed))%2?1:-1)*8;
 const e=await engine(canvas,{physicsScale:1000,physicsStep:1/3840,solverIterations:64,contactFrequency:600,
  softCcdPrediction:2,maxPenetrationMm:.3,auditInterval:1/60,translation:50,rotation:90,moveTime:1,
  catchup:.35,releaseTime:2,waitTime:2,stableTime:.4,normalizedPick:true,handForce:1.2,handTorque:.035,handFrequency:90,
  density:650,friction:.7,tableX:600,tableZ:460,cameraTarget:[20,25,42],distance:570,elevation:48,azimuth:18,
  pickable:['base','A','B','C','lid','receiver','latch']});
 const pieces=[];
 const make=(id,color,p,quat=q())=>{const o=e.object(id,color,p,quat);o.parts=[];pieces.push(o);return o;};
 const solid=(o,size,p,color)=>{o.parts.push({size,center:p});return e.box(o,size,p,q(),color);};
 const base=make('base','#bc8c59',[0,0,0]);
 solid(base,[176,4,210],[0,2,53]);base.colliders.at(-1).setFriction(1.2);
 for(const x of [-86,86])solid(base,[4,60,104],[x,34,0]);
 solid(base,[168,60,4],[0,34,-50]);
 // Front wall is actual material around three 7 mm-wide open insertion slots.
 const boundaries=[[-84,-45.5],[-38.5,-3.5],[3.5,38.5],[45.5,84]];
 for(const [a,b] of boundaries)solid(base,[b-a,45.5,4],[(a+b)/2,26.75,50]);
 solid(base,[168,14.5,4],[0,56.75,50]);
 for(const x of SLOT)for(const dx of [-4.5,4.5]){
  solid(base,[2,12,98],[x+dx,10,96],'#9d734a');
  solid(base,[2,44,12],[x+dx,26,42],'#9d734a');
 }
 function receiverGeometry(o,x=0){
  for(const dx of [-8.5,8.5])solid(o,[10,44,14],[x+dx,0,1],'#548f90');
  solid(o,[27,44,3],[x,0,-6.5],'#548f90');
 }
 // Fixed receivers are identical receiving geometry, rigidly built into the box.
 for(const x of [-42,42]){
  for(const dx of [-8.5,8.5])solid(base,[10,44,14],[x+dx,26,-39],'#8e765b');
  solid(base,[27,44,3],[x,26,-46.5],'#8e765b');
 }
 const receiver=make('receiver','#548f90',[initialOffset,26,-40]);receiverGeometry(receiver);
 // Visible square-section rail and matching captured sleeve. No motor or spring.
 solid(base,[52,2,2],[0,54,-43],'#d1b775');
 for(const x of [-28,28])solid(base,[4,52,10],[x,30,-43],'#9d734a');
 for(const y of [25.5,30.5])solid(receiver,[8,2,7],[0,y,-3],'#4d777b');
 for(const z of [-5.5,-.5])solid(receiver,[8,3,2],[0,28,z],'#4d777b');
 solid(receiver,[8,3,3],[0,23.5,-6.5],'#4d777b');
 solid(receiver,[12,3,8],[0,34,-3],'#78b4a8');
 const joint=e.world.createImpulseJoint(RAPIER.JointData.prismatic(vec(0,26,-40),vec(),vec(1,0,0)),base.body,receiver.body,true);
 joint.setContactsEnabled(true);joint.setLimits(-12.5,12.5);
 // Rigid indexed locking strip. The pre-seated divider's ear fits either
 // starting recess or the central assembly recess; material teeth block travel.
 solid(receiver,[8,4,13],[0,27,4.5],'#548f90');
 const registration=[34,42,50], halfOpening=3.5;
 let edge=-4;
 for(const center of registration){
  solid(receiver,[center-halfOpening-edge,4,6],[(edge+center-halfOpening)/2,27,9],'#548f90');
  edge=center+halfOpening;
 }
 solid(receiver,[60-edge,4,6],[(edge+60)/2,27,9],'#548f90');
 // A narrow backing spine joins the teeth while the front-open recesses
 // let the ear leave along the normal withdrawal direction.
 solid(receiver,[64,4,3],[28,27,4.5],'#548f90');
 const panels=[...'ABC'].map((id,i)=>{
  const o=make(id,['#218cbd','#46a16b','#e37c4f'][i],[SLOT[i],26.05,i===2?2.1:88]);solid(o,[3,44,94],[0,0,0]);return o;
 });
 // C's fixing ear is part of the same rigid divider, above its upper edge.
 solid(panels[2],[3,8,4],[0,26,-33],'#e37c4f');
 const lid=make('lid','#d8ac73',[0,64,0]);
 solid(lid,[184,4,112],[0,2,0]);
 for(const x of [-90.5,90.5])solid(lid,[3,10,112],[x,-5,0]);
 for(const z of [-54.5,54.5])solid(lid,[178,10,3],[0,-5,z]);
 // Rear cover hinge. The visible alternating knuckles and passive joint
 // constrain the cover to ordinary opening/closing; there is no latch flag.
 for(const x of [-22,22])solid(base,[8,4,10],[x,50,-54],'#8e765b');
 e.cylinder(base,2.5,70,[0,52,-58],q(0,0,90),'#8a9898');
 for(const x of [-47,47]){
  solid(lid,[12,12,4],[x,-6,-58],'#8a9898');
  e.cylinder(lid,2.5,20,[x,-12,-58],q(0,0,90),'#708080');
 }
 const hinge=e.world.createImpulseJoint(RAPIER.JointData.revolute(vec(0,52,-58),vec(0,-12,-58),vec(1,0,0)),base.body,lid.body,true);
 hinge.setContactsEnabled(true);hinge.setLimits(-110*Math.PI/180,5*Math.PI/180);
 // A square-hole keeper is rigidly attached to the front of the cover.
 // The 4 mm bolt runs inside a 7 mm clear opening. Actual material contact
 // blocks the cover's arc until the bolt clears the keeper sideways.
 function loop(o,x,y,z,length,color){
  for(const dy of [-5.25,5.25])solid(o,[length,3.5,14],[x,y+dy,z],color);
  for(const dz of [-5.25,5.25])solid(o,[length,7,3.5],[x,y,z+dz],color);
 }
 loop(lid,0,-3,64,8,'#8a9898');
 solid(lid,[8,3,11],[0,2.5,60.5],'#8a9898');
 // Guide and mounting bracket are outside the box, above the insertion mouths.
 loop(base,-21,61,64,16,'#8a9898');
 solid(base,[12,8,8],[-21,50,64],'#8a9898');
 solid(base,[12,4,20],[-21,48,58],'#8a9898');
 const latch=make('latch','#a76b43',[-42,61,64]);
 solid(latch,[45,4,4],[25.5,0,0],'#bd8657');
 solid(latch,[6,12,14],[0,0,0],'#a76b43');
 for(const z of [-4,0,4])solid(latch,[2,13,1],[0,0,z],'#cf9b6b');
 const latchJoint=e.world.createImpulseJoint(RAPIER.JointData.prismatic(vec(-42,61,64),vec(),vec(1,0,0)),base.body,latch.body,true);
 latchJoint.setContactsEnabled(true);latchJoint.setLimits(-20,0);
 // Exterior target only: it does not reveal the currently hidden receiver offset.
 const reference=new THREE.Scene();reference.background=new THREE.Color('#faf7ef');
 reference.add(new THREE.HemisphereLight('#fff','#bba785',3));const light=new THREE.DirectionalLight('#fff',2);light.position.set(.2,.4,.3);reference.add(light);
 for(const o of pieces){const clone=o.group.clone(true);clone.quaternion.copy(q());const i=panels.indexOf(o),p=o===base?[0,0,0]:o===receiver?[0,26,-40]:o===lid?[0,64,0]:o===latch?[-42,61,64]:[SLOT[i],26,2];clone.position.copy(vec(...p).multiplyScalar(.001));reference.add(clone);}
 const camera=new THREE.PerspectiveCamera(38,1,.001,3);camera.position.set(.31,.28,.44);camera.lookAt(0,.03,.045);e.reference={scene:reference,camera};
 function corners(o,frame){const p=[];for(const x of [-1.5,1.5])for(const y of [-22,22])for(const z of [-47,47])p.push(localOf(frame,localPoint(o,vec(x,y,z))));return p;}
 function atZ(points,z){const out=[];for(const [a,b] of EDGES){const p=points[a],r=points[b],d=r.z-p.z;if(Math.abs(d)<1e-8){if(Math.abs(p.z-z)<1e-6)out.push(p,r);continue;}const t=(z-p.z)/d;if(t>=-1e-8&&t<=1+1e-8)out.push(p.clone().lerp(r,t));}return out;}
 function panelFit(o,index){
  const ps=corners(o,base),low=Math.min(...ps.map(p=>p.y)),high=Math.max(...ps.map(p=>p.y));
  const front=[38,46,48.5].every(z=>{const sec=atZ(ps,z);return sec.length>=3&&sec.every(p=>Math.abs(p.x-SLOT[index])<=3.55&&p.y>=3.8&&p.y<=49.55);});
  const rs=index===1?corners(o,receiver):ps.map(p=>p.clone().sub(vec(SLOT[index],26,-40)));
  const nose=Math.min(...rs.map(p=>p.z));
  const rear=nose>=-5.3&&nose<=-2&&[-1,2,5].every(z=>{const sec=atZ(rs,z);return sec.length>=3&&sec.every(p=>Math.abs(p.x)<=3.55&&p.y>=-22.3&&p.y<=22.3);});
  return {seated:front&&rear&&low>=3.8&&low<=4.3&&high<=48.3&&e.supports(base,o),front,rear,nose,bottom:low};
 }
 function lidFit(){const rim=[];for(const x of [-88,88])for(const z of [-52,52])rim.push(localOf(lid,localPoint(base,vec(x,64,z))));return rim.every(p=>Math.abs(p.x)<=89.05&&Math.abs(p.z)<=53.05&&p.y>=-.25&&p.y<=.2)&&e.supports(base,lid);}
 function assembly(){const fits=panels.map(o=>SLOT.map((_,i)=>panelFit(o,i)));return {fits,slots:fits.map(row=>row.findIndex(v=>v.seated)),lidSeated:lidFit(),baseSupported:e.supports(e.table,base)};}
 let last=-Infinity,cached=false;
 e.goal=()=>{if(!e.empty()){last=-Infinity;return false;}const now=e.interface.time();if(now-last<1/60-1e-10)return cached;last=now;const a=assembly();return cached=a.slots.every(i=>i>=0)&&new Set(a.slots).size===3&&a.lidSeated&&a.baseSupported&&e.quiet(pieces,1,.04);};
 e.stepHook=(dt,when)=>{if(when==='after'&&pieces.some(o=>position(o).y<-25))e.fail('A part fell off the table.');};
 e.diagnostics=()=>({seed,initialOffset,assembly:assembly(),receiverLocal:localOf(base,position(receiver)).toArray(),cover:{hinged:true,hingeAxis:[0,52,-58],latchLocal:localOf(base,position(latch)).toArray(),boltWidth:4,keeperOpening:7},rail:{limits:[joint.limitsMin(),joint.limitsMax()],contactsEnabled:joint.contactsEnabled(),passive:true},geometry:{slots:SLOT,box:[176,64,104],panel:[3,44,94],frontWidth:7,receiverWidth:7},interlock:{registrationCenters:registration,openingWidth:halfOpening*2,earLocal:[0,26,-33]},approximation:'Rigid engineering toy with a material locking strip and divider ear; passive prismatic guide, finite-force dynamic grips. Material bolt and keeper restrain the hinged lid. No snap, motor, jam flag, or software opening prerequisite.'});
 const submit=e.interface.submit;
 e.interface.submit=a=>{if(a.action==='pick'&&('piece' in a||!Number.isFinite(a.x)||!Number.isFinite(a.y)||a.x<0||a.x>1||a.y<0||a.y>1))return {accepted:false,error:'Pick a visible image coordinate.'};return submit(a);};
 e.interface.observe=()=>({feedback:{},text:null});
 e.interface.controls.hint='点击可见零件拿住；拖动平移，Alt＋拖动升降，Shift＋拖动旋转。空格放手，右键观察；1/2 切换手。';
 e.simulate(1);return e.interface;
}};
