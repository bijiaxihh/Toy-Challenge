import RAPIER from './vendor/rapier.mjs';
import {THREE,v,q,routeGeometry,wandParts,leadGeometry,RING_OFFSET,segmentClosestPoints,segmentBoxClosestPoints,segmentCylinderClosestPoints} from './geometry.js';
import {Passage} from './passage.js';
const ID='spatial-avoidance-4m-buzz-wire-three-plane',S=.001,W=960,H=720,rad=THREE.MathUtils.degToRad,TOUCH=1e-5;
export default {id:ID,canvas:[W,H],async create({canvas,seed}){
 const g=await(await fetch(new URL('./assets/geometry.json',import.meta.url))).json();
 await RAPIER.init();const world=new RAPIER.World({x:0,y:-9.81,z:0});world.timestep=1/480;world.integrationParameters.lengthUnit=.1;world.integrationParameters.normalizedAllowedLinearError=1e-5;world.integrationParameters.normalizedPredictionDistance=.001;world.integrationParameters.numSolverIterations=12;
 const renderer=new THREE.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});renderer.setSize(W,H);renderer.setPixelRatio(1);
 const scene=new THREE.Scene();scene.background=new THREE.Color('#e9e3d6');scene.add(new THREE.HemisphereLight(0xffffff,0xa89b82,2));const light=new THREE.DirectionalLight(0xffffff,3);light.position.set(.1,.7,.4);scene.add(light);
 const camera=new THREE.PerspectiveCamera(42,W/H,.001,5),initialView={horizontal:25,vertical:32,distance:520},view={...initialView};
 const route=routeGeometry(g),parts=wandParts(),meshes=[],obstacles=[],passage=new Passage(route),mat=c=>new THREE.MeshStandardMaterial({color:c,roughness:.55,metalness:c==='#959c9e'?.5:0});
 const bounds=(a,b,r=0)=>({lo:[Math.min(a.x,b.x)-r,Math.min(a.y,b.y)-r,Math.min(a.z,b.z)-r],hi:[Math.max(a.x,b.x)+r,Math.max(a.y,b.y)+r,Math.max(a.z,b.z)+r]});
 function boxDistance(a,b){let sq=0;for(let i=0;i<3;i++){const d=Math.max(0,a.lo[i]-b.hi[i],b.lo[i]-a.hi[i]);sq+=d*d;}return Math.sqrt(sq);}
 function capsuleMesh(a,b,r,color){const d=b.clone().sub(a),mesh=new THREE.Mesh(new THREE.CapsuleGeometry(r*S,d.length()*S,4,8),mat(color));mesh.position.copy(a).add(b).multiplyScalar(.5*S);mesh.quaternion.setFromUnitVectors(v([0,1,0]),d.normalize());return mesh;}
 function capsuleCollider(body,a,b,r){const d=b.clone().sub(a),mid=a.clone().add(b).multiplyScalar(.5*S),qt=q().setFromUnitVectors(v([0,1,0]),d.clone().normalize());world.createCollider(RAPIER.ColliderDesc.capsule(d.length()*S/2,r*S).setTranslation(mid.x,mid.y,mid.z).setRotation(qt).setDensity(1200).setFriction(.3).setRestitution(0),body);}
 function fixedCapsule(a,b,r,color,name,metal){const body=world.createRigidBody(RAPIER.RigidBodyDesc.fixed());capsuleCollider(body,a,b,r);const m=capsuleMesh(a,b,r,color);scene.add(m);meshes.push(m);obstacles.push({kind:'capsule',a,b,r,name,metal,bounds:bounds(a,b,r)});}
 function fixedBox(c,h,color,name){const body=world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(...c.clone().multiplyScalar(S).toArray()));world.createCollider(RAPIER.ColliderDesc.cuboid(...h.clone().multiplyScalar(S).toArray()),body);const m=new THREE.Mesh(new THREE.BoxGeometry(...h.clone().multiplyScalar(2*S).toArray()),mat(color));m.position.copy(c).multiplyScalar(S);scene.add(m);meshes.push(m);obstacles.push({kind:'box',c,h,r:0,name,metal:false,bounds:bounds(c.clone().sub(h),c.clone().add(h))});}
 function fixedCylinder(o,color,name){const c=v(o.center),hh=o.height/2,r=o.radius,body=world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(...c.clone().multiplyScalar(S).toArray()));world.createCollider(RAPIER.ColliderDesc.cylinder(hh*S,r*S),body);const m=new THREE.Mesh(new THREE.CylinderGeometry(r*S,r*S,o.height*S,32),mat(color));m.position.copy(c).multiplyScalar(S);scene.add(m);meshes.push(m);obstacles.push({kind:'cylinder',c,hh,r:0,cr:r,name,metal:false,bounds:bounds(c.clone().sub(v([r,hh,r])),c.clone().add(v([r,hh,r])))});}
 fixedBox(v([0,-10,0]),v([1000,10,1000]),'#d9bc77','table');
 for(const key of ['platform','battery_box']){const b=g.native_support[key];fixedBox(v(b.center),v(b.half_extents),key==='platform'?'#448c8e':'#253c43',key);}
 for(let i=0;i<g.native_support.mounting_posts.length;i++)fixedCylinder(g.native_support.mounting_posts[i],i?'#55a76d':'#df9139','post'+i);
 fixedCylinder(g.native_support.buzzer,'#c9b149','buzzer');
 for(let i=0;i<route.segments.length;i++){const seg=route.segments[i];fixedCapsule(seg.a,seg.b,.5,i===0?'#df9139':i===route.segments.length-1?'#55a76d':'#646e69','course'+i,true);}
 for(const [a,b] of g.route.below_course_connections)fixedCapsule(v(a),v(b),.5,'#646e69','connection',true);
 const initialQ=q().setFromAxisAngle(v([1,0,0]),rad(g.wand.initial_rotation_world_x_degrees)),initialBody=v(g.wand.initial_ring_center).sub(RING_OFFSET.clone().applyQuaternion(initialQ));
 const body=world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(...initialBody.clone().multiplyScalar(S).toArray()).setRotation(initialQ));body.enableCcd(true);const tetherBase=world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(...v(g.insulated_lead.base_attachment).multiplyScalar(S).toArray()));world.createImpulseJoint(RAPIER.JointData.rope(g.insulated_lead.length*S,v(),v([3,-20,0]).multiplyScalar(S)),tetherBase,body,true);const wand=new THREE.Group();scene.add(wand);
 for(const p of parts){capsuleCollider(body,p.a,p.b,p.r);const m=capsuleMesh(p.a,p.b,p.r,p.metal?'#959c9e':'#309bbb');m.userData.part=p.name;wand.add(m);}
 const lead=new THREE.Line(new THREE.BufferGeometry(),new THREE.LineBasicMaterial({color:'#35342d'}));scene.add(lead);
 let time=0,remaining=0,motion=null,phase='active',termination=null,held='right',activeHand='right',feedback=null,contact=null,minGap=Infinity,maxLeadReach=0,steps=0,completionEvent=null;
 const handPosition=initialBody.clone(),rotation=initialQ.clone(),gripLocal=v();
 const dynamicPosition=()=>v([body.translation().x/S,body.translation().y/S,body.translation().z/S]),dynamicRotation=()=>q([body.rotation().x,body.rotation().y,body.rotation().z,body.rotation().w]);
 const rot=()=>held?rotation.clone():dynamicRotation(),position=()=>held?handPosition.clone().sub(gripLocal.clone().applyQuaternion(rotation)):dynamicPosition();
 const pose=()=>({h:held?handPosition.clone():position(),q:rot(),grip:held?gripLocal.clone():v()});
 const transformed=(h,qt)=>parts.map(p=>({...p,a:p.a.clone().applyQuaternion(qt).add(h),b:p.b.clone().applyQuaternion(qt).add(h)}));
 function closest(p,o){if(o.kind==='capsule')return segmentClosestPoints(p.a,p.b,o.a,o.b);if(o.kind==='box')return segmentBoxClosestPoints(p.a,p.b,o.c,o.h);return segmentCylinderClosestPoints(p.a,p.b,o.c,o.cr,o.hh);}
 function clearance(h,qt,onlyMetal=false){let gap=Infinity,witness=null;for(const p of transformed(h,qt)){if(onlyMetal&&!p.metal)continue;const pb=bounds(p.a,p.b,p.r);for(const o of obstacles){if(onlyMetal&&!o.metal)continue;if(boxDistance(pb,o.bounds)>Math.max(0,gap))continue;const pair=closest(p,o),d=pair[0].distanceTo(pair[1])-p.r-o.r;if(d<gap){gap=d;witness={part:p.name,obstacle:o.name,conductive:p.metal&&o.metal,point:pair[0].toArray(),otherPoint:pair[1].toArray()};}}}return {gap,witness};}
 function separationLimit(h,qt,m){
  let limit=Infinity,hit=null;const velocity=m.end.clone().sub(m.start).multiplyScalar(1/m.duration),delta=m.to.clone().multiply(m.from.clone().invert());if(delta.w<0)delta.set(-delta.x,-delta.y,-delta.z,-delta.w);const omega=v([delta.x,delta.y,delta.z]).normalize().multiplyScalar(m.angle/m.duration),hand=handPosition;
  for(const p of transformed(h,qt))for(const o of obstacles){
   const pair=closest(p,o),d=pair[0].clone().sub(pair[1]),distance=d.length(),gap=distance-p.r-o.r;
   if(p.metal&&o.metal&&gap<=TOUCH){hit={part:p.name,obstacle:o.name,conductive:true,point:pair[0].toArray(),otherPoint:pair[1].toArray()};return {limit:0,hit};}
   if(distance<=1e-12){limit=0;continue;}const n=d.multiplyScalar(1/distance),floor=Math.min(0,gap);
   // A resting Rapier contact can have tiny negative clearance. Preserve its
   // current depth only while ordinary motion separates it; never teleport
   // the tool, allow deeper overlap, or create a new overlapping pair.
   // The static closest-point supporting plane and both moving capsule ends
   // certify the entire curved interpolation using its angular acceleration.
   for(const endpoint of [p.a,p.b]){
    const offset=Math.max(0,endpoint.clone().sub(pair[1]).dot(n)-p.r-o.r-floor),arm=endpoint.clone().sub(hand),normalSpeed=velocity.clone().add(omega.clone().cross(arm)).dot(n),acceleration=omega.lengthSq()*arm.length();let root=Infinity;
    if(acceleration>1e-15)root=(normalSpeed+Math.sqrt(normalSpeed*normalSpeed+2*acceleration*offset))/acceleration;
    else if(normalSpeed<0)root=offset/-normalSpeed;
    limit=Math.min(limit,.45*root);
   }
  }
  return {limit,hit};
 }
 function leadRetreatLimit(m){
  const base=v(g.insulated_lead.base_attachment),arm=v([3,-20,0]).sub(gripLocal).applyQuaternion(rotation),a=handPosition.clone().add(arm).sub(base),velocity=m.end.clone().sub(m.start).multiplyScalar(1/m.duration),delta=m.to.clone().multiply(m.from.clone().invert());if(delta.w<0)delta.set(-delta.x,-delta.y,-delta.z,-delta.w);const omega=v([delta.x,delta.y,delta.z]).normalize().multiplyScalar(m.angle/m.duration);
  if(velocity.length()<1e-12&&(omega.clone().cross(arm).length()<1e-12||omega.clone().cross(handPosition.clone().sub(base)).length()<1e-12))return Infinity;
  const first=2*a.dot(velocity.clone().add(omega.clone().cross(arm)));if(first>=0)return 0;
  const speed=velocity.length()+omega.length()*arm.length(),acceleration=omega.lengthSq()*arm.length(),second=2*speed*speed+2*(a.length()+speed*m.duration)*acceleration;
  return second>0?.45*(-2*first/second):Infinity;
 }

 function setHeld(h,qt){handPosition.copy(h);rotation.copy(qt).normalize();body.setTranslation(position().multiplyScalar(S),true);body.setRotation(rotation,true);world.propagateModifiedBodyPositionsToColliders();}
 function fail(hit){phase='failed';termination='buzz';contact=hit;feedback='Buzz: exposed metal touched the installed wire.';remaining=0;motion=null;}
 function success(){phase='success';termination='success';completionEvent={time,ringCenter:RING_OFFSET.clone().applyQuaternion(rot()).add(position()).toArray()};feedback='The entire marked course has passed through the open loop without contact.';remaining=0;motion=null;}
 function forkCoverage(){const p=new Passage(route);p.covered=passage.covered.map(rows=>rows.map(r=>[...r]));return p;}
 const interpolate=(a,b,t)=>({h:a.h.clone().lerp(b.h,t),q:a.q.clone().slerp(b.q,t),grip:a.grip.clone()});
 function firstCompletion(a,b){const full=forkCoverage();full.update(a,b);if(!full.complete())return null;let lo=0,hi=1;for(let i=0;i<28;i++){const mid=(lo+hi)/2,p=forkCoverage();p.update(a,interpolate(a,b,mid));if(p.complete())hi=mid;else lo=mid;}return hi;}
 function finishExecuted(){if(motion)passage.update(motion.startPose,pose());}
 function block(message){finishExecuted();feedback=message;motion=null;remaining=0;}
 function installSegment(start,end,from,to,duration,tail){const a={h:start.clone(),q:from.clone(),grip:gripLocal.clone()},b={h:end.clone(),q:to.clone(),grip:gripLocal.clone()},completion=firstCompletion(a,b),fraction=completion??1,stop=interpolate(a,b,fraction),delta=stop.q.clone().multiply(a.q.clone().invert());if(delta.w<0)delta.set(-delta.x,-delta.y,-delta.z,-delta.w);const angle=a.q.angleTo(stop.q),axis=v([delta.x,delta.y,delta.z]).normalize(),worldGrip=gripLocal.clone().applyQuaternion(from);let radius=0;for(const p of parts)for(const x of [p.a,p.b])radius=Math.max(radius,x.clone().applyQuaternion(from).sub(worldGrip).cross(axis).length()+p.r);motion={startPose:a,start:start.clone(),end:stop.h.clone(),from:from.clone(),to:stop.q.clone(),duration:Math.max(1e-12,duration*fraction),t:0,angle,radius,completion:completion!==null,tail};if(completion!==null)remaining=Math.min(remaining,duration*fraction);}
 function sync(){wand.position.copy(position()).multiplyScalar(S);wand.quaternion.copy(rot());camera.position.set(S*view.distance*Math.cos(rad(view.vertical))*Math.sin(rad(view.horizontal)),.075+S*view.distance*Math.sin(rad(view.vertical)),S*view.distance*Math.cos(rad(view.vertical))*Math.cos(rad(view.horizontal)));camera.lookAt(0,.075,0);camera.updateMatrixWorld();scene.updateMatrixWorld(true);const cable=leadGeometry(position(),rot());maxLeadReach=Math.max(maxLeadReach,cable.reach);lead.geometry.dispose();lead.geometry=new THREE.BufferGeometry().setFromPoints(cable.points.map(p=>p.multiplyScalar(S)));}
 function pickPixel(x,y){sync();const ray=new THREE.Raycaster();ray.setFromCamera(new THREE.Vector2(x*2-1,1-y*2),camera);const hit=ray.intersectObjects([wand,...meshes],true)[0];return hit?.object.userData.part==='handle'?wand.worldToLocal(hit.point.clone()).multiplyScalar(1/S):null;}
 function submit(a){if(remaining>1e-8)return{accepted:false,error:'busy'};if(phase!=='active')return{accepted:false,error:'attempt ended'};feedback=null;const hand=a.hand??activeHand;
  if(a.action==='look'){view.horizontal+=a.horizontal??0;view.vertical=THREE.MathUtils.clamp(view.vertical+(a.vertical??0),5,85);view.distance=THREE.MathUtils.clamp(view.distance-(a.zoom??0),250,1200);return{accepted:true,error:null};}
  if(a.action==='front'){Object.assign(view,initialView);return{accepted:true,error:null};}if(a.action==='hand'){activeHand=hand;return{accepted:true,error:null};}
  if(a.action==='pick'){if(held)return{accepted:false,error:'Already held; release before changing hands'};const selected=pickPixel(a.x,a.y);if(!selected)return{accepted:false,error:'Select a visible blue handle point'};const oldPos=dynamicPosition(),oldQ=dynamicRotation().normalize();gripLocal.copy(selected);handPosition.copy(selected).applyQuaternion(oldQ).add(oldPos);rotation.copy(oldQ);held=hand;body.setBodyType(RAPIER.RigidBodyType.KinematicPositionBased,true);body.setLinvel(v(),true);body.setAngvel(v(),true);setHeld(handPosition,rotation);return{accepted:true,error:null};}
  if(a.action==='release'){if(held!==hand)return{accepted:false,error:'That hand is empty'};held=null;body.setBodyType(RAPIER.RigidBodyType.Dynamic,true);remaining=.15;return{accepted:true,error:null};}
  if(a.action==='wait'){remaining=a.duration;return{accepted:true,error:null};}
  if(a.action==='move'||a.action==='rotate'){if(held!==hand)return{accepted:false,error:'That hand is empty'};const angles=[a.pitch??0,a.yaw??0,a.roll??0],single=angles.filter(x=>Math.abs(x)>1e-8).length<=1,count=single?Math.max(1,Math.ceil(Math.max(...angles.map(Math.abs))/90)):1,delta=q().setFromEuler(new THREE.Euler(...angles.map(x=>rad(x/count)),'XYZ')),shift=v([a.right??0,a.lift??0,-(a.away??0)]).multiplyScalar(1/count),duration=(a.duration??1)/count;remaining=a.duration??1;installSegment(handPosition,handPosition.clone().add(shift),rotation,delta.clone().multiply(rotation),duration,{left:count-1,delta,shift,duration});return{accepted:true,error:null};}return{accepted:false,error:'unknown action'};
 }
 function advance(dt){if(phase!=='active'||remaining<=0)return;let todo=Math.min(dt,remaining);while(todo>1e-10&&phase==='active'){let h=Math.min(todo,1/240);if(motion){const current=clearance(position(),rot()),speed=(motion.start.distanceTo(motion.end)+motion.radius*motion.angle)/motion.duration,gap=current.gap,leadMargin=350-leadGeometry(position(),rot()).reach;
   if(gap<=TOUCH&&current.witness.conductive){finishExecuted();fail({...current.witness,time});break;}
   const directional=gap<=TOUCH?separationLimit(position(),rot(),motion):null;
   if(directional?.hit){finishExecuted();fail({...directional.hit,time});break;}
   if(directional&&directional.limit<=1e-12){block('Motion blocked by a solid part of the toy.');break;}
   const leadLimit=leadMargin<=TOUCH?leadRetreatLimit(motion):.45*leadMargin/Math.max(1,speed);if(leadLimit<=1e-12){block('The finite insulated lead is fully extended.');break;}
   h=Math.min(h,motion.duration-motion.t,.2/Math.max(1,speed),directional?directional.limit:.45*gap/Math.max(1,speed),leadLimit);
   const t=Math.min(1,(motion.t+h)/motion.duration),hp=motion.start.clone().lerp(motion.end,t),qt=motion.from.clone().slerp(motion.to,t),bp=hp.clone().sub(gripLocal.clone().applyQuaternion(qt)),test=clearance(bp,qt),reach=leadGeometry(bp,qt).reach;
   if((reach>350&&leadMargin>TOUCH)||(leadMargin<=TOUCH&&reach>350-leadMargin+1e-12)){block('The finite insulated lead is fully extended.');break;}
   if(!directional&&gap<=TOUCH&&test.gap<=gap){block('Motion blocked by a solid part of the toy.');break;}
   if(test.gap<=0&&!(directional&&!test.witness.conductive&&test.gap>=gap-1e-10)){finishExecuted();if(test.witness.conductive)fail({...test.witness,time:time+h});else block('Motion blocked by a solid part of the toy.');break;}
   setHeld(hp,qt);maxLeadReach=Math.max(maxLeadReach,reach);minGap=Math.min(minGap,test.gap);motion.t+=h;time+=h;steps++;todo-=h;remaining=Math.max(0,remaining-h);
   if(motion.t>=motion.duration-1e-10){finishExecuted();const done=motion.completion,tail=motion.tail;if(done&&passage.complete()){if(test.gap<=TOUCH&&test.witness.conductive)fail({...test.witness,time});else success();break;}motion=null;if(tail.left>0){tail.left--;installSegment(handPosition,handPosition.clone().add(tail.shift),rotation,tail.delta.clone().multiply(rotation),tail.duration,tail);}else remaining=0;}
   continue;
  }
  if(!held){const before=pose(),current=clearance(position(),rot(),true);if(current.gap<=TOUCH){fail({...current.witness,time});break;}const lin=body.linvel(),ang=body.angvel(),speed=Math.hypot(lin.x,lin.y,lin.z)/S+160*Math.hypot(ang.x,ang.y,ang.z)+9810*h;h=Math.min(h,.15/Math.max(1,speed),.45*current.gap/Math.max(1,speed));world.timestep=h;world.step();maxLeadReach=Math.max(maxLeadReach,leadGeometry(position(),rot()).reach);const test=clearance(position(),rot(),true);minGap=Math.min(minGap,test.gap);if(test.gap<=TOUCH){time+=h;steps++;fail({...test.witness,time});break;}passage.update(before,pose());if(passage.complete()){time+=h;steps++;success();break;}}
  time+=h;steps++;todo-=h;remaining=Math.max(0,remaining-h);
 }if(remaining<=1e-9)motion=null;}
 sync();const init=clearance(position(),rot());if(init.gap<0)throw Error('Invalid disclosed reset');
 return{submit,advance,busy:()=>remaining>1e-8,time:()=>time,status:()=>({phase,termination}),observe:()=>({feedback:{holding:held?'wand':null,left:held==='left'?'wand':null,right:held==='right'?'wand':null,activeHand,contact:feedback},text:null}),snapshot:()=>({seed,time,phase,holding:held,view:{...view},wand:{bodyPosition:position().toArray(),gripPosition:held?handPosition.toArray():null,gripLocal:gripLocal.toArray(),quaternion:rot().toArray(),ringCenter:RING_OFFSET.clone().applyQuaternion(rot()).add(position()).toArray()},geometry:{routeLength:route.length,initialClearance:init.gap},diagnostic:{minGap,currentClearance:clearance(position(),rot()),contact,steps,maxLeadReach,completionEvent,passage:passage.diagnostic()}}),render(){sync();renderer.render(scene,camera);},destroy(){world.free();scene.traverse(o=>{o.geometry?.dispose();if(o.material)o.material.dispose();});renderer.dispose();},
 controls:{hint:'Drag the held handle to move; Alt-drag lifts; Shift-drag turns; right drag changes view. Space releases.',buttons:[{label:'Left hand',key:'1',action:{action:'hand',hand:'left'}},{label:'Right hand',key:'2',action:{action:'hand',hand:'right'}},{label:'Release',key:' ',action:{action:'release'}},...['pitch','yaw','roll'].flatMap((axis,i)=>[-1,1].map((sgn,j)=>({label:axis+(sgn>0?'+':'-'),key:['r','f','q','e','t','g'][2*i+j],repeat:true,action:{action:'rotate',[axis]:sgn*10}}))),{label:'Lift',key:'w',action:{action:'move',lift:5}},{label:'Lower',key:'s',action:{action:'move',lift:-5}},{label:'Initial view',action:{action:'front'}}]},
 gesture(a){if(a.type==='pick'){if(held)return pickPixel(a.x,a.y)?{action:'hand',hand:held}:null;return{action:'pick',x:a.x,y:a.y,hand:activeHand};}if(a.type==='orbit')return{action:'look',horizontal:-a.dx*180,vertical:a.dy*120};if(a.type==='zoom')return{action:'look',zoom:-Math.sign(a.delta)*30};if(a.type==='drag'&&held){if(a.rotate)return{action:'rotate',yaw:-a.dx*180,pitch:a.dy*180};if(a.alt)return{action:'move',lift:-a.dy*view.distance};return{action:'move',right:a.dx*view.distance,away:a.dy*view.distance};}return null;}
 };
}};
