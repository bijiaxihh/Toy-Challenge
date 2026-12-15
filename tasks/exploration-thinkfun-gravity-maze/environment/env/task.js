import * as THREE from './vendor/three.module.js';
import RAPIER from './vendor/rapier.mjs';
await RAPIER.init();
// Research adaptation with real straight/curved return channels.
// Engineering dimensions and retained prototype features: sources/README.md.
export default {id:'exploration-thinkfun-gravity-maze',canvas:[960,720],async create({canvas,seed}){
const U=.035,R=.005,DT=1/480,WAIT_SECONDS=.25,rad=THREE.MathUtils.degToRad;

const renderer=new THREE.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});
renderer.setPixelRatio(1);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.toneMapping=THREE.ACESFilmicToneMapping;
const scene=new THREE.Scene();scene.background=new THREE.Color('#eaf0f1');scene.add(new THREE.HemisphereLight('#ffffff','#9caaa5',2.3));
const light=new THREE.DirectionalLight('#fffdf5',3);light.position.set(.25,.55,.3);light.castShadow=true;light.shadow.mapSize.set(2048,2048);Object.assign(light.shadow.camera,{left:-.3,right:.3,top:.3,bottom:-.3,near:.01,far:1.4});light.shadow.bias=-.000025;scene.add(light);
const camera=new THREE.PerspectiveCamera(38,1,.001,3),view={azimuth:62,elevation:25,distance:.46};
function updateCamera(){const a=rad(view.azimuth),e=rad(view.elevation),target=new THREE.Vector3(.025,.045,0);camera.position.set(target.x+view.distance*Math.cos(e)*Math.sin(a),target.y+view.distance*Math.sin(e),target.z+view.distance*Math.cos(e)*Math.cos(a));camera.lookAt(target);}
const world=new RAPIER.World({x:0,y:-9.81,z:0});world.timestep=DT;world.lengthUnit=U;world.integrationParameters.contact_natural_frequency=120;world.integrationParameters.numSolverIterations=20;world.integrationParameters.maxCcdSubsteps=4;
const tableBody=world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(0,-.009,0));world.createCollider(RAPIER.ColliderDesc.cuboid(.26,.008,.20).setFriction(.5),tableBody);
const table=new THREE.Mesh(new THREE.BoxGeometry(.52,.016,.4),new THREE.MeshStandardMaterial({color:'#d7ded9',roughness:.9}));table.position.y=-.009;table.receiveShadow=true;scene.add(table);
const board=new THREE.Mesh(new THREE.BoxGeometry(.16,.006,.16),new THREE.MeshStandardMaterial({color:'#3d4b50',roughness:.6}));board.position.y=-.003;board.receiveShadow=true;scene.add(board);
world.createCollider(RAPIER.ColliderDesc.cuboid(.08,.003,.08).setTranslation(0,-.003,0).setFriction(.5));
for(let x=0;x<4;x++)for(let z=0;z<4;z++){const edges=new THREE.EdgesGeometry(new THREE.BoxGeometry(U-.002,.0005,U-.002));const mesh=new THREE.LineSegments(edges,new THREE.LineBasicMaterial({color:'#81959b'}));mesh.position.set((x-1.5)*U,.0008,(z-1.5)*U);scene.add(mesh);}
const clearMat=new THREE.MeshPhysicalMaterial({color:'#a9bdc6',transparent:true,opacity:.86,roughness:.28,depthWrite:true});
const frameEdgeMat=new THREE.LineBasicMaterial({color:'#526d79',transparent:true,opacity:.62});
const objects=new Map();let elapsed=0,steps=0,selected='green',held=null,ball=null,ballMesh=null,outcome='ready',settled=0,stalled=0,accumulator=0,waitRemaining=0,lastMessage='';
const axes={x:new THREE.Vector3(1,0,0),y:new THREE.Vector3(0,1,0),z:new THREE.Vector3(0,0,1)};
function makeObject(id,color,h,fixed=false){const body=world.createRigidBody(fixed?RAPIER.RigidBodyDesc.fixed():RAPIER.RigidBodyDesc.kinematicPositionBased());const group=new THREE.Group();scene.add(group);const o={id,color,h,fixed,body,group,parts:[],colliders:[],grid:null,motion:null,material:new THREE.MeshPhysicalMaterial({color,roughness:.2,transmission:.3,thickness:.0014,ior:1.46})};objects.set(id,o);return o;}
function part(o,p,size,q=new THREE.Quaternion(),frame=false){const mesh=new THREE.Mesh(new THREE.BoxGeometry(...size),frame?clearMat:o.material);mesh.position.set(...p);mesh.quaternion.copy(q);mesh.castShadow=!frame;mesh.receiveShadow=true;mesh.userData.object=o.id;if(frame){const edges=new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry),frameEdgeMat);edges.raycast=()=>{};mesh.add(edges);}o.group.add(mesh);const c=world.createCollider(RAPIER.ColliderDesc.cuboid(...size.map(v=>v/2)).setTranslation(...p).setRotation(q).setFriction(o.id==='green'?.015:.07).setRestitution(.01),o.body);o.parts.push({p:new THREE.Vector3(...p),size:new THREE.Vector3(...size),q});o.colliders.push(c);}
// A triangle prism has one unambiguous planar top in both rendering and contact.
// Adjacent prisms share exactly the same endpoint vertices, without an open seam.
function floorPrism(o,bottom,top,friction){
 const pts=[...bottom,...top].flat(),indices=[0,2,1,3,4,5,0,1,4,0,4,3,1,2,5,1,5,4,2,0,3,2,3,5];
 const center=new THREE.Vector3();for(let j=0;j<6;j++)center.add(new THREE.Vector3(...pts.slice(j*3,j*3+3)));center.multiplyScalar(1/6);
 for(let j=0;j<indices.length;j+=3){const va=new THREE.Vector3(...pts.slice(indices[j]*3,indices[j]*3+3)),vb=new THREE.Vector3(...pts.slice(indices[j+1]*3,indices[j+1]*3+3)),vc=new THREE.Vector3(...pts.slice(indices[j+2]*3,indices[j+2]*3+3));const normal=vb.clone().sub(va).cross(vc.clone().sub(va)),out=va.clone().add(vb).add(vc).multiplyScalar(1/3).sub(center);if(normal.dot(out)<0)[indices[j+1],indices[j+2]]=[indices[j+2],indices[j+1]];}
 const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));geo.setIndex(indices);geo.computeVertexNormals();const mesh=new THREE.Mesh(geo,o.material);mesh.castShadow=mesh.receiveShadow=true;mesh.userData.object=o.id;o.group.add(mesh);o.colliders.push(world.createCollider(RAPIER.ColliderDesc.convexHull(new Float32Array(pts)).setFriction(friction).setRestitution(.01),o.body));
}
function frame(o){for(const x of [-.48,.48])for(const z of [-.48,.48])part(o,[x*U,0,z*U],[.0012,o.h*U,.0012],undefined,true);for(let k=0;k<=o.h;k++)for(const s of [-1,1]){part(o,[0,(k-o.h/2)*U,s*.48*U],[U,.0012,.0012],undefined,true);part(o,[s*.48*U,(k-o.h/2)*U,0],[.0012,.0012,U],undefined,true);}}
function scoop(o){const radius=.8*U,end=.35*U,count=24,samples=[];for(let i=0;i<=count;i++){const t=Math.PI*.5*i/count;samples.push([end-radius*Math.cos(t),o.h/2*U-radius*Math.sin(t)]);}for(let i=0;i<count;i++){const a=samples[i],b=samples[i+1],dx=b[0]-a[0],dy=b[1]-a[1];part(o,[(a[0]+b[0])/2,(a[1]+b[1])/2,0],[Math.hypot(dx,dy)+.0002,.0014,.8*U],new THREE.Quaternion().setFromAxisAngle(axes.z,Math.atan2(dy,dx)));}part(o,[.425*U,(o.h/2-.8)*U,0],[.15*U,.0014,.8*U]);for(const s of [-1,1])part(o,[0,(o.h/2-.4)*U,s*.415*U],[U,.8*U,.0014]);part(o,[-.47*U,(o.h/2-.4)*U,0],[.0014,.8*U,.83*U]);}
const yellow=makeObject('yellow','#edb635',3,true);frame(yellow);scoop(yellow);
// Engineering adaptation: the actual middle channel is straight on odd seeds,
// a quarter bend on even seeds. Its visible solid floor/walls alone route the ball.
// Top scoop, friction, ball, tower inventory and ordinary controls are unchanged.
const midSlope=.05;
if(seed%2!==0){
 part(yellow,[0,(-.5+midSlope/2)*U,0],[U,.0014,.80*U],new THREE.Quaternion().setFromAxisAngle(axes.z,Math.atan(midSlope)));
 for(const s of [-1,1])part(yellow,[0,-.05*U,s*.415*U],[U,.9*U,.0014]);
}else{
 const count=24,cx=.5,cz=-.5,radius=.5,width=.80,bendRise=.15;
 for(let i=0;i<count;i++){
  const a=Math.PI/2+Math.PI/2*i/count,b=Math.PI/2+Math.PI/2*(i+1)/count;
  const pts=[];
  for(const depth of [-.0007,.0007])for(const [rr,t,f] of [[radius-width/2,a,i/count],[radius+width/2,a,i/count],[radius+width/2,b,(i+1)/count],[radius-width/2,b,(i+1)/count]])
   pts.push((cx+rr*Math.cos(t))*U,(-.5+bendRise*(1-f))*U+depth,(cz+rr*Math.sin(t))*U);
  for(const triangle of [[0,1,2],[0,2,3]])floorPrism(yellow,triangle.map(k=>pts.slice(k*3,k*3+3)),triangle.map(k=>pts.slice((k+4)*3,(k+4)*3+3)),.07);
  const mid=(a+b)/2;for(const sign of [-1,1]){const rr=radius+sign*width/2;part(yellow,[(cx+rr*Math.cos(mid))*U,-.05*U,(cz+rr*Math.sin(mid))*U],[rr*(b-a)*U+.0002,.9*U,.0014],new THREE.Quaternion().setFromAxisAngle(axes.y,-mid-Math.PI/2));}
 }
}
const purple=makeObject('purple','#b84bb0',2);frame(purple);scoop(purple);
const green=makeObject('green','#7cbb3e',4);frame(green);
// Two real graded quarter bends form one rigid tower. Construct each surface
// once, then use identical vertices in rendering and physical contact.
const invHorizontal=new THREE.Quaternion().setFromAxisAngle(axes.x,-Math.PI/2);
function greenPart(p,size,q=new THREE.Quaternion(),f=false){const v=new THREE.Vector3(p[0]*U,(p[1]-.5)*U,(p[2]-1.5)*U).applyQuaternion(invHorizontal);part(green,v.toArray(),size.map(v=>v*U),invHorizontal.clone().multiply(q),f);}
function greenSlab(cx,cz,r,w,a,b,progress0,progress1){
 const corners=[[r-w/2,a,progress0],[r+w/2,a,progress0],[r+w/2,b,progress1],[r-w/2,b,progress1]];
 const points=depth=>corners.map(([radius,angle,f])=>new THREE.Vector3((cx+radius*Math.cos(angle))*U,(.30-(.30-.13)*f+depth-.5)*U,(cz+radius*Math.sin(angle)-1.5)*U).applyQuaternion(invHorizontal).toArray());
 const bottom=points(-.04),top=points(0);
 for(const triangle of [[0,1,2],[0,2,3]])floorPrism(green,triangle.map(k=>bottom[k]),triangle.map(k=>top[k]),.015);
}
function arc(cx,cz,a0,a1,progressStart){const n=24,r=.5,width=.58;for(let i=0;i<n;i++){const a=a0+(a1-a0)*i/n,b=a0+(a1-a0)*(i+1)/n,mid=(a+b)/2,tangent=mid+Math.PI/2;const q=new THREE.Quaternion().setFromAxisAngle(axes.y,-tangent);greenSlab(cx,cz,r,width,a,b,progressStart+.5*i/n,progressStart+.5*(i+1)/n);for(const sign of [-1,1]){const rw=r+sign*width/2;greenPart([cx+rw*Math.cos(mid),.56,cz+rw*Math.sin(mid)],[rw*Math.abs(b-a)+.001,.88,.04],q);}}}
arc(.5,.5,Math.PI/2,Math.PI,0);arc(-.5,.5,0,-Math.PI/2,.5);
const cup=makeObject('red','#cc4f4d',1,true);part(cup,[0,-.44*U,0],[U,.08*U,U]);for(const s of [-1,1]){if(s<0)part(cup,[s*.48*U,0,0],[.04*U,U,U]);part(cup,[0,0,s*.48*U],[U,U,.04*U]);}
// Research three-wall receiver; opening follows its actual rigid orientation.
// Arrival is measured from the freely simulated sphere, never by tower IDs.
function nominalBounds(o,q){const box=new THREE.Box3();for(const x of [-.5,.5])for(const y of [-o.h/2,o.h/2])for(const z of [-.5,.5])box.expandByPoint(new THREE.Vector3(x*U,y*U,z*U).applyQuaternion(q));return box;}
function targetPose(o,grid,q){const box=nominalBounds(o,q),p=new THREE.Vector3((grid[0]-2)*U-box.min.x,-box.min.y+.0002,(grid[1]-2)*U-box.min.z);return {p,q:q.clone()};}
function direct(o,grid,q){const t=targetPose(o,grid,q);o.body.setTranslation(t.p,true);o.body.setRotation(t.q,true);if(!o.fixed){o.body.setNextKinematicTranslation(t.p);o.body.setNextKinematicRotation(t.q);}o.grid=[...grid];o.motion=null;}
function overlaps(o,t){const oldP={...o.body.translation()},oldQ={...o.body.rotation()};o.body.setTranslation(t.p,true);o.body.setRotation(t.q,true);world.propagateModifiedBodyPositionsToColliders();let hit=false;outer:for(const other of objects.values())if(other!==o)for(const c of o.colliders)for(const d of other.colliders){const contact=c.contactCollider(d,0);if(contact&&contact.distance<-.00015){hit=true;break outer;}}o.body.setTranslation(oldP,true);o.body.setRotation(oldQ,true);world.propagateModifiedBodyPositionsToColliders();return hit;}
function message(text){lastMessage=text;}
function clearBall(){if(ball){world.removeRigidBody(ball);ball=null;}if(ballMesh){scene.remove(ballMesh);ballMesh.geometry.dispose();ballMesh=null;}outcome='ready';settled=0;stalled=0;}
function reset(){clearBall();held=null;steps=0;elapsed=0;waitRemaining=0;const bend=seed%2===0;direct(yellow,bend?[2,2]:[2,1],new THREE.Quaternion());direct(cup,bend?[3,0]:[0,0],new THREE.Quaternion().setFromAxisAngle(axes.y,bend?-Math.PI/2:0));direct(purple,bend?[3,2]:[3,1],new THREE.Quaternion().setFromAxisAngle(axes.y,-Math.PI/2));direct(green,[5,0],new THREE.Quaternion());world.propagateModifiedBodyPositionsToColliders();message('拿起塔并调整路线。操作完成后可继续；等待推进 0.25 秒。');}

function move(o,to,duration,kind){o.motion={start:new THREE.Vector3().copy(o.body.translation()),from:new THREE.Quaternion().copy(o.body.rotation()),to,duration,t:0,kind};}
function dispatch(a){
 if(a.type==='reset'){reset();return true;}
 if(a.type==='view'){Object.assign(view,a.view);message('已改变视角。');return true;}
 if(a.type==='wait'){waitRemaining=WAIT_SECONDS;return true;}
 const moving=[...objects.values()].some(o=>o.motion);
 if(moving){message('塔仍在移动；可以观察或等待。');return false;}
 const o=objects.get(a.id||selected);
 if(a.type==='pick'){if(held||!o||o.fixed){message('请先放下手中的塔。');return false;}held=o.id;const p=new THREE.Vector3().copy(o.body.translation());p.y=.145;move(o,{p,q:new THREE.Quaternion().copy(o.body.rotation())},.35,'pick');message('正在拿起。');return true;}
 if(a.type==='rotate'){if(!held){message('请先拿起塔。');return false;}const h=objects.get(held),q=new THREE.Quaternion().setFromAxisAngle(axes[a.axis],a.turns*Math.PI/2).multiply(new THREE.Quaternion().copy(h.body.rotation()));move(h,{p:new THREE.Vector3().copy(h.body.translation()),q},.25,'rotate');message('正在转动。');return true;}
 if(a.type==='place'||a.type==='rack'){if(!held){message('请先拿起塔。');return false;}const h=objects.get(held),q=new THREE.Quaternion().copy(h.body.rotation()),grid=a.type==='rack'?[5,0]:a.grid;const box=nominalBounds(h,q),sz=box.getSize(new THREE.Vector3());if(a.type==='place'&&(grid[0]<0||grid[1]<0||grid[0]+sz.x/U>4.01||grid[1]+sz.z/U>4.01)){message('所选姿态超出了棋盘。');return false;}const t=targetPose(h,grid,q);if(overlaps(h,t)){message('这个位置与其他塔重叠。');return false;}h.grid=[...grid];move(h,t,.60,'place');message('正在移到落点并放下。');return true;}
 if(a.type==='launch'){if(held){message('请先放下手中的塔。');return false;}clearBall();const p=yellow.body.translation();ball=world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(p.x,p.y+1.5*U+.012,p.z).setCcdEnabled(true).setSoftCcdPrediction(1.5*DT).setLinearDamping(.01).setAngularDamping(.01));world.createCollider(RAPIER.ColliderDesc.ball(R).setDensity(7800).setFriction(.07).setRestitution(.01),ball);ballMesh=new THREE.Mesh(new THREE.SphereGeometry(R,32,20),new THREE.MeshStandardMaterial({color:'#aab4b8',metalness:.8,roughness:.16}));ballMesh.castShadow=true;scene.add(ballMesh);outcome='moving';message('钢球已释放；可等待或换视角跟踪。');return true;}
 return false;
}
function step(){for(const o of objects.values())if(o.motion){const m=o.motion;m.t+=DT;const t=Math.min((m.t+1e-9)/m.duration,1),p=m.start.clone(),q=m.from.clone();if(m.kind==='place'){if(t<.55){p.lerpVectors(m.start,new THREE.Vector3(m.to.p.x,m.start.y,m.to.p.z),t/.55);}else{p.copy(m.to.p);p.y=THREE.MathUtils.lerp(m.start.y,m.to.p.y,(t-.55)/.45);}q.slerp(m.to.q,t);}else{p.lerp(m.to.p,t);q.slerp(m.to.q,t);}o.body.setNextKinematicTranslation(p);o.body.setNextKinematicRotation(q);if(t>=1){if(m.kind==='place')held=null;o.motion=null;message(m.kind==='place'?'已放下。':'可以继续转动或放置。');}}
 world.step();elapsed+=DT;if(ball){const p=ball.translation(),g=cup.body.translation(),v=ball.linvel(),speed=Math.hypot(v.x,v.y,v.z),inside=Math.abs(p.x-g.x)<.5*U-R&&Math.abs(p.z-g.z)<.5*U-R&&p.y>g.y-.5*U&&p.y<g.y+.5*U;
 if(inside&&speed<.001){settled+=DT;if(settled>.25){outcome='arrived';message('钢球已进入红杯并停稳。');}}else settled=0;
 // Missed/stalled describe current motion, not an absorbing scoring state.
 // The same physical ball may be recovered by ordinary manipulation or gravity.
 if(outcome!=='arrived'){
  if(!inside&&(p.y<-.025||(p.y<R*1.6&&speed<.025))){stalled=0;outcome='missed';message('钢球落到了路线外，可调整连接或重新试投。');}
  else if(!inside&&p.y>=R*1.6&&speed<.015){stalled+=DT;outcome=stalled>.7?'stalled':'moving';if(outcome==='stalled')message('钢球行进缓慢，可检查连接或重新试投。');}
  else{stalled=0;outcome='moving';}
 }
 }}

function render(){
 for(const o of objects.values()){o.group.position.copy(o.body.translation());o.group.quaternion.copy(o.body.rotation());}
 if(ballMesh){ballMesh.position.copy(ball.translation());ballMesh.quaternion.copy(ball.rotation());}
 updateCamera();renderer.render(scene,camera);
}
function advance(dt){
 // The action host polls busy operations at 0.02 s. End an ordinary wait at
 // exactly 0.25 s, including its shorter final tick; keep the physics at 480 Hz.
 const duration=waitRemaining>0?Math.min(dt,waitRemaining):dt;
 waitRemaining=Math.max(0,waitRemaining-duration);
 accumulator+=duration;while(accumulator+1e-12>=DT){step();accumulator-=DT;}
}
const phase=()=>outcome==='arrived'?'success':'active';
function snapshot(){return {seed,phase:phase(),elapsed,steps,held,outcome,lastMessage,
 ball:ball?{position:{...ball.translation()},velocity:{...ball.linvel()}}:null,
 objects:Object.fromEntries([...objects.values()].map(o=>[o.id,{grid:o.grid,position:{...o.body.translation()},rotation:{...o.body.rotation()},moving:!!o.motion}]))};}
function submit(a){
 let request;
 if(a.action==='pick')request={type:'pick',id:a.piece};
 if(a.action==='turn')request={type:'rotate',axis:a.axis,turns:a.turns};
 if(a.action==='place')request={type:'place',grid:[a.column,a.row]};
 if(a.action==='rack'||a.action==='launch'||a.action==='wait')request={type:a.action};
 if(a.action==='look')request={type:'view',view:{azimuth:a.azimuth??view.azimuth,elevation:a.elevation??view.elevation,distance:a.distance??view.distance}};
 if(!request)return {accepted:false,error:'unknown action'};
 steps++;const accepted=dispatch(request);return {accepted,error:accepted?null:lastMessage};
}
const controls={hint:'点击绿塔或紫塔拿起；转动后点击棋盘落点。也可用动作表单指定格子。右键拖动绕看，滚轮缩放；操作完成后显示结果，等待推进 0.25 秒。',buttons:[
 {label:'拿起绿塔',action:{action:'pick',piece:'green'}},
 {label:'拿起紫塔',action:{action:'pick',piece:'purple'}},
 ...['x','y','z'].flatMap(axis=>[-1,1].map(turns=>({label:axis.toUpperCase()+(turns>0?' +90°':' −90°'),action:{action:'turn',axis,turns}}))),
 {label:'放回盘外',action:{action:'rack'}},
 {label:'放球 / 重投',action:{action:'launch'}},
 {label:'等待 0.25 秒',action:{action:'wait'}},
 {label:'左侧',action:{action:'look',azimuth:-75,elevation:25}},
 {label:'右侧',action:{action:'look',azimuth:80,elevation:23}},
 {label:'正面',action:{action:'look',azimuth:0,elevation:33}},
 {label:'俯视',action:{action:'look',azimuth:0,elevation:86}}
]};
function gesture(a){
 if(a.type==='orbit')return {action:'look',azimuth:Math.max(-360,Math.min(360,view.azimuth-a.dx*180)),elevation:THREE.MathUtils.clamp(view.elevation+a.dy*100,5,88)};
 if(a.type==='zoom')return {action:'look',distance:THREE.MathUtils.clamp(view.distance*Math.exp(a.delta*.001),.25,.85)};
 if(a.type!=='pick')return null;
 updateCamera();const ray=new THREE.Raycaster();ray.setFromCamera(new THREE.Vector2(a.x*2-1,1-a.y*2),camera);
 if(held){const hit=ray.ray.intersectPlane(new THREE.Plane(axes.y,0),new THREE.Vector3());if(hit){const column=Math.floor(hit.x/U+2),row=Math.floor(hit.z/U+2);if(column>=0&&column<4&&row>=0&&row<4)return {action:'place',column,row};}return null;}
 const hit=ray.intersectObjects([...objects.values()].map(o=>o.group),true)[0];
 const id=hit?.object.userData.object;
 return id&&!objects.get(id).fixed?{action:'pick',piece:id}:null;
}
reset();renderer.setSize(canvas.width,canvas.height,false);camera.aspect=canvas.width/canvas.height;camera.updateProjectionMatrix();render();
return {submit,advance,render,snapshot,controls,gesture,
 busy(){return waitRemaining>1e-9||[...objects.values()].some(o=>!!o.motion);},
 time(){return elapsed;},observe(){return {feedback:{},text:null};},
 status(){return {phase:phase(),termination:outcome==='arrived'?'success':null};},
 destroy(){const geometries=new Set(),materials=new Set();scene.traverse(o=>{if(o.geometry)geometries.add(o.geometry);if(o.material)for(const m of Array.isArray(o.material)?o.material:[o.material])materials.add(m);});for(const g of geometries)g.dispose();for(const m of materials)m.dispose();world.free();renderer.dispose();}
};
}};
