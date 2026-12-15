import {engine,vec,q,position,rotation,localOf,THREE,RAPIER} from './engine.js';

const ID='spatial-trajectory-naef-sphaera-three-balls';
const R=3, HEIGHT=9, UNDER=6.8, DOOR=8;
const walls=[
 {inner:8.6,outer:12.6,doors:[90]},
 {inner:17.6,outer:21.6,doors:[270]},
 {inner:26.6,outer:30.6,doors:[0,180]},
 {inner:35.6,outer:39.6,doors:[90,270]},
 {inner:44.6,outer:48.6,doors:[0,180]},
];
const FACES=[[0,3,2],[0,2,1],[4,5,6],[4,6,7],[0,1,5],[0,5,4],[1,2,6],[1,6,5],[2,3,7],[2,7,6],[3,0,4],[3,4,7]];
const rad=a=>a*Math.PI/180;

export default {id:ID,canvas:[960,720],async create({canvas,seed}){
 const e=await engine(canvas,{physicsScale:1000,physicsStep:1/1920,softCcdPrediction:3,contactFrequency:800,solverIterations:48,maxPenetrationMm:.35,density:600,friction:.28,translation:100,rotation:120,moveTime:.65,waitTime:1,stableTime:.6,pickable:[],tableX:430,tableZ:360,cameraTarget:[0,105,0],distance:240,elevation:70,azimuth:0});
 for(const light of e.scene.children)if(light.isDirectionalLight){light.shadow.bias=0;light.shadow.normalBias=.00025;}
 const bowl=e.object('held-sphaera-bowl','#d6b17b',[0,100,0]);
 bowl.body.setBodyType(RAPIER.RigidBodyType.KinematicPositionBased,true);
 // Only the three dynamic balls can contact the held bowl. Their contact-pair
 // queries audit those pairs, avoiding a redundant traversal of every wood part.
 bowl.auditStatic=true;

 // The outside hemisphere is a convex, source-scaled solid, including the actual
 // planar floor. Its render surface and convex collision hull share vertices.
 const profile=[];
 for(let j=0;j<=10;j++){
  const a=Math.PI/2*j/10,y=-43+43*(1-Math.cos(a)),radius=61.55*Math.sin(a);
  for(let i=0;i<96;i++)profile.push([radius*Math.cos(2*Math.PI*i/96),y,radius*Math.sin(2*Math.PI*i/96)]);
 }
 const shellFaces=[];
 for(let j=0;j<10;j++)for(let i=0;i<96;i++){
  const n=(i+1)%96,a=j*96+i,b=j*96+n,c=(j+1)*96+n,d=(j+1)*96+i;
  shellFaces.push([a,b,d],[b,c,d]);
 }
 for(let i=1;i<95;i++)shellFaces.push([960,960+i,960+i+1]);
 e.convex(bowl,profile,shellFaces.map(f=>[...f].reverse()),[0,0,0],q(),'#d8b581');
 const floorCollider=bowl.colliders.at(-1);

 function arc(inner,outer,start,end,startOuter=start,endOuter=end){
  const n=Math.max(1,Math.ceil((end-start)/360*192));
  for(let j=0;j<n;j++){
   const a=rad(start+(end-start)*j/n),b=rad(start+(end-start)*(j+1)/n);
   const aa=rad(startOuter+(endOuter-startOuter)*j/n),bb=rad(startOuter+(endOuter-startOuter)*(j+1)/n);
   const plane=[[inner*Math.cos(a),inner*Math.sin(a)],[outer*Math.cos(aa),outer*Math.sin(aa)],[outer*Math.cos(bb),outer*Math.sin(bb)],[inner*Math.cos(b),inner*Math.sin(b)]];
   const points=[0,UNDER].flatMap(y=>plane.map(([x,z])=>[x,y,z]));
   const mesh=e.convex(bowl,points,FACES.map(f=>[...f].reverse()),[0,0,0],q(),'#a58053');
   mesh.userData.renderSkip=new Set([...(j>0?[4,5]:[]),...(j<n-1?[8,9]:[])]);
  }
 }
 for(const w of walls){
  const inner=w.inner+.9,outer=w.outer-.9;
  const hi=Math.asin(DOOR/2/inner)*180/Math.PI,ho=Math.asin(DOOR/2/outer)*180/Math.PI;
  const doors=[...w.doors].sort((a,b)=>a-b);
  for(let i=0;i<doors.length;i++){
   const a=doors[i],b=doors[(i+1)%doors.length]+(i===doors.length-1?360:0);
   arc(inner,outer,a+hi,b-hi,a+ho,b-ho);
  }
  // Continuous upper ring: no acrylic cover and no fake open-topped exits.
  const before=bowl.group.children.length;
  e.ring(bowl,w.inner,w.outer,HEIGHT-UNDER,[0,(HEIGHT+UNDER)/2,0],q(90,0,0),'#d7b780',192);
  for(const mesh of bowl.group.children.slice(before))mesh.userData.renderSkip=new Set([4,5,8,9]);
 }
 e.cylinder(bowl,3,HEIGHT,[0,HEIGHT/2,0],q(),'#be965f');
 arc(54.5,62.5,0,360);
 const rimStart=bowl.group.children.length;
 e.ring(bowl,53.6,62.5,HEIGHT-UNDER,[0,(HEIGHT+UNDER)/2,0],q(90,0,0),'#d7b780',192);
 for(const mesh of bowl.group.children.slice(rimStart))mesh.userData.renderSkip=new Set([4,5,8,9]);

 // Batch identical wood materials for rendering only. Every original collider
 // and every external surface remains unchanged. Only coincident internal sector
 // faces are omitted from the visible wood. Thousands of individual draw calls
 // are unnecessary for a single held wooden object.
 const renderGroups=new Map();
 for(const mesh of [...bowl.group.children])if(mesh.isMesh){
  mesh.updateMatrix();const key=mesh.material.color.getHexString();
  const group=renderGroups.get(key)??{material:mesh.material,positions:[],normals:[]};
  const original=mesh.geometry.clone().applyMatrix4(mesh.matrix);
  const geometry=original.index?original.toNonIndexed():original;
  const positions=geometry.attributes.position.array,normals=geometry.attributes.normal.array;
  for(let i=0;i<positions.length;i+=9)if(!mesh.userData.renderSkip?.has(i/9)){
   group.positions.push(...positions.slice(i,i+9));group.normals.push(...normals.slice(i,i+9));
  }
  renderGroups.set(key,group);mesh.visible=false;
  geometry.dispose();if(geometry!==original)original.dispose();
 }
 for(const group of renderGroups.values()){
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(group.positions,3));
  geometry.setAttribute('normal',new THREE.Float32BufferAttribute(group.normals,3));
  const mesh=new THREE.Mesh(geometry,group.material);mesh.castShadow=true;mesh.receiveShadow=true;mesh.userData.piece=bowl.id;bowl.group.add(mesh);
 }
 // A small printed manufacturer wordmark on the front shell is an ordinary
 // source-visible orientation landmark, not an added steering overlay.
 const cv=document.createElement('canvas');cv.width=256;cv.height=100;const cx=cv.getContext('2d');
 cx.clearRect(0,0,256,100);cx.fillStyle='#3f3325';cx.font='bold 68px serif';cx.textAlign='center';cx.fillText('naef',128,72);
 const tx=new THREE.CanvasTexture(cv),logo=new THREE.Mesh(new THREE.PlaneGeometry(.014,.0055),new THREE.MeshBasicMaterial({map:tx,transparent:true,depthWrite:false}));
 logo.position.set(0,-.006,.061);bowl.group.add(logo);

 // D3 authored natural final-door middle game; not a measured source frame.
 const starts=[[6.25,270],[15.1,75],[15.1,105]];
 const balls=starts.map(([r,a],i)=>{
  const ball=e.object(`steel-ball-${i+1}`,'#bac1c5',[r*Math.cos(rad(a)),100+R+.03,r*Math.sin(rad(a))]);
  e.sphere(ball,R);ball.body.setLinearDamping(.025);ball.body.setAngularDamping(.025);
  ball.colliders[0].setDensity(7800/1e9);ball.colliders[0].setRestitution(.06);ball.body.recomputeMassPropertiesFromColliders();
  ball.material.metalness=.85;ball.material.roughness=.2;return ball;
 });
 let pitch=0,roll=0,movement=null,mouseDuration=.04;
 const originalSubmit=e.interface.submit;
 e.interface.submit=a=>{
  if(a.action==='select'){
   if(a.duration!==undefined){
    if(!Number.isFinite(a.duration)||a.duration<=0)return{accepted:false,error:'Mouse rotation time must be positive seconds.'};
    mouseDuration=a.duration;
   }
   return{accepted:true,error:null};
  }
  if(a.action==='tilt'){
   if(e.interface.busy())return{accepted:false,error:'busy'};
   const result=originalSubmit({action:'wait',duration:a.duration});
   if(result.accepted)movement={fromPitch:pitch,fromRoll:roll,toPitch:a.pitch,toRoll:a.roll,duration:a.duration,time:0};
   return result;
  }
  if(!['wait','look','front'].includes(a.action))return{accepted:false,error:'Tilt the whole held bowl; the retained balls cannot be picked individually.'};
  return originalSubmit(a);
 };
 e.beforeServo=dt=>{
  if(movement){
   movement.time=Math.min(movement.duration,movement.time+dt);
   const t=movement.time/movement.duration;
   pitch=movement.fromPitch+(movement.toPitch-movement.fromPitch)*t;
   roll=movement.fromRoll+(movement.toRoll-movement.fromRoll)*t;
   if(t>=1)movement=null;
   bowl.body.setNextKinematicRotation(q(pitch,0,roll));
  }
 };
 const local=ball=>localOf(bowl,position(ball));
 const inside=ball=>{const p=local(ball),r=Math.hypot(p.x,p.z);return r>=3+R-.05&&r<=9.5-R+.05&&p.y>=R-.05&&p.y<=HEIGHT-R+.05;};
 const contact=ball=>e.touching(ball,bowl,.05);
 e.goal=()=>balls.every(ball=>inside(ball)&&contact(ball)&&e.speed(ball).linear<1);
 e.diagnostics=()=>({bowlAngles:{pitch,roll,targetPitch:movement?.toPitch??pitch,targetRoll:movement?.toRoll??roll},balls:balls.map(ball=>{
  const p=local(ball),r=Math.hypot(p.x,p.z);return{id:ball.id,local:p.toArray(),radius:r,angle:Math.atan2(p.z,p.x)*180/Math.PI,velocity:vec().copy(ball.body.linvel()).toArray(),angularVelocity:vec().copy(ball.body.angvel()).toArray(),worldLinearSpeedMm_s:e.speed(ball).linear,inCentre:inside(ball),woodContact:contact(ball)};
 })});
 e.publicText=()=>`Held-bowl pitch ${pitch.toFixed(2)} degrees, roll ${roll.toFixed(2)} degrees. Mouse drag rotation time ${mouseDuration} seconds. Collect all three steel balls in the central channel and let them settle. All lower passages are described in the instruction; regression is recoverable.`;
 const originalGesture=e.interface.gesture;
 e.interface.gesture=a=>{
  if(a.type==='pick')return ['held-sphaera-bowl','steel-ball-1','steel-ball-2','steel-ball-3'].includes(e.pickPixel(a.x,a.y,true))?{action:'select'}:null;
  if(a.type==='drag'){
   const sensitivity=a.rotate?40:8;
   return{action:'tilt',pitch:Math.round((pitch+a.dy*sensitivity)*100)/100,roll:Math.round((roll-a.dx*sensitivity)*100)/100,duration:mouseDuration};
  }
  return ['orbit','zoom'].includes(a.type)?originalGesture(a):null;
 };
 e.interface.controls={hint:'Choose a Drag time, then drag the bowl: down = front downhill, right = right downhill. Each drag performs one continuous rotation over the selected time. Fine dragging uses 0.01 degree increments; hold Shift for coarse movement. Wait buttons hold the current angle; right-drag orbits and the wheel zooms.',buttons:[
  ...[.04,.1,.2,.5,1,2].map(duration=>({label:`Drag time ${duration} s`,action:{action:'select',duration}})),
  ...[.05,.1,.25,.5,1,2].map(duration=>({label:`Wait ${duration} s`,action:{action:'wait',duration}})),
  {label:'Level over 0.5 s',action:{action:'tilt',pitch:0,roll:0,duration:.5}},
  {label:'Initial view',action:{action:'front'}}
 ]};
 e.simulate(.2);e.interface.render();return e.interface;
}};
