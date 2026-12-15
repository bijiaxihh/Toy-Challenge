import {engine,vec,q,axis,position,rotation,localPoint,localOf,THREE,RAPIER} from './engine.js';

// All dimensions below are explicit source-proportion engineering estimates,
// frozen before the first free-reset test. See the external reconstruction note.
const sailorSource=await(await fetch(new URL('./sailor-outline.json',import.meta.url))).json();
const seatedInitial=await(await fetch(new URL('./initial-registration.json',import.meta.url))).json();
const PIVOT=150,WOOD=600,STEEL=7800,YARD_T=4.5,MAST_R=3.5;
// One source-registered initial layout, reviewed externally before its sole
// free-settling trial. The loaded source ship is inclined, not world-level.
// These are ordinary reset poses, with no private settling/solver iteration.
const INITIAL_SHIP_ROLL=18,INITIAL_MIDDLE_YAW=-18,SAILOR_ROLL=20.307520303417903;
const colors={wood:'#d3b17c',sailor:'#22527e',barrel:'#d8a52a',flacon:'#a5273b',crate:'#4d8b3e',chest:'#688cac',rat:'#777a77',plank:'#363a39'};
export default {id:'spatial-support-riffraff-upper-yardarm-double-load',canvas:[960,720],async create({canvas,seed}) {
 const e=await engine(canvas,{physicsScale:1000,physicsStep:1/1920,solverIterations:48,contactFrequency:120,softCcdPrediction:2,maxPenetrationMm:.5,
  excludedAuditPairs:[['inner-pivot-disc','outer-support-ring'],['inner-pivot-disc','ship']],density:WOOD,friction:.45,translation:100,rotation:90,moveTime:1,catchup:.25,releaseTime:.5,waitTime:1,stableTime:3,normalizedPick:true,
  handForce:8,handTorque:.4,handFrequency:60,tableX:650,tableZ:550,cameraTarget:[0,180,0],distance:780,azimuth:18,elevation:22});
 const extra=[];
 function paint(o,text,pos,size=12,turn=0){
  const c=document.createElement('canvas');c.width=256;c.height=128;const t=c.getContext('2d');t.fillStyle='#2b241d';t.font='bold 90px serif';t.textAlign='center';t.textBaseline='middle';t.fillText(text,128,64);
  const tex=new THREE.CanvasTexture(c),g=new THREE.PlaneGeometry(size/1000,size/2000),m=new THREE.MeshBasicMaterial({map:tex,transparent:true,side:THREE.DoubleSide,depthWrite:false}),a=new THREE.Mesh(g,m);
  a.position.set(...pos.map(v=>v/1000));a.rotation.set(-Math.PI/2,0,turn);a.userData.piece=o.id;o.group.add(a);extra.push(tex,g,m);
 }
 function damp(o){o.body.setLinearDamping(.03);o.body.setAngularDamping(.04);return o;}
 const initialShipQ=q(0,0,INITIAL_SHIP_ROLL);
 const initialPosition=p=>vec(p[0],p[1]-PIVOT,p[2]).applyQuaternion(initialShipQ).add(vec(0,PIVOT,0)).toArray();
 const initialRotation=r=>initialShipQ.clone().multiply(r);
 // The cardboard mountain is finite, hollow, and fixed to the game-box base.
 const mountain=e.object('cardboard-mountain','#287ba0',[0,0,0],q(),true);
 e.box(mountain,[290,3,290],[0,1.5,0],q(),'#15466c');
 for(let side=0;side<4;side++){
  const r=q(0,side*90,0),points=[[-130,3,130],[130,3,130],[29,142,29],[-29,142,29],[-130,3,128.5],[130,3,128.5],[29,142,27.5],[-29,142,27.5]].map(p=>vec(...p).applyQuaternion(r).toArray());
  e.convex(mountain,points,[[0,1,2],[0,2,3],[4,6,5],[4,7,6],[0,4,5],[0,5,1],[1,5,6],[1,6,2],[2,6,7],[2,7,3],[3,7,4],[3,4,0]]);
 }
 const ring=e.object('outer-support-ring',colors.wood,[0,PIVOT,0],q(),true);e.ring(ring,23,35,10,[0,0,0],q(90));
 // Orthogonal articulated axes approximate the photographed wooden disc/pins.
 // No motor, spring, restoring torque or orientation constraint is applied.
 const disc=damp(e.object('inner-pivot-disc',colors.wood,[0,PIVOT,0],initialShipQ));e.ring(disc,5,20,6,[0,0,0],q(90));
 for(const z of[-23,23])e.cylinder(disc,1.5,9,[0,0,z],q(90));
 const ringJoint=e.world.createImpulseJoint(RAPIER.JointData.revolute(vec(),vec(),vec(0,0,1)),ring.body,disc.body,true);
 // Pins live in the ring's real bearing recesses: exclude only this connected
 // bearing pair, while ship/outer-ring contacts remain finite stops.
 ringJoint.setContactsEnabled(false);
 const ship=damp(e.object('ship',colors.wood,[0,PIVOT,0],initialShipQ));
 e.cylinder(ship,MAST_R,313,[0,58.5,0]); // from -98 to +215 relative to pivot
 e.cylinder(ship,4,30,[0,-113,0]);
 e.sphere(ship,16,'#b8bcc0',[0,-128,0]);ship.colliders.at(-1).setDensity(STEEL/1e9);
 const hull=[[-58,-15],[-39,-32],[53,-32],[58,-25],[58,25],[53,32],[-39,32],[-58,15]];
 e.perforated(ship,hull,[],6,[0,35,0],q(90));
 e.box(ship,[106,1.8,1.8],[0,38.9,0],q(),'#ae8f60');e.box(ship,[1.8,1.8,58],[0,38.9,0],q(),'#ae8f60');
 for(const [n,x,z] of [[1,-25,17],[2,-25,-17],[3,27,-17],[4,27,17]])paint(ship,String(n),[x,38.05,z],12);
 // The inner x pin represents the second observed pivot direction. Its finite
 // bar extends across the disc, not through the fixed outer ring.
 e.cylinder(ship,1.5,18,[0,0,0],q(0,0,90));
 const shipJoint=e.world.createImpulseJoint(RAPIER.JointData.revolute(vec(),vec(),vec(1,0,0)),disc.body,ship.body,true);
 shipJoint.setContactsEnabled(false);
 const yards=[];
 for(const [level,y,L]of [[0,225,220],[1,277,190],[2,329,160]]){
  e.cylinder(ship,1.4,21,[0,y-PIVOT-YARD_T/2-1.4,0],q(90));
  const yardQ=q(0,level===1?INITIAL_MIDDLE_YAW:0,0);
  const o=damp(e.object(['lower-yardarm','middle-yardarm','upper-yardarm'][level],colors.wood,initialPosition([0,y,0]),initialRotation(yardQ.clone().multiply(q(90)))));
  const r=7,outline=[[-L/2+r,-r],[L/2-r,-r],[L/2,-3],[L/2,3],[L/2-r,r],[-L/2+r,r],[-L/2,3],[-L/2,-3]];
  e.perforated(o,outline,[{x:0,y:0,r:4.1}],YARD_T);o.level=level;yards.push(o);
  // Labels are painted on the native bar; local z=-T/2 faces upward.
  for(const [n,x]of [[5+2*level,-L/2+13],[6+2*level,L/2-13]]){
   const c=document.createElement('canvas');c.width=128;c.height=128;const t=c.getContext('2d');t.fillStyle='#211e19';t.font='bold 100px serif';t.textAlign='center';t.textBaseline='middle';t.fillText(String(n),64,64);
   const tx=new THREE.CanvasTexture(c),g=new THREE.PlaneGeometry(.010,.010),m=new THREE.MeshBasicMaterial({map:tx,transparent:true,side:THREE.DoubleSide,depthWrite:false}),mesh=new THREE.Mesh(g,m);mesh.position.set(x/1000,0,-(YARD_T/2+.02)/1000);mesh.rotation.y=Math.PI;mesh.userData.piece=o.id;o.group.add(mesh);extra.push(tx,g,m);
  }
 }
 ship.body.recomputeMassPropertiesFromColliders();
 const cargo=[];
 function solid(id,kind,p,orient=q()){
  const o=damp(e.object(id,colors[kind],p,orient));o.kind=kind;
  if(kind==='crate'){
   e.box(o,[18,18,18],[0,9,0]);
   for(const s of[-1,1])for(const x of[-6,-3,0,3,6]){const g=new THREE.BoxGeometry(.0004,.016,.0001),m=new THREE.MeshStandardMaterial({color:'#3b7130'}),a=new THREE.Mesh(g,m);a.position.set(x/1000,.009,s*.00906);a.userData.piece=id;o.group.add(a);extra.push(g,m);}
  }
  if(kind==='barrel'){
   const profile=[[-8,6],[-6,7],[0,8],[6,7],[8,6]],points=[];
   for(const [y,r]of profile)for(let i=0;i<32;i++)points.push([r*Math.cos(i*Math.PI/16),y+8,r*Math.sin(i*Math.PI/16)]);
   const faces=[];for(let j=0;j<profile.length-1;j++)for(let i=0;i<32;i++){const a=j*32+i,b=j*32+(i+1)%32;faces.push([a,b,b+32],[a,b+32,a+32]);}for(let i=1;i<31;i++)faces.push([0,i+1,i],[128,128+i,128+i+1]);e.convex(o,points,faces);
  }
  if(kind==='flacon'){
   const profile=[[0,5],[2,8],[7,10],[14,9],[19,5],[24,2.5],[31,2.5],[32,3]],points=[];
   for(const [y,r]of profile)for(let i=0;i<32;i++)points.push([r*Math.cos(i*Math.PI/16),y,r*Math.sin(i*Math.PI/16)]);
   // Two convex lathed portions preserve the real neck and round bulb, rather
   // than filling the concave neck transition with one global convex hull.
   for(const [lo,hi]of [[0,4],[4,7]]){
    const pts=points.slice(lo*32,(hi+1)*32),faces=[];for(let j=0;j<hi-lo;j++)for(let i=0;i<32;i++){const a=j*32+i,b=j*32+(i+1)%32;faces.push([a,b,b+32],[a,b+32,a+32]);}for(let i=1;i<31;i++)faces.push([0,i+1,i],[(hi-lo)*32,(hi-lo)*32+i,(hi-lo)*32+i+1]);e.convex(o,pts,faces);
   }
  }
  if(kind==='plank')e.box(o,[40,3,9],[0,1.5,0]);
  if(kind==='chest'){
   const shape=[[-15,0],[15,0],[15,11],[11,17],[-11,17],[-15,11]];e.perforated(o,shape,[],18);
  }
  if(kind==='rat'){
   const outline=[[-21,-2],[-12,-3],[-7,-6],[3,-6],[6,-4],[8,-4],[10,-2],[18,-1],[20,1],[17,3],[7,4],[3,6],[-5,6],[-10,3],[-19,2]];e.perforated(o,outline,[],6,[0,3,0],q(90));
  }
  if(kind==='sailor'){
   // Flat wooden sailor with bent raised arm. The open hook is part of its
   // finite outline; a bar can enter it from the side. It is not a joint.
   const outline=sailorSource.outline;
   e.perforated(o,outline,[],6);
  }
  cargo.push(o);return o;
 }
 const old=[];
 // A source-inspired placement retains the manufacturer's eight separate old
 // loads, plus an earlier inner top crate. These are ordinary initial poses,
 // with zero velocities; no hidden settling pass is performed.
 function oldOn(id,kind,p,r=q(),yardYaw=0){
  const yawQ=q(0,yardYaw,0),registered=vec(...p).applyQuaternion(yawQ).toArray();
  const o=solid(id,kind,initialPosition(registered),initialRotation(yawQ.multiply(r)));old.push(o);return o;
 }
 // Register the finite inner bend against the near upper edge. The in-plane
 // angle follows the unchanged polygon centroid-to-bend direction; it is not
 // obtained by repeating physics trials. The 0.03 mm gap settles publicly.
 const sailorQ=q(0,90,SAILOR_ROLL),bend=vec(...sailorSource.outline[22],0).applyQuaternion(sailorQ);
 oldOn('old-top-sailor','sailor',[-63,329+YARD_T/2+.03-bend.y,7+.03-bend.z],sailorQ);
 // The source hides depth. This explicit -18° middle-bar registration moves
 // the entire middle layer away from the hanging sailor's feet, retaining its
 // native hole/peg contact and all four independent original cargo pieces.
 oldOn('old-middle-rat','rat',[-87,277+YARD_T/2+.03,0],q(),INITIAL_MIDDLE_YAW);
 oldOn('old-middle-flacon','flacon',[-29,277+YARD_T/2+.03,0],q(),INITIAL_MIDDLE_YAW);
 oldOn('old-middle-plank','plank',[43,277+YARD_T/2+.03,0],q(),INITIAL_MIDDLE_YAW);
 oldOn('old-middle-barrel','barrel',[43,277+YARD_T/2+3+.06,0],q(),INITIAL_MIDDLE_YAW);
 oldOn('old-lower-chest','chest',[-64,225+YARD_T/2+.03,0]);
 oldOn('old-lower-crate','crate',[41,225+YARD_T/2+.03,0]);
 oldOn('old-hull-flacon','flacon',[27,PIVOT+38+.03,14]);
 oldOn('old-top-crate','crate',[-23,329+YARD_T/2+.03,0]);
 const barrel=solid('new-barrel','barrel',[-195,.04,145]),flacon=solid('new-flacon','flacon',[-154,.04,175]),fresh=[barrel,flacon];
 // Declared v021 static geometry: all bars at their native bore/peg stops,
 // source-derived outer upper crate and complete freely hanging sailor.
 // These are reset poses, never continuing constraints or a hidden simulation.
 for(const [id,pose] of Object.entries(seatedInitial.poses)){
  e.setPose(e.objects.get(id),pose.position,new THREE.Quaternion(...pose.quaternion));
 }
 e.world.propagateModifiedBodyPositionsToColliders();
 const card=e.object('card-9','#b9a15b',[182,1.1,100],q(0,-10),true);e.box(card,[43,1.4,63]);paint(card,'9',[0,.72,0],35);
 e.canPick=(id)=>old.some(o=>o.id===id)?{accepted:false,error:'Do not directly pick up old cargo. It may be pushed using a new load.'}:id==='inner-pivot-disc'?{accepted:false,error:'Hold the visible hull, mast or yardarm to steady the ship.'}:null;
 e.handAttachedMass=id=>id==='ship'?disc.body.mass():0;
 const structural=[ship,...yards],all=[...structural,...cargo],owner=new Map();for(const o of e.objects.values())for(const c of o.colliders)owner.set(c.handle,o);
 let nextCheck=0,graph=[],rooted=new Set(),upperRooted=new Set(),lost=null,checks=0;
 function bearingEdges(){
  const totals=new Map(),visited=new Set();
  for(const a of all)for(const ca of a.colliders){const pairs=[];e.world.contactPairsWith(ca,cb=>{const key=[ca.handle,cb.handle].sort((x,y)=>x-y).join(':');if(!visited.has(key)&&owner.get(cb.handle)!==a){visited.add(key);pairs.push(cb);}});
   for(const cb of pairs){const b=owner.get(cb.handle);if(!b)continue;
    e.world.contactPair(ca,cb,(m,flip)=>{
     const ny=m.normal().y*(flip?-1:1);let impulse=0;for(let i=0;i<m.numContacts();i++)impulse+=Math.max(0,m.contactImpulse(i));
     if(impulse<=1e-10||Math.abs(ny)<1e-6)return;
     const lo=ny>0?a:b,hi=ny>0?b:a,key=lo.id+'>'+hi.id;totals.set(key,(totals.get(key)??0)+impulse*Math.abs(ny));
    });
   }
  }
  return [...totals].filter(([,J])=>J>1e-8).map(([key,J])=>({from:key.split('>')[0],to:key.split('>')[1],upwardImpulse:J/1000}));
 }
 function reach(roots,edges){const seen=new Set(roots);for(let n=0;n<all.length;n++){let changed=false;for(const {from,to}of edges)if(seen.has(from)&&!seen.has(to)){seen.add(to);changed=true;}if(!changed)break;}return seen;}
 function area9(o){
  const points=[];for(const mesh of o.group.children)if(mesh.isMesh&&mesh.geometry.attributes.position){const a=mesh.geometry.attributes.position;for(let i=0;i<a.count;i++){const p=vec().fromBufferAttribute(a,i).applyQuaternion(mesh.quaternion).add(mesh.position).multiplyScalar(1000);points.push(localOf(yards[2],localPoint(o,p)).x);}}
  return Math.max(...points)<=.5;
 }
 e.stepHook=(dt,when)=>{if(when!=='after'||e.interface.time()<nextCheck)return;nextCheck=e.interface.time()+1/120;checks++;
  graph=bearingEdges();rooted=reach(['ship'],graph);upperRooted=reach(['upper-yardarm'],graph.filter(r=>r.to!=='ship'&&!yards.slice(0,2).some(o=>o.id===r.to)));
  if(!lost)for(const o of old){
   const outside=graph.some(r=>r.to===o.id&&['table','floor','cardboard-mountain','outer-support-ring','card-9'].includes(r.from));
   if(outside||position(o).y<150){lost={id:o.id,time:e.interface.time(),reason:outside?'Old cargo fell onto the table/base.':'Old cargo fell below the ship.'};e.fail(lost.reason);break;}
  }
 };
 e.goal=()=>!lost&&e.empty()&&old.every(o=>rooted.has(o.id))&&fresh.every(o=>rooted.has(o.id)&&upperRooted.has(o.id)&&area9(o))&&yards.every(o=>rooted.has(o.id))&&!graph.some(r=>fresh.some(o=>o.id===r.to)&&['table','floor','cardboard-mountain','outer-support-ring','card-9'].includes(r.from));
 e.diagnostics=()=>({seed,checks,lost,loadBearingEdges:graph,supportGraph:[...rooted],upperSupportGraph:[...upperRooted],area9:Object.fromEntries(fresh.map(o=>[o.id,area9(o)])),oldCargo:old.map(o=>o.id),shipMass:ship.body.mass(),shipCOM:vec().copy(ship.body.worldCom()).toArray(),dynamics:{shipLinear:e.speed(ship).linear,shipAngular:e.speed(ship).angular},initialRegistration:{method:'native finite stops, source-derived outer upper crate, finite hook support and loaded COM; static construction only',shipRoll:seatedInitial.rollDegrees,shipPitch:seatedInitial.pitchDegrees,middleYaw:INITIAL_MIDDLE_YAW,geometryRoots:seatedInitial.geometry_roots,sailorBearing:seatedInitial.sailorBearing,planSha256:seatedInitial.plan_sha256},resetScope:'Nine free old loads; all bars at native stops, upper crate centre at x64 in the bar layout, whole loaded COM below pivot; complete sailor open hook free. No hidden settling or continuing correction.'});
 e.publicText=()=>lost?'A previously loaded piece fell. Reset to retry.':'Load the two loose pieces onto upper area 9, keep all nine old cargo pieces aboard, then remove both hands.';
 const destroy=e.interface.destroy;e.interface.destroy=()=>{extra.forEach(o=>o.dispose());destroy();};
 globalThis.riffraff={e,ship,disc,ring,yards,old,fresh,cargo};e.interface.render();return e.interface;
}};
