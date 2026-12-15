import * as THREE from 'three';
import {createCore,RAPIER} from './physics.js';
import {correction,unambiguous} from './docking.js';
const ID='exploration-thinkfun-roller-coaster',W=1000,H=760;
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),Q=(yaw=0,pitch=0,roll=0)=>new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch*Math.PI/180,yaw*Math.PI/180,roll*Math.PI/180,'YXZ'));
const quat=b=>new THREE.Quaternion().copy(b.rotation()),pos=b=>V().copy(b.translation()),dist=(a,b)=>a.distanceTo(b);
const vjson=v=>({x:v.x,y:v.y,z:v.z});
export default {id:ID,canvas:[W,H],async create({canvas,seed}){
 const required=[80,80,120,120][((seed||1)-1)%4],sim=createCore({required,middle:100}),world=sim.world;
 const renderer=new THREE.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});renderer.setSize(W,H,false);renderer.setClearColor('#eae5dd');
 const scene=new THREE.Scene();scene.add(new THREE.HemisphereLight('#fff6e9','#83868b',2));const sun=new THREE.DirectionalLight('white',3);sun.position.set(-200,500,-200);scene.add(sun);
 const camera=new THREE.OrthographicCamera(-450,450,342,-342,1,3000),raycaster=new THREE.Raycaster(),parts=new Map(),bodyPart=new Map(),groups=new Map(),allMeshes=[];
 let view={azimuth:0,elevation:90},held=null,motion=null,tail=0,phase='active',elapsed=0,lastError=null,launch=false,startSeen=false,grounded=false,restWindow=null,visited=new Set(),launchElapsed=0,goalEvidence=null,lastCollision=null,transported=false,routeStartedAt=null,dockingEvents=[];
 function mat(color){return new THREE.MeshStandardMaterial({color,side:THREE.DoubleSide,roughness:.55});}
 function visual(geometry,color,body,piece,at=V(),rotation=Q()){
  let g=groups.get(body.handle);if(!g){g=new THREE.Group();groups.set(body.handle,g);scene.add(g);}
  const m=new THREE.Mesh(geometry,mat(color));m.position.copy(at);m.quaternion.copy(rotation);m.userData.piece=piece;g.add(m);allMeshes.push(m);return m;
 }
 function part(id,body,reference){const p={id,body,ref:reference.clone(),fixed:false};parts.set(id,p);bodyPart.set(body.handle,p);return p;}
 for(const id of ['upstream','curve','hill','downstream'])part(id,sim.trackBodies.get(id),V(...(id==='curve'?[50,100,30]:id==='upstream'?[0,required,0]:id==='hill'?[80,required,240]:[80,required,240])));
 for(const s of sim.solids){
  if(s.type==='box'){
   const movable=(s.id.startsWith('support-unit-')||s.id.startsWith('hill-support-')||s.id==='finish-post'),p=movable?(parts.get(s.id)??part(s.id,s.body,V())):null;
   if(p)p.supportHeight=s.supportHeight;
   visual(new THREE.BoxGeometry(...s.size),s.id==='base'?'#252d31':'#242a2e',s.body,p?.id??null,V(...(s.local??[0,0,0])));
  }else if(s.type==='base-socket'){visual(new THREE.BoxGeometry(...s.size),'#596367',s.body,null,V(...s.local));
  }else if(s.type==='mesh'){
   const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(s.vertices,3));g.setIndex(s.indices);g.computeVertexNormals();visual(g,s.color,s.body,s.id);
  }else if(s.type==='rung-shape'){visual(new THREE.BoxGeometry(...s.size),s.color,s.body,s.id,V(...s.local),new THREE.Quaternion().copy(s.quat));
  }else if(s.type==='rung')visual(new THREE.BoxGeometry(34,3,3),s.color,sim.trackBodies.get(s.id),s.id,V(s.p.x,s.p.y-3,s.p.z),Q(Math.atan2(-s.p.nz,s.p.nx)*180/Math.PI));
 }
 // Visible authored flexible end fittings: paired crossbars and a shared pin.
 // Each solid below has matching collision geometry; the pivot is 3 mm below
 // the running plane, between the strips and above the car's retaining hooks.
 for(const [id,at,tangent,sign,pin]of [
  ['upstream',[0,required,0],[1,0,0],-1,true],['curve',[0,100,0],[1,0,0],1,false],
  ['curve',[80,100,80],[0,0,1],-1,true],['hill',[80,required,80],[0,0,1],1,false],
  ['hill',[80,required,240],[0,0,1],-1,true],['downstream',[80,required,240],[0,0,1],1,false]]){
  const b=sim.trackBodies.get(id),T=V(...tangent),C=V(...at).add(V(0,-3,0)),side=V(-T.z,0,T.x),rotation=Q(tangent[2]?-90:0);
  function fitting(size,P){const c=world.createCollider(RAPIER.ColliderDesc.cuboid(...size.map(n=>n/2)).setTranslation(P.x,P.y,P.z).setRotation(rotation).setDensity(.000001).setFriction(.25),b);sim.owners.set(c.handle,id);visual(new THREE.BoxGeometry(...size),'#535b60',b,id,P,rotation);}
  fitting([2,2,30],C.clone().addScaledVector(T,3*sign).add(V(0,.5,0)));
  fitting([2.1,1,1],C.clone().addScaledVector(T,1.95*sign));
  for(const sideSign of [-1,1])fitting([2,3,2],C.clone().addScaledVector(T,3*sign).addScaledVector(side,12*sideSign).add(V(0,1,0)));
  if(pin){const c=world.createCollider(RAPIER.ColliderDesc.ball(.9).setTranslation(C.x,C.y,C.z).setDensity(.000001),b);sim.owners.set(c.handle,id);visual(new THREE.SphereGeometry(.9,12,8),'#535b60',b,id,C);}
 }
 // The three actual support sockets have matching solid recesses. A support's
 // top stud enters through the bottom; the fitting never translates either body.
 for(const [id,C]of [['curve',V(50,100,30)],['hill',V(80,required,240)],['downstream',V(80,required+12,480)]]){
  const body=sim.trackBodies.get(id),wide=id!=='curve',shapes=[
   {size:[wide?30:8,.3,8],at:V(0,-3.85,0)},
   ...[-1,1].map(sign=>({size:[1.5,.5,8],at:V(sign*3.25,-4.25,0)})),
   ...[-1,1].map(sign=>({size:[5,.5,1.5],at:V(0,-4.25,sign*3.25)})),
   ...(wide?[-1,1].map(sign=>({size:[2,.9,2],at:V(sign*12,-3.4,-3)})):[])
  ];
  for(const shape of shapes){const P=C.clone().add(shape.at),c=world.createCollider(RAPIER.ColliderDesc.cuboid(...shape.size.map(x=>x/2)).setTranslation(P.x,P.y,P.z).setFriction(.25),body);sim.owners.set(c.handle,id);visual(new THREE.BoxGeometry(...shape.size),'#535b60',body,id,P);}
 }
 const car=part('car',sim.car.body,V());car.bodies=[sim.car.body,...sim.car.wheels.map(w=>w.b)];for(const b of car.bodies)bodyPart.set(b.handle,car);
 visual(new THREE.BoxGeometry(26,6,13),'#c42926',sim.car.body,'car',V(0,3,0));
 for(const x of [-9,9])for(const side of [-1])for(const [size,p]of [[[2,22.5,1],[x,-1.25,side*24]],[[2,1,14],[x,-13,side*19.5]],[[2,2,30],[x,9,side*11]],[[2,4,2],[x,7,0]]])visual(new THREE.BoxGeometry(...size),'#4b4d50',sim.car.body,'car',V(...p));
 for(const w of sim.car.wheels){const g=new THREE.SphereGeometry(5,32,24);visual(g,'#22262b',w.b,'car');}
 // The two painted boundaries enclose the parking region on the actual blue surfaces.
 function bayY(z){const t=(z-240)/240,u=t<.375?t/.375:(t-.625)/.375;return t<.375?required-20*(.5-.5*Math.cos(Math.PI*u)):t>.625?required-20+32*(.5-.5*Math.cos(Math.PI*u)):required-20;}
 for(const z of [310,420])for(const x of [68,92]){const slope=(bayY(z+.01)-bayY(z-.01))/.02;visual(new THREE.BoxGeometry(8,.04,4),'#faf5de',sim.trackBodies.get('downstream'),'downstream',V(x,bayY(z)+.03,z),Q(0,-Math.atan(slope)*180/Math.PI));}
 // Native-style gridded base. No instance values or researcher annotations.
 for(let x=-220;x<=220;x+=20){const m=new THREE.Mesh(new THREE.BoxGeometry(.35,.15,620),mat('#3c454a'));m.position.set(x,-4.42,210);scene.add(m);}
 for(let z=-80;z<=520;z+=20){const m=new THREE.Mesh(new THREE.BoxGeometry(460,.15,.35),mat('#3c454a'));m.position.set(0,-4.42,z);scene.add(m);}
 // Static world-frame key: a fixed molded notch at the board's x/z origin.
 const notch=new THREE.Mesh(new THREE.BoxGeometry(5,.2,5),mat('#6a7478'));notch.position.set(0,-4.3,0);scene.add(notch);
 function pose(p){return{p:p.ref.clone().applyQuaternion(quat(p.body)).add(pos(p.body)),q:quat(p.body)};}
 function setPose(p,P,R){const t=p.ref.clone().applyQuaternion(R).negate().add(P);p.body.setTranslation(vjson(t),true);p.body.setRotation(R,true);p.body.setLinvel({x:0,y:0,z:0},true);p.body.setAngvel({x:0,y:0,z:0},true);}
 function setCar(P,R){setPose(car,P,R);for(let i=0;i<4;i++){const dx=i<2?-9:9,dz=i%2===0?-12:12;const at=V(dx,0,dz).applyQuaternion(R).add(P);const b=sim.car.wheels[i].b;b.setTranslation(vjson(at),true);b.setRotation(R,true);b.setLinvel({x:0,y:0,z:0},true);b.setAngvel({x:0,y:0,z:0},true);}}
 const bodies=p=>p.bodies??[p.body];
 function mode(p,type){for(const b of bodies(p)){if(b.bodyType()!==type){b.setBodyType(type,true);sim.syncRailColliders();}if(type===RAPIER.RigidBodyType.Dynamic&&p.id!=='car'){b.setLinearDamping(.15);b.setAngularDamping(.3);b.enableCcd(true);}}}
 function locateBodies(){for(const [handle,g]of groups){const b=world.getRigidBody(handle);g.position.copy(b.translation());g.quaternion.copy(b.rotation());}scene.updateMatrixWorld(true);}
 function updateCamera(){const a=view.azimuth*Math.PI/180,e=view.elevation*Math.PI/180;camera.up.set(0,view.elevation>89.99?0:1,view.elevation>89.99?-1:0);camera.position.set(1000*Math.sin(a)*Math.cos(e),80+1000*Math.sin(e),210-1000*Math.cos(a)*Math.cos(e));camera.lookAt(0,80,210);camera.updateMatrixWorld(true);}
 function render(){locateBodies();updateCamera();renderer.render(scene,camera);}
 function park(id,P,R){const p=parts.get(id);setPose(p,P,R);mode(p,RAPIER.RigidBodyType.Fixed);}
 function minLocal(p,R){let y=Infinity;for(const m of groups.get(p.body.handle).children){const a=m.geometry.attributes.position;for(let i=0;i<a.count;i++){const v=V(a.getX(i),a.getY(i),a.getZ(i)).applyQuaternion(m.quaternion).add(m.position).sub(p.ref).applyQuaternion(R);y=Math.min(y,v.y);}}return y;}
 for(const p of parts.values())if(p.id!=='car'){for(let i=0;i<p.body.numColliders();i++)p.body.collider(i).setDensity(.000001);p.body.recomputeMassPropertiesFromColliders();}
 sim.syncRailColliders(true);
 // The incoming arm is already clipped to its fixed start support; it remains movable.
 park('upstream',V(0,required,0),Q());
 // Loose stock has no route laid out in advance. Existing support assemblies
 // can be moved as groups; their individual 20 mm units remain removable.
 for(const [id,x,z,yaw]of [['curve',-95,200,90],['hill',165,130,180],['downstream',-160,410,90]]){
  const R=Q(yaw);park(id,V(x,-4.5-minLocal(parts.get(id),R),z),R);
 }
 const swap=(seed||1)%2===0;const stockA=swap?[-25,345]:[-145,315],stockC=swap?[-145,315]:[-25,345];
 for(let i=0;i<required/20-1;i++)park('support-unit-'+i,V(stockA[0],5.5+20*i,stockA[1]),Q());
 for(let i=0;i<required/20;i++)park('hill-support-'+i,V(155,5.5+20*i,345),Q());
 park('finish-post',V(stockC[0],(required+12)/2-4.5,stockC[1]),Q());
 for(let i=required/20-1;i<7;i++)park('support-unit-'+i,V(185,5.5,405+30*(i-required/20+1)),Q());
 setCar(V(-205,20,120),Q());for(const b of car.bodies)b.setBodyType(RAPIER.RigidBodyType.Dynamic,true);
 function upright(p){return V(0,1,0).applyQuaternion(quat(p.body)).dot(V(0,1,0))>.999;}
 function endpoints(p){const tf=v=>v.clone().sub(p.ref).applyQuaternion(quat(p.body)).add(pose(p).p);
  const e=p.id==='upstream'?[V(-180,required+60,0),V(0,required,0)]:p.id==='curve'?[V(0,100,0),V(80,100,80)]:p.id==='hill'?[V(80,required,80),V(80,required,240)]:p.id==='downstream'?[V(80,required,240),V(80,required+12,480)]:[];return e.map(tf);
 }
 function footFrame(p){return{p:pos(p.body).add(V(0,-p.supportHeight/2,0).applyQuaternion(quat(p.body))),q:quat(p.body),depth:1.6};}
 function topStud(p){return{p:pos(p.body).add(V(0,p.supportHeight/2+.2,0).applyQuaternion(quat(p.body))),q:quat(p.body)};}
 function socketFits(socket,stud){
  if(V(0,1,0).applyQuaternion(socket.q).dot(V(0,1,0).applyQuaternion(stud.q))<.999)return false;
  const inverse=socket.q.clone().invert();
  for(const x of [-1.8,1.8])for(const z of [-1.8,1.8]){const c=V(x,.2,z).applyQuaternion(stud.q).add(stud.p).sub(socket.p).applyQuaternion(inverse);if(Math.abs(c.x)>2.5||Math.abs(c.z)>2.5||c.y<.02||c.y>socket.depth-.02)return false;}
  return true;
 }
 function boardMount(p){const foot=footFrame(p);for(const x of [-9.5,9.5])for(const z of [-9.5,9.5]){const c=V(x,0,z).applyQuaternion(foot.q).add(foot.p);if(c.y< -4.56||c.x< -240||c.x>240||c.z< -110||c.z>530)return false;}return sim.boardSockets.some(([x,z])=>socketFits(foot,{p:V(x,-4.3,z),q:Q()}));}
 function railSocket(p){const q=quat(p.body),c=p.id==='downstream'?endpoints(p)[1]:pose(p).p;return{p:c.sub(V(0,4.5,0).applyQuaternion(q)),q,depth:.5};}

 function endDirection(p){return V(p.id==='upstream'?1:0,0,p.id==='upstream'?0:1).applyQuaternion(quat(p.body));}
 function inletDirection(p){return V(p.id==='curve'?1:0,0,p.id==='curve'?0:1).applyQuaternion(quat(p.body));}
 function mates(a,b){return dist(endpoints(a)[1],endpoints(b)[0])<.4&&endDirection(a).dot(inletDirection(b))>Math.cos(.03)&&V(0,1,0).applyQuaternion(quat(a.body)).dot(V(0,1,0).applyQuaternion(quat(b.body)))>Math.cos(.03);}
 function graph(){
  const edges=new Map([...parts.keys()].map(k=>[k,new Set()])),rooted=new Set(),link=(a,b)=>{edges.get(a).add(b);edges.get(b).add(a);};
  const supports=[...parts.values()].filter(p=>p.supportHeight);
  for(const p of supports){if(boardMount(p))rooted.add(p.id);
   for(const other of supports)if(other!==p&&socketFits(footFrame(other),topStud(p)))link(p.id,other.id);
  }
  for(const id of ['curve','hill','downstream']){const p=parts.get(id),socket=railSocket(p);for(const support of supports)if(socketFits(socket,topStud(support)))link(id,support.id);}
  const u=parts.get('upstream');
  if(dist(endpoints(u)[0],V(-180,required+60,0))<.6&&quat(u.body).angleTo(Q())<.03)rooted.add(u.id);
  for(const [a,b]of railPairs)if(mates(parts.get(a),parts.get(b)))link(a,b);
  for(const key of [...endJoints.keys(),...supportJoints.keys()]){const [a,b]=key.split('/');link(a,b);}
  return{edges,rooted};
 }
 // End connectors are flexible pin joints. They keep mating ends together but
 // cannot turn an unsupported curved segment into a rigid cantilever. Support
 // connectors retain a rail's pose only through its actual post/stack to the base.
 const endJoints=new Map(),supportJoints=new Map(),railPairs=['upstream','curve','hill'].flatMap(a=>['curve','hill','downstream'].filter(b=>b!==a).map(b=>[a,b]));
 function clamps(){
  const {edges,rooted}=graph(),todo=[...rooted],attached=new Set();
  while(todo.length){const id=todo.pop();if(attached.has(id)||held?.ids.includes(id))continue;attached.add(id);for(const other of edges.get(id))if(!(sim.trackBodies.has(id)&&sim.trackBodies.has(other)))todo.push(other);}
  for(const p of parts.values()){if(p.id==='car'||held?.ids.includes(p.id))continue;mode(p,attached.has(p.id)?RAPIER.RigidBodyType.Fixed:RAPIER.RigidBodyType.Dynamic);}
  for(const [a,b]of railPairs){
   const key=a+'/'+b,p=parts.get(a),r=parts.get(b),existing=endJoints.get(key);
   const heldA=Boolean(held?.ids.includes(a)),heldB=Boolean(held?.ids.includes(b)),gripped=heldA||heldB,separating=heldA!==heldB,bothAnchored=attached.has(a)&&attached.has(b);
   if(existing&&(separating||bothAnchored)){world.removeImpulseJoint(existing,true);endJoints.delete(key);}
   if(!gripped&&!bothAnchored&&!endJoints.has(key)&&mates(p,r)){
    const A=endpoints(p)[1].sub(V(0,3,0).applyQuaternion(quat(p.body))).sub(pos(p.body)).applyQuaternion(quat(p.body).invert()),B=endpoints(r)[0].sub(V(0,3,0).applyQuaternion(quat(r.body))).sub(pos(r.body)).applyQuaternion(quat(r.body).invert());
    const j=world.createImpulseJoint(RAPIER.JointData.spherical(vjson(A),vjson(B)),p.body,r.body,true);j.setContactsEnabled(true);endJoints.set(key,j);
   }
  }
  const supportPairs=new Set([...supportJoints.keys()]);
  for(const [a,neighbors]of edges)for(const b of neighbors)if(a<b&&!(sim.trackBodies.has(a)&&sim.trackBodies.has(b)))supportPairs.add(a+'/'+b);
  for(const key of supportPairs){const [a,b]=key.split('/'),p=parts.get(a),r=parts.get(b),existing=supportJoints.get(key);
   const heldA=Boolean(held?.ids.includes(a)),heldB=Boolean(held?.ids.includes(b)),separating=heldA!==heldB,bothAnchored=attached.has(a)&&attached.has(b);
   if(existing&&(separating||bothAnchored)){world.removeImpulseJoint(existing,true);supportJoints.delete(key);}
   if(!heldA&&!heldB&&!bothAnchored&&!supportJoints.has(key)&&edges.get(a).has(b)){
    const qa=quat(p.body),qb=quat(r.body),B=pos(p.body).sub(pos(r.body)).applyQuaternion(qb.clone().invert());
    const j=world.createImpulseJoint(RAPIER.JointData.fixed({x:0,y:0,z:0},qa.clone().invert(),vjson(B),qb.clone().invert()),p.body,r.body,true);j.setContactsEnabled(true);supportJoints.set(key,j);
   }
  }
  return attached;
 }
 function connectedRoute(){const seen=new Set(),todo=['upstream'];while(todo.length){const a=todo.pop();if(seen.has(a))continue;seen.add(a);for(const [from,to]of railPairs)if(from===a&&(endJoints.has(from+'/'+to)||mates(parts.get(from),parts.get(to))))todo.push(to);}return ['curve','hill','downstream'].every(id=>seen.has(id));}
 function connectGroup(id){const {edges}=graph(),out=new Set(),todo=[id];while(todo.length){const k=todo.pop();if(out.has(k))continue;out.add(k);for(const next of edges.get(k))todo.push(next);}return[...out];}
 function hold(id,group,gripPoint){const ids=group?connectGroup(id):[id],root=parts.get(id),base=pose(root),inverse=base.q.clone().invert();held={id,ids,grip:gripPoint.clone().sub(base.p).applyQuaternion(inverse),relative:ids.map(k=>{const p=pose(parts.get(k));return{k,p:p.p.clone().sub(base.p).applyQuaternion(inverse),q:inverse.clone().multiply(p.q)};})};for(const k of ids)mode(parts.get(k),RAPIER.RigidBodyType.KinematicPositionBased);if(ids.includes('car')){const cp=pose(car),qi=cp.q.clone().invert();held.carBodies=car.bodies.map(b=>({b,p:pos(b).sub(cp.p).applyQuaternion(qi),q:qi.clone().multiply(quat(b))}));launch=false;startSeen=false;grounded=false;restWindow=null;visited.clear();transported=false;routeStartedAt=null;sim.resetAudit();}return base;}
 function heldPose(P,R){for(const o of held.relative){const p=parts.get(o.k),at=o.p.clone().applyQuaternion(R).add(P),r=R.clone().multiply(o.q);if(p.id==='car'){for(const saved of held.carBodies){saved.b.setTranslation(vjson(saved.p.clone().applyQuaternion(r).add(at)),true);saved.b.setRotation(r.clone().multiply(saved.q),true);saved.b.setLinvel({x:0,y:0,z:0},true);saved.b.setAngvel({x:0,y:0,z:0},true);}}else setPose(p,at,r);}}
 // Query-only conservative broadphase; exact collider contact tests remain authoritative.
 const colliderBounds=new Map();let colliderBoundsRevision=-1;
 function localBounds(c){let b=colliderBounds.get(c.handle);if(b)return b;const s=c.shape;
  if(s.vertices){const lo=V(Infinity,Infinity,Infinity),hi=V(-Infinity,-Infinity,-Infinity);for(let i=0;i<s.vertices.length;i+=3){const p=V(s.vertices[i],s.vertices[i+1],s.vertices[i+2]);lo.min(p);hi.max(p);}b={center:lo.clone().add(hi).multiplyScalar(.5),half:hi.sub(lo).multiplyScalar(.5)};}
  else if(s.halfExtents)b={center:V(),half:V().copy(s.halfExtents)};
  else if(s.radius!==undefined&&s.halfHeight!==undefined)b={center:V(),half:V(s.radius,s.halfHeight,s.radius)};
  else return null;colliderBounds.set(c.handle,b);return b;
 }
 function forContactCandidates(c,callback){
  if(colliderBoundsRevision!==sim.colliderRevision){colliderBounds.clear();colliderBoundsRevision=sim.colliderRevision;}
  // Recreated targets are absent from the native broadphase until a normal world step.
  // Exhaustive queries preserve collisions during this interval without advancing time.
  if(sim.broadphaseRevision!==sim.colliderRevision){world.forEachCollider(callback);return;}
  const b=localBounds(c);if(!b){world.forEachCollider(callback);return;}
  const q=new THREE.Quaternion().copy(c.rotation()),m=new THREE.Matrix4().makeRotationFromQuaternion(q).elements,e=b.half;
  const center=b.center.clone().applyQuaternion(q).add(V().copy(c.translation())),half=V(Math.abs(m[0])*e.x+Math.abs(m[4])*e.y+Math.abs(m[8])*e.z+.2,Math.abs(m[1])*e.x+Math.abs(m[5])*e.y+Math.abs(m[9])*e.z+.2,Math.abs(m[2])*e.x+Math.abs(m[6])*e.y+Math.abs(m[10])*e.z+.2);
  world.collidersWithAabbIntersectingAabb(vjson(center),vjson(half),callback);
 }
 function contactsOfHeld(){
  world.propagateModifiedBodyPositionsToColliders();
  const owned=new Set(held.ids.flatMap(id=>bodies(parts.get(id))).map(b=>b.handle)),contacts=new Map();
  for(const id of held.ids)for(const b of bodies(parts.get(id)))for(let i=0;i<b.numColliders();i++){
   const c=b.collider(i);if(!c.isEnabled())continue;forContactCandidates(c,other=>{if(!other.isEnabled()||owned.has(other.parent()?.handle))return;const hit=c.contactCollider(other,.01);if(hit&&hit.distance<-.06)contacts.set(`${c.handle}/${other.handle}`,{piece:id,other:sim.owners.get(other.handle),distance:hit.distance});});
  }return contacts;
 }
 function collision(previous){const contacts=contactsOfHeld();for(const [key,hit]of contacts){const before=previous.get(key);if(!before||hit.distance<before.distance+1e-5){lastCollision=hit;return{blocked:true,contacts};}}return{blocked:false,contacts};}
 function release(guidance=true){if(!held)return;if(guidance&&startDocking())return;const ids=held.ids;held=null;for(const id of ids)mode(parts.get(id),RAPIER.RigidBodyType.Dynamic);clamps();if(ids.includes('car')){launch=true;startSeen=false;grounded=false;restWindow=null;visited.clear();transported=false;routeStartedAt=null;launchElapsed=0;sim.resetAudit();}tail=.25;}
 function begin(P,R,drop){const a=pose(parts.get(held.id)),distance=dist(a.p,P),angle=a.q.angleTo(R);motion={from:a,to:{p:P,q:R},elapsed:0,duration:Math.max(.06,distance/120,angle/(Math.PI/2)),fromGrip:a.p.clone().add(held.grip.clone().applyQuaternion(a.q)),toGrip:P.clone().add(held.grip.clone().applyQuaternion(R)),drop,penetrations:contactsOfHeld()};}
 function dockingPairs(){
  const pairs=[],owned=new Set(held.ids),supports=[...parts.values()].filter(p=>p.supportHeight);
  const frame=(p,end)=>({p:endpoints(p)[end],q:quat(p.body).multiply(Q((end===0?p.id==='curve':p.id==='upstream')?90:0))});
  function add(a,b,getA,getB,square,fits){if(owned.has(a)===owned.has(b))return;
   const moving=owned.has(a),A=getA(),B=getB();pairs.push({key:a+'/'+b,moving:moving?A:B,target:moving?B:A,square,fits});
  }
  for(const [a,b]of railPairs){const A=parts.get(a),B=parts.get(b);add(a,b,()=>frame(A,1),()=>frame(B,0),false,()=>mates(A,B));}
  for(const socket of [...supports,...['curve','hill','downstream'].map(id=>parts.get(id))]){
   const rail=!socket.supportHeight,getSocket=()=>rail?railSocket(socket):footFrame(socket);
   for(const stud of supports){if(socket===stud)continue;
    const getTarget=()=>{const f=topStud(stud);if(rail)f.p.add(V(0,-.1,0).applyQuaternion(f.q));return f;};
    add(socket.id,stud.id,getSocket,getTarget,true,()=>socketFits(getSocket(),topStud(stud)));
   }
   if(rail||!owned.has(socket.id))continue;
   const f=footFrame(socket);
   for(const [x,z]of sim.boardSockets){if(Math.abs(f.p.x-x)>5||Math.abs(f.p.z-z)>5)continue;
    add(socket.id,'board',()=>footFrame(socket),()=>({p:V(x,-4.4,z),q:Q()}),true,()=>boardMount(socket)&&socketFits(footFrame(socket),{p:V(x,-4.3,z),q:Q()}));
   }
  }
  return pairs;
 }
 function dockingPlan(previous){
  if(!held||held.ids.includes('car'))return null;
  const root=pose(parts.get(held.id)),pairs=dockingPairs(),preserve=pairs.filter(p=>p.fits()),candidates=[];
  for(const pair of pairs){const c=correction(root,pair.moving,pair.target,pair.square);if(!c)continue;
   if(previous){const before=pair.moving.p.clone().sub(root.p).applyQuaternion(root.q.clone().invert()).applyQuaternion(previous.q).add(previous.p);
    if(before.distanceTo(pair.target.p)<c.distance+1e-6)continue;
   }
   c.key=pair.key;c.fits=pair.fits;candidates.push(c);
  }
  const target=unambiguous(candidates);if(!target||root.p.distanceTo(target.p)<.001&&root.q.angleTo(target.q)<1e-5)return null;
  const oldCollision=lastCollision,initial=contactsOfHeld();
  // Bound the sweep by the furthest corner of every member of the held group.
  let radius=1;
  for(const id of held.ids)for(const m of groups.get(parts.get(id).body.handle)?.children??[]){
   if(!m.geometry.boundingSphere)m.geometry.computeBoundingSphere();const b=m.geometry.boundingSphere;
   const p=b.center.clone().applyQuaternion(m.quaternion).add(m.position).applyQuaternion(quat(parts.get(id).body)).add(pos(parts.get(id).body));radius=Math.max(radius,p.distanceTo(root.p)+b.radius);
  }
  const final={p:target.p,q:target.q},lift=target.up.clone().multiplyScalar(2);
  const routes=[[final],[{p:root.p.clone().add(lift),q:root.q},{p:target.p.clone().add(lift),q:target.q},final]];
  let selected=null;
  for(const waypoints of routes){let from=root,contacts=initial,clear=true;
   for(const to of waypoints){const n=Math.max(1,Math.ceil((from.p.distanceTo(to.p)+radius*from.q.angleTo(to.q))/.1));
    for(let i=1;i<=n;i++){heldPose(from.p.clone().lerp(to.p,i/n),from.q.clone().slerp(to.q,i/n));const test=collision(contacts);if(test.blocked){clear=false;break;}contacts=test.contacts;}
    if(!clear)break;from=to;
   }
   if(clear&&target.fits()&&preserve.every(p=>p.fits()))selected=waypoints;
   heldPose(root.p,root.q);world.propagateModifiedBodyPositionsToColliders();lastCollision=oldCollision;
   if(selected)break;
  }
  return selected?{waypoints:selected,key:target.key,distance:target.distance,angle:target.angle}:null;
 }
 function startDocking(previous){
  const plan=dockingPlan(previous);if(!plan)return false;
  const [first,...remaining]=plan.waypoints;begin(first.p,first.q,false);motion.docking={...plan,remaining};motion.duration=Math.max(.12,motion.duration);return true;
 }
 function carriedContact(){if(!held)return false;const heldSet=new Set(held.ids);let touched=false;
  for(const b of car.bodies)for(let i=0;i<b.numColliders();i++)world.contactPairsWith(b.collider(i),other=>{if(heldSet.has(bodyPart.get(other.parent()?.handle)?.id))world.contactPair(b.collider(i),other,m=>{for(let j=0;j<m.numSolverContacts();j++)if(m.solverContactDist(j)<.1)touched=true;});});return touched;
 }
 // Every chassis/hook corner and each spherical wheel center is followed over
 // the complete rest window. A turnaround cannot pass by returning to its start.
 const restLocalPoints=groups.get(car.body.handle).children.flatMap(m=>{const a=m.geometry.attributes.position,out=[];for(let i=0;i<a.count;i++)out.push(V(a.getX(i),a.getY(i),a.getZ(i)).applyQuaternion(m.quaternion).add(m.position));return out;}).filter((p,i,a)=>a.findIndex(q=>q.equals(p))===i);
 function restPoints(){const p=pos(car.body),q=quat(car.body);return [...restLocalPoints.map(v=>v.clone().applyQuaternion(q).add(p)),...sim.car.wheels.map(w=>pos(w.b))];}
 function startRest(points){return{since:elapsed,min:points.map(p=>p.clone()),max:points.map(p=>p.clone()),excursion:0};}
 function wholeCarInParking(){const d=parts.get('downstream'),dq=quat(d.body).invert(),dp=pos(d.body),relative=dq.clone().multiply(quat(car.body)),center=pos(car.body).sub(dp).applyQuaternion(dq);let low=Infinity,high=-Infinity;
  for(const p of restLocalPoints){const z=p.clone().applyQuaternion(relative).add(center).z;low=Math.min(low,z);high=Math.max(high,z);}
  for(const w of sim.car.wheels){const z=pos(w.b).sub(dp).applyQuaternion(dq).z;low=Math.min(low,z-5);high=Math.max(high,z+5);}
  return low>=312&&high<=418;
 }
 function supportedOnBlue(){const b=parts.get('downstream').body;return sim.car.wheels.every(w=>{for(let i=0;i<b.numColliders();i++){const hit=w.c.contactCollider(b.collider(i),.1);if(hit&&hit.distance<=.1&&hit.normal1.y<-.7&&hit.point1.y<w.b.translation().y)return true;}return false;});}
 function touchesBase(){let touched=false;for(const b of car.bodies)for(let i=0;i<b.numColliders();i++)world.contactPairsWith(b.collider(i),other=>{if(['base','base-socket'].includes(sim.owners.get(other.handle)))world.contactPair(b.collider(i),other,m=>{for(let j=0;j<m.numSolverContacts();j++)if(m.solverContactDist(j)<.1)touched=true;});});return touched;}
 function tick(dt){
  if(motion&&held){const m=motion,before=pose(parts.get(held.id)),f=Math.min(1,(m.elapsed+dt)/m.duration),R=m.from.q.clone().slerp(m.to.q,f),P=m.docking?m.from.p.clone().lerp(m.to.p,f):m.fromGrip.clone().lerp(m.toGrip,f).sub(held.grip.clone().applyQuaternion(R));heldPose(P,R);
   const trial=collision(m.penetrations);
   if(trial.blocked){heldPose(before.p,before.q);if(!m.docking&&m.drop&&startDocking())lastError=null;else{lastError='contact blocked transport';motion=null;tail=.25;}}
   else{
    const close=m.drop&&!m.docking&&P.distanceTo(m.to.p)<6&&R.angleTo(m.to.q)<.07;
    if(close&&startDocking(before))lastError=null;
    else{m.penetrations=trial.contacts;m.elapsed+=dt;if(f>=1){motion=null;
     if(m.docking){const next=m.docking.remaining.shift();if(next){begin(next.p,next.q,false);motion.docking=m.docking;motion.duration=Math.max(.12,motion.duration);}else{dockingEvents.push({time:elapsed,key:m.docking.key,distance:m.docking.distance,angle:m.docking.angle});release(false);}}
     else if(m.drop)release();
    }}
   }
  }
  if(!motion)tail=Math.max(0,tail-dt);
  clamps();sim.step();elapsed+=dt;
  if(phase==='active'&&launch&&!held?.ids.includes('car')){
   launchElapsed+=dt;const row=sim.run(0).latest,p=pos(car.body);
   if(!startSeen&&row?.supports.every(a=>a.includes('upstream'))&&graph().rooted.has('upstream')){startSeen=true;routeStartedAt=elapsed;}
   if(startSeen){
    for(const hits of row.contacts)for(const id of hits)visited.add(id);
    if(carriedContact())transported=true;if(touchesBase())grounded=true;
    const velocity=car.body.linvel(),omega=car.body.angvel();
    const eligible=!transported&&!grounded&&visited.has('curve')&&visited.has('hill')&&connectedRoute()&&Math.hypot(velocity.x,velocity.y,velocity.z)<5&&Math.hypot(omega.x,omega.y,omega.z)<.1&&supportedOnBlue()&&wholeCarInParking();
    if(!eligible)restWindow=null;else{
     const points=restPoints();if(!restWindow)restWindow=startRest(points);
     for(let i=0;i<points.length;i++){restWindow.min[i].min(points[i]);restWindow.max[i].max(points[i]);restWindow.excursion=Math.max(restWindow.excursion,restWindow.max[i].distanceTo(restWindow.min[i]));}
     if(restWindow.excursion>2)restWindow=startRest(points);
     if(elapsed-restWindow.since>=1){phase='success';goalEvidence={time:elapsed,routeStartedAt,position:p.toArray(),visited:[...visited],parkingDwell:elapsed-restWindow.since,excursion:restWindow.excursion,allWheelsSupported:true,wholeCarInParking:true,transported,grounded};}
    }
   }
  }
 }
 // Ordinary freely resting parked parts; only assembled native-style clips retain.
 for(const p of parts.values())if(p.id!=='upstream'&&p.id!=='car')mode(p,RAPIER.RigidBodyType.Dynamic);
 for(let i=0;i<600;i++){clamps();sim.step();}sim.resetAudit();render();
 function projected(){const out={};for(const p of parts.values()){const targets=[];for(const b of bodies(p))for(const m of groups.get(b.handle)?.children??[]){const a=m.geometry.attributes.position;const stride=Math.max(1,Math.floor(a.count/12));for(let i=0;i<a.count;i+=stride){const v=V(a.getX(i),a.getY(i),a.getZ(i)).applyMatrix4(m.matrixWorld).project(camera);if(Math.abs(v.x)<1&&Math.abs(v.y)<1)targets.push({x:(v.x+1)/2,y:(1-v.y)/2});}}
   out[p.id]=targets.find(point=>{raycaster.setFromCamera(new THREE.Vector2(point.x*2-1,1-point.y*2),camera);const h=raycaster.intersectObjects(allMeshes,false)[0];return h?.object.userData.piece===p.id;})??null;
  }return out;}
 return{
  submit(a){lastError=null;if(motion||tail>1e-9)return{accepted:false,error:'busy'};
   if(a.action==='look'){view={azimuth:a.azimuth,elevation:a.elevation};tail=.1;render();return{accepted:true};}
   if(a.action==='wait'){tail=a.seconds;return{accepted:true};}
   if(a.action==='grasp'){
    if(held)return{accepted:false,error:'one grip is already occupied'};render();raycaster.setFromCamera(new THREE.Vector2(a.x*2-1,1-a.y*2),camera);const hit=raycaster.intersectObjects(allMeshes,false)[0],id=hit?.object.userData.piece;if(!id||!parts.has(id))return{accepted:false,error:'no exposed movable surface at that point'};const base=hold(id,Boolean(a.group),hit.point);begin(base.p.clone().add(V(0,a.lift??40,0)),base.q,false);return{accepted:true};
   }
   if(a.action==='release'){release();return{accepted:true};}
   if(a.action==='place'||a.action==='move'){if(!held)return{accepted:false,error:'grasp a part first'};const base=pose(parts.get(held.id)),R=Q(a.yaw??0,a.pitch??0,a.roll??0).multiply(base.q),P=base.p.add(held.grip.clone().applyQuaternion(base.q)).add(V(a.right??0,a.lift??0,-(a.away??0))).sub(held.grip.clone().applyQuaternion(R));begin(P,R,a.action==='place');return{accepted:true};}
   return{accepted:false,error:'unknown action'};
  },
  advance(dt){const n=Math.max(1,Math.ceil(dt*1200)),h=dt/n,original=world.timestep;world.timestep=h;for(let i=0;i<n;i++)tick(h);world.timestep=original;},busy(){return Boolean(motion)||tail>1e-9;},time(){return elapsed;},
  observe(){return{feedback:{},text:null};},status(){return{phase,termination:phase==='success'?'success':null};},render,
  snapshot(){render();return{seed,required,view,phase,time:elapsed,held:held?.id??null,gripLocal:held?.grip.toArray()??null,heldIds:held?.ids??[],lastError,lastCollision,parts:Object.fromEntries([...parts].map(([id,p])=>{const s=pose(p);return[id,{position:s.p.toArray(),quaternion:s.q.toArray(),bodyType:p.body.bodyType()}];})),pick:projected(),attached:[...clamps()],connectedRoute:connectedRoute(),railJoints:[...endJoints.keys()],supportJoints:[...supportJoints.keys()],dockingEvents,goalEvidence,launch,startSeen,grounded,visited:[...visited],restSince:restWindow?.since??null,transported,routeStartedAt,physics:sim.run(0)};},
  controls:{hint:'Click an exposed part to grasp. Right-drag orbits. Relative moves use millimetres and world-axis turns use degrees; nearby matching fittings may guide a release into its seat.',buttons:[{label:'Top',action:{action:'look',azimuth:0,elevation:90}},{label:'Rear',action:{action:'look',azimuth:145,elevation:28}},{label:'Release',action:{action:'release'}},{label:'Wait1s',action:{action:'wait',seconds:1}}]},
  gesture(g){if(g.type==='pick')return{action:'grasp',x:g.x,y:g.y,lift:40};if(g.type==='release')return{action:'release'};if(g.type==='orbit')return{action:'look',azimuth:view.azimuth+g.dx*180,elevation:Math.max(5,Math.min(90,view.elevation-g.dy*100))};return null;},
  destroy(){renderer.dispose();world.free();}
 };
}};
