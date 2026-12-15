import {engine,THREE,RAPIER,vec,q,position,rotation,localPoint,localOf} from './engine.js';
const ID='exploration-rotating-pen-holder',RAD=Math.PI/180;
const EDGES=[[0,1],[0,2],[0,4],[1,3],[1,5],[2,3],[2,6],[3,7],[4,5],[4,6],[5,7],[6,7]];
const FACES=[[0,3,2],[0,2,1],[4,5,6],[4,6,7],[0,1,5],[0,5,4],[1,2,6],[1,6,5],[2,3,7],[2,7,6],[3,0,4],[3,4,7]];
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
export default {id:ID,canvas:[960,720],async create({canvas,seed}){
 const variant=(Math.max(1,Math.trunc(seed))-1)%4;
 const offset=[30,-30,30,-30][variant], coreOffset=[-45,45,45,-45][variant];
 const e=await engine(canvas,{physicsScale:1000,physicsStep:1/960,solverIterations:48,contactFrequency:600,
  softCcdPrediction:0,maxPenetrationMm:.3,auditInterval:1/60,translation:50,rotation:60,moveTime:1,
  catchup:.4,releaseTime:2,waitTime:2,stableTime:.4,normalizedPick:true,handForce:3,handTorque:.1,handFrequency:90,
  density:650,friction:.8,tableX:660,tableZ:610,cameraTarget:[0,45,38],distance:670,elevation:24,azimuth:12,
  pickable:['foot','holder','liner','core','ruler']});
 const foot=e.object('foot','#a47858',[0,0,0]);
 e.cylinder(foot,85,8,[0,4,0]);
 for(const c of foot.colliders)c.setFriction(1.2);
 // Rounded thrust buttons support the turntable. The capped axle fits inside a
 // blind underside recess: its capture never obstructs the strip above the floor.
 for(const angle of [0,120,240]){e.capsule(foot,4,0,[24*Math.sin(angle*RAD),6,24*Math.cos(angle*RAD)],q(),'#aab5a8');foot.colliders.at(-1).setFriction(.08);foot.colliders.at(-1).setFrictionCombineRule(RAPIER.CoefficientCombineRule.Min);}
 e.cylinder(foot,4,3,[0,9.5,0]);e.cylinder(foot,7,1,[0,11.5,0]);
 const holder=e.object('holder','#d69b6e',[0,0,0]);
 ringBand(holder,8,72,10,13,null);
 ringBand(holder,4.5,8,10,10.5,null);
 // A single continuous top surface avoids false edge catches where coplanar
 // convex partitions meet. The blind axle recess remains below this roof.
 e.cylinder(holder,72,1,[0,13.5,0]);
 e.box(holder,[42,4,154],[0,12,141],q(),'#bd835c');
 for(const x of [-7.5,7.5])e.box(holder,[3,8,150],[x,18,139],q(),'#9a6245');
 e.box(holder,[42,14,3],[0,21,-66.5],q(),'#9a6245');
 function sector(o,inner,outer,y0,y1,a,b,color){
  const points=[];for(const y of [y0,y1])for(const [r,t] of [[inner,a],[outer,a],[outer,b],[inner,b]])points.push([r*Math.sin(t),y,r*Math.cos(t)]);
  e.convex(o,points,FACES,[0,0,0],q(),color);
 }
 function ringBand(o,inner,outer,y0,y1,skip,color,count=48){
  for(let i=0;i<count;i++){const a=i*2*Math.PI/count,b=(i+1)*2*Math.PI/count,angle=wrap((a+b)/2);if(skip?.(angle))continue;sector(o,inner,outer,y0,y1,a,b,color);}
 }
 const front=a=>Math.abs(a)<8*RAD,back=a=>Math.abs(wrap(a-Math.PI))<38*RAD;
 ringBand(holder,64,68,14,38,a=>front(a)||back(a));
 ringBand(holder,64,68,38,78,back);
 ringBand(holder,64,68,78,103,null);
 ringBand(holder,60,70,103,107,null,'#edc89c');
 // No decorative screen or invisible geometry: the back window is genuinely open.
 const liner=e.object('liner','#4a999c',[0,0,0],q(0,offset,0));
 const passage=a=>Math.abs(a)<8*RAD||Math.abs(wrap(a-Math.PI))<8*RAD;
 ringBand(liner,54,58,14.5,38,passage);
 ringBand(liner,54,58,38,102,null);
 ringBand(liner,58,62,99,101,null);
 ringBand(liner,52,59,102,110,null,'#82c6ba');
 // Supported on three small feet; floor friction can carry it during slow holder turns.
 for(const angle of [90,210,330])e.box(liner,[3,.5,3],[56*Math.sin(angle*RAD),14.25,56*Math.cos(angle*RAD)]);
 // Continuous circular rims are graspable without external orientation markers.
 // Independent inner sleeve. Its wider angular aperture preserves the first
 // sleeve's linear clearance at the smaller radius; it is not a tighter target.
 const core=e.object('core','#c87969',[0,0,0],q(0,coreOffset,0));
 const corePassage=a=>Math.abs(a)<11.3*RAD||Math.abs(wrap(a-Math.PI))<11.3*RAD;
 ringBand(core,36,40,14.5,38,corePassage,undefined,64);
 ringBand(core,36,40,38,120,null,undefined,64);
 // The flange fits within the teal wall and catches beneath its top lip.
 ringBand(core,40,53,100,101,null,undefined,64);
 ringBand(core,34,41,120,128,null,'#e6b09a',64);
 for(const angle of [90,210,330])e.box(core,[3,.5,3],[38*Math.sin(angle*RAD),14.25,38*Math.cos(angle*RAD)]);
 // Ideal radial guides leave yaw AND axial travel free. Actual pads/feet and
 // flanges carry gravity and limit axial travel; fixing Y as well would preload
 // the coplanar contact supports and spuriously lock the bearings by friction.
 // Rapier's supplied axis is joint-frame X, so these four locks leave world Y free.
 const locks=RAPIER.JointAxesMask.LinY|RAPIER.JointAxesMask.LinZ|RAPIER.JointAxesMask.AngY|RAPIER.JointAxesMask.AngZ;
 const outerJoint=e.world.createImpulseJoint(RAPIER.JointData.generic(vec(),vec(),vec(0,1,0),locks),foot.body,holder.body,true);
 const innerJoint=e.world.createImpulseJoint(RAPIER.JointData.generic(vec(),vec(),vec(0,1,0),locks),holder.body,liner.body,true);
 const coreJoint=e.world.createImpulseJoint(RAPIER.JointData.generic(vec(),vec(),vec(0,1,0),locks),holder.body,core.body,true);
 outerJoint.setContactsEnabled(true);innerJoint.setContactsEnabled(true);coreJoint.setContactsEnabled(true);
 const ruler=e.object('ruler','#e9c553',[0,23.1,142]);e.box(ruler,[6,18,138]);
 // Raised grip at the trailing end; actual collision geometry, always outside when seated.
 e.box(ruler,[10,21,4],[0,1.5,67],q(),'#d0a12d');
 const pieces=[foot,holder,liner,core,ruler];
 const reference=new THREE.Scene();reference.background=new THREE.Color('#fbf7ed');reference.add(new THREE.HemisphereLight('#fff','#aa9276',3));
 const lamp=new THREE.DirectionalLight('#fff',2);lamp.position.set(.3,.5,.4);reference.add(lamp);
 for(const o of pieces){const clone=o.group.clone(true);clone.quaternion.copy(q());clone.position.copy(vec(0,o===ruler?23:0,o===ruler?6:0).multiplyScalar(.001));reference.add(clone);}
 const rc=new THREE.PerspectiveCamera(40,1,.001,3);rc.position.set(.32,.26,.49);rc.lookAt(0,.04,.04);e.reference={scene:reference,camera:rc};
 function corners(frame){const out=[];for(const x of [-3,3])for(const y of [-9,9])for(const z of [-69,69])out.push(localOf(frame,localPoint(ruler,vec(x,y,z))));return out;}
 function section(ps,z){const out=[];for(const [i,j]of EDGES){const a=ps[i],b=ps[j],d=b.z-a.z;if(Math.abs(d)<1e-9){if(Math.abs(a.z-z)<1e-7)out.push(a,b);continue;}const t=(z-a.z)/d;if(t>=0&&t<=1)out.push(a.clone().lerp(b,t));}return out;}
 function yaw(o){const v=vec(0,0,1).applyQuaternion(rotation(o));return Math.atan2(v.x,v.z)/RAD;}
 function fits(){
  const outer=corners(holder),inner=corners(liner),deep=corners(core),nose=Math.min(...outer.map(p=>p.z)),bottom=Math.min(...outer.map(p=>p.y));
  // A rectangular strip crosses the full radial wall thickness within the real
  // wedge apertures. Tolerances are smaller than the declared contact audit limit.
  const inside=(ps,z,half=7.5)=>{const s=section(ps,z);return s.length>=3&&s.every(p=>Math.abs(p.x)<=Math.abs(p.z)*Math.tan(half*RAD)+.05&&p.y>=13.8&&p.y<=38.05);};
  const near=inside(outer,65)&&inside(outer,67),bothInner=[-57,-55,55,57].every(z=>inside(inner,z));
  const bothCore=[-39,-37,37,39].every(z=>inside(deep,z,11.25));
  const seated=nose>=-65.3&&nose<=-62&&bottom>=13.8&&bottom<=14.4;
  return {front:near,inner:bothInner,core:bothCore,depth:seated,nose,bottom,supported:e.supports(holder,ruler),holderSupported:e.supports(foot,holder),footSupported:e.supports(e.table,foot)};
 }
 let last=-Infinity,cached=false;
 e.goal=()=>{if(!e.empty()){last=-Infinity;return false;}const time=e.interface.time();if(time-last<1/60)return cached;last=time;const f=fits();return cached=f.front&&f.inner&&f.core&&f.depth&&f.supported&&f.holderSupported&&f.footSupported&&e.quiet(pieces,1,.04);};
 e.stepHook=(dt,when)=>{if(when==='after'&&pieces.some(o=>position(o).y<-25))e.fail('A part fell off the table.');};
 e.diagnostics=()=>({seed,initialOffset:offset,initialCoreOffset:coreOffset,fit:fits(),angles:{holder:yaw(holder),liner:yaw(liner),relative:wrap((yaw(liner)-yaw(holder))*RAD)/RAD,core:yaw(core),coreRelative:wrap((yaw(core)-yaw(holder))*RAD)/RAD},
  bearings:{outerContacts:outerJoint.contactsEnabled(),innerContacts:innerJoint.contactsEnabled(),coreContacts:coreJoint.contactsEnabled(),passive:true},geometry:{ruler:[6,18,138],outerRadii:[64,68],innerRadii:[54,58],coreRadii:[36,40],coreSlotDegrees:22.5,slotDegrees:15,rearWindowDegrees:75},
  approximation:'Original rotating desk toy. Rigid faceted walls, passive radial guides with physical thrust pads and retaining flanges, finite-force grips; no automatic registration.'});
 const submit=e.interface.submit;e.interface.submit=a=>a.action==='pick'&&('piece'in a||!Number.isFinite(a.x)||!Number.isFinite(a.y)||a.x<0||a.x>1||a.y<0||a.y>1)?{accepted:false,error:'Pick a visible image coordinate.'}:submit(a);
 e.interface.observe=()=>({feedback:{},text:null});
 e.simulate(1);return e.interface;
}};
