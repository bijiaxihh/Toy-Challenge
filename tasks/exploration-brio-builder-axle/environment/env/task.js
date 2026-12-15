import {functionalScore} from './score.js';
import {engine,THREE as T,RAPIER,vec,q,position,rotation,axis,localPoint,localOf,clamp} from './engine.js';
const p=20, rr=24, width=16, thick=8, bore=3.8, shaft=3, span=60, apex=vec(20,rr+Math.sqrt(8)*p,0), F=vec(0,rr,0);
export default {id:'exploration-brio-builder-axle',canvas:[960,720],async create({canvas,seed=1}){
 const pair=seed%2===1?1:2,theta=Math.asin((pair===1?1:3)/6)-Math.asin(1/3);
 const e=await engine(canvas,{gripMotors:true,auditSnapshots:true,auditInterval:.05,physicsScale:1000,contactFrequency:350,solverIterations:32,translation:90,rotation:360,moveTime:.65,catchup:.3,releaseTime:.45,waitTime:1,handForce:30,handTorque:.35,handAngularFrequency:1200,stableTime:1,density:650,friction:.6,physicsStep:1/960,softCcdPrediction:2,normalizedPick:true,distance:470,elevation:12,azimuth:-15,cameraTarget:[75,45,30],tableX:700,tableZ:500});
 e.world.integrationParameters.numInternalPgsIterations=4;
 const transform=q(),offset=vec();
 function world(v){return v.clone().applyQuaternion(transform).add(offset);}
 function object(id,color,pos=vec(),rot=q()){return e.object(id,color,world(pos).toArray(),transform.clone().multiply(rot));}
 function strip(o,start,end,z=0,color='#d9b078'){const d=end.clone().sub(start),len=d.length(),rot=q(0,0,Math.atan2(d.y,d.x)*180/Math.PI);e.perforated(o,[[-9,-8],[len+9,-8],[len+9,8],[-9,8]],Array.from({length:4},(_,i)=>({x:len*i/3,y:0,r:bore})),thick,[start.x,start.y,z],rot,color);}
 function cyl(o,r,len,pos,color){e.cylinder(o,r,len,pos,q(90,0,0),color);}
 const body=object('near-frame','#d8b27b');
 // Structural side panel, a source-visible perforated plate type; 4 by 3 bore pattern is approximate.
 e.perforated(body,[[-10,8],[70,8],[70,72],[-10,72]],Array.from({length:12},(_,i)=>({x:(i%4)*p,y:rr+Math.floor(i/4)*p,r:bore})),8,[0,0,35]);
 strip(body,F,apex,43);strip(body,vec(40,rr,0),apex,51);
 for(const pt of [vec(40,rr,0)]){cyl(body,3,26,[pt.x,pt.y,46],'#2d8bbc');cyl(body,6,3,[pt.x,pt.y,60],'#2d8bbc');}
 // Upper transverse native rod; the far brace rotates about its axis.
 cyl(body,3,104,[apex.x,apex.y,0],'#cb3431');
 cyl(body,6,3,[apex.x,apex.y,-53],'#2d8bbc');cyl(body,6,3,[apex.x,apex.y,55],'#2d8bbc');
 const rail=object('far-rail','#cea165',F.clone().add(vec(0,0,-35)),q(0,0,theta*180/Math.PI));
 strip(rail,vec(),vec(span,0,0));
 const b=(pair===1?1:3)*p,lower=F.clone().add(vec(b*Math.cos(theta),b*Math.sin(theta),0));
 const angle=Math.atan2(lower.y-apex.y,lower.x-apex.x);
 const brace=object('brace','#d8b27b',apex.clone().add(vec(0,0,-44)),q(0,0,angle*180/Math.PI));strip(brace,vec(),vec(span,0,0));
 function revolute(a,b,pa,pb,axisLocal=vec(0,0,1)){const j=e.world.createImpulseJoint(RAPIER.JointData.revolute(pa.clone().multiplyScalar(e.physical(1)),pb.clone().multiplyScalar(e.physical(1)),axisLocal),a.body,b.body,true);j.setContactsEnabled(true);return j;}
 // Native axle bearings approximated as analytic pin joints with the same visible bore centers/axes.
 revolute(body,rail,vec(0,rr,-35),vec());revolute(body,brace,apex.clone().add(vec(0,0,-44)),vec());
 function wheel(o,z,open=false){e.ring(o,rr-5,rr,12,[0,0,z],q(),'#25252a');e.ring(o,4,rr-5,10,[0,0,z],q(),'#d33330');if(open)e.ring(o,3.3,5,14,[0,0,z],q(),'#24252b');else cyl(o,5,14,[0,0,z],'#24252b');}
 function axle(id,pos,both){const o=object(id,'#ce3231',pos);cyl(o,shaft,148,[0,0,0]);wheel(o,70);if(both)wheel(o,-70);return o;}
 const front=axle('front-axle',F.clone(),true);revolute(body,front,vec(0,rr,0),vec());
 const rear=axle('rear-axle',vec(60,rr,50),false),wheelLoose=object('loose-wheel','#ce3330',vec(60,rr,-110));wheel(wheelLoose,0,true);
 function bolt(id,pos){const o=object(id,'#2b95c4',pos);cyl(o,3,24,[0,0,0]);cyl(o,6,3,[0,0,13.5]);e.box(o,[9,1.5,1.5],[0,0,15.3],q(),'#1976a5');e.box(o,[1.5,9,1.5],[0,0,15.3],q(),'#1976a5');return o;}
 let boltBody=null,nutBody=null;
 {boltBody=bolt('repair-bolt',lower.clone().add(vec(0,0,-43)));nutBody=object('repair-nut','#606b72',lower.clone().add(vec(0,0,-51)));e.perforated(nutBody,Array.from({length:6},(_,i)=>[6*Math.cos(i*Math.PI/3),6*Math.sin(i*Math.PI/3)]),[{x:0,y:0,r:3.3}],6);}
 // The repair fastener uses ordinary contact plus an analytic reversible thread.
 const threads=new Map(),threadLead=2,twist=(s,n)=>{const t=axis(n,vec(1,0,0)).applyQuaternion(rotation(s).invert());return Math.atan2(t.y,t.x);};
 function engage(s,n){const d=localOf(s,position(n)),joint=e.world.createImpulseJoint(RAPIER.JointData.generic(vec(d.x,d.y,0).multiplyScalar(e.physical(1)),vec(),vec(0,0,1),RAPIER.JointAxesMask.LinY|RAPIER.JointAxesMask.LinZ),s.body,n.body,true);joint.setContactsEnabled(true);const guide=e.world.createImpulseJoint(RAPIER.JointData.generic(vec(d.x,d.y,3).multiplyScalar(e.physical(1)),vec(0,0,e.physical(3)),vec(0,0,1),RAPIER.JointAxesMask.LinY|RAPIER.JointAxesMask.LinZ),s.body,n.body,true);guide.setContactsEnabled(true);for(const i of [0,3])joint.rawSet.jointConfigureMotorModel(joint.handle,i,RAPIER.MotorModel.ForceBased);threads.set(n.id,{s,n,offset:d.z,last:twist(s,n),angle:0,frictionRest:twist(s,n),joint,guide});}
 if(nutBody){engage(boltBody,nutBody);threads.get(nutBody.id).angle=.06;}
 e.stepHook=(dt,when)=>{if(when!=='before')return;if(!threads.has(nutBody.id)){const delta=localOf(boltBody,position(nutBody)),parallel=Math.abs(axis(boltBody,vec(0,0,1)).dot(axis(nutBody,vec(0,0,1))));if(Math.hypot(delta.x,delta.y)+3*Math.sqrt(Math.max(0,1-parallel*parallel))<.3&&parallel>.995&&delta.z>=-14.95&&delta.z<=-14.35)engage(boltBody,nutBody);}for(const [id,t] of threads){const {s,n}=t,a=twist(s,n),d=Math.atan2(Math.sin(a-t.last),Math.cos(a-t.last));t.angle+=d;t.last=a;const goal=t.offset+threadLead*t.angle/(2*Math.PI);if(goal<-15.1){e.world.removeImpulseJoint(t.joint,true);e.world.removeImpulseJoint(t.guide,true);threads.delete(id);continue;}const actual=localOf(s,position(n)).z,lead=threadLead/1000/(2*Math.PI),k=50000,err=(Math.min(10,goal)-actual)/1000,helix=k*lead*lead,frictionError=Math.atan2(Math.sin(a-t.frictionRest),Math.cos(a-t.frictionRest));t.frictionRest=a-clamp(frictionError,-.02,.02);const load=Math.abs(k*err),kf=.003+load*.5*.003/.02,stiff=helix+kf,torque=kf*Math.atan2(Math.sin(a-t.frictionRest),Math.cos(a-t.frictionRest))+helix*err/lead,damping=.00005+stiff*dt;t.joint.rawSet.jointConfigureMotorPosition(t.joint.handle,0,e.physical(Math.min(10,goal)),k,5);t.joint.rawSet.jointConfigureMotorVelocity(t.joint.handle,3,-torque/damping,damping*s.physicsScale**2);}};
 e.beforeServo=()=>{for(const t of threads.values())for(const h of Object.values(e.hands))if(h?.id===t.n.id){const d=axis(t.s,vec(0,0,1)),axial=vec().copy(t.n.body.translation());h.target.addScaledVector(d,axial.sub(h.target).dot(d));}};
 e.customSubmit=a=>{if(a.action!=='push')return {accepted:false,error:'Unknown action'};e.interface.render();const ray=new T.Raycaster();ray.setFromCamera(new T.Vector2(a.x*2-1,1-a.y*2),e.camera);const hit=ray.intersectObjects([...e.objects.values()].map(o=>o.group),true).find(h=>h.object.isMesh),o=hit?e.objects.get(hit.object.userData.piece):null;if(!o||o.fixed)return {accepted:false,error:'Push a visible movable solid'};const impulse=vec(a.right??0,0,-(a.away??0)).clampLength(0,.06).multiplyScalar(1000);o.body.applyImpulseAtPoint(impulse,hit.point.clone().multiplyScalar(1000),true);return e.interface.submit({action:'wait',duration:1.5});};
 const score=functionalScore(e,{body,rail,brace,front,rear,wheelLoose,bore,shaft,radius:rr});e.goal=score.goal;
 e.diagnostics=()=>({seed,pair,...score.diagnostics(),nearBoreInAxle:localOf(rear,localPoint(body,vec(span,rr,35))).toArray(),farBoreInAxle:localOf(rear,localPoint(rail,vec(span,0,0))).toArray(),trueNearRear:localPoint(body,vec(span,rr,35)).toArray(),threads:[...threads.values()].map(t=>({offset:localOf(t.s,position(t.n)).z,turns:t.angle/(2*Math.PI)})),thetaDeg:theta*180/Math.PI,farRear:localPoint(rail,vec(span,0,0)).toArray(),nearRear:localPoint(body,vec(span,rr,-35)).toArray(),braceTip:localPoint(brace,vec(span+8,0,0)).toArray(),rearWheelGround:[e.touching(rear,e.table,.15),e.touching(front,e.table,.15)]});
 e.simulate(3);
 const api=e.interface,submit=api.submit;
 api.submit=a=>{const result=submit(a);if(!result?.accepted)api.advance(.25);return result;};
 api.controls.buttons.push({label:'Spin −360°',action:{action:'rotate',spin:-360}},{label:'Spin +360°',action:{action:'rotate',spin:360}});
 api.controls.hint+=' Spin turns about the held part bore axis. Use the push action form to tap a visible point (impulse in N·s).';
 return api;
}};
