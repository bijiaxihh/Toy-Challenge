import {engine,vec,q,position,rotation,axis,localOf,localPoint,THREE} from './engine.js';
import {rabbitBodyPrisms,boreContainment} from './bore-containment.js';
const BODY=rabbitBodyPrisms();
const COLORS={red:'#db4034',yellow:'#f8d040',blue:'#3688c8',rabbit:'#e7c28b'};
function shape(e,o,id){
 if(id==='red'){
  const p=[[-50,-36],[-50,36],[50,36],[50,-36],[27,-36],[27,-10]];
  for(let i=1;i<=24;i++){const a=Math.PI*i/24;p.push([27*Math.cos(a),-10+27*Math.sin(a)]);}
  p.push([-27,-36]);e.perforated(o,p,[],60);
 }else if(id==='yellow') e.perforated(o,[[-34,-34],[34,-34],[34,34],[-34,34]],[{x:0,y:0,r:23}],28,[0,0,0],q(90));
 else if(id==='blue'){
  e.box(o,[70,10,70],[0,-30,0]);e.box(o,[10,60,70],[-30,5,0]);e.box(o,[10,60,70],[30,5,0]);
  e.perforated(o,[[-25,-30],[25,-30],[25,30],[-25,30]],[{x:0,y:0,r:16}],10,[0,5,-30]);
 }else{
  e.cylinder(o,16,38);e.capsule(o,17,0,[0,25,0]);
  e.capsule(o,5,22,[-8,49,0],q(0,0,8));e.capsule(o,5,22,[8,49,0],q(0,0,-8));
  for(const x of [-6,6]){const m=new THREE.Mesh(new THREE.SphereGeometry(.0018,12,8),new THREE.MeshStandardMaterial({color:'#282624'}));m.position.set(x/1000,.028,.0158);m.userData.piece=o.id;o.group.add(m);}
  const m=new THREE.Mesh(new THREE.SphereGeometry(.0018,12,8),new THREE.MeshStandardMaterial({color:'#db6865'}));m.position.set(0,.022,.017);m.userData.piece=o.id;o.group.add(m);
 }
}
function reference(e,objects,poses){
 const s=new THREE.Scene();s.background=new THREE.Color('#faf7ec');
 s.add(new THREE.HemisphereLight('#ffffff','#a39076',2));const light=new THREE.DirectionalLight('#ffffff',3);light.position.set(-.3,.8,.4);s.add(light);
 for(const [id,p]of Object.entries(poses)){const c=objects[id].group.clone(true);c.position.set(...p.map(x=>x/1000));c.quaternion.copy(q());s.add(c);}
 const camera=new THREE.OrthographicCamera(-.09,.09,.105,-.105,.01,2);camera.position.set(.18,.15,.8);camera.lookAt(0,.077,0);
 const rt=new THREE.WebGLRenderTarget(360,420);e.renderer.setRenderTarget(rt);e.renderer.render(s,camera);e.renderer.setRenderTarget(null);
 const card=new THREE.Sprite(new THREE.SpriteMaterial({map:rt.texture,depthTest:true}));card.position.set(.19,.17,-.10);card.scale.set(.154,.18,1);e.scene.add(card);
 return()=>{rt.dispose();card.material.dispose();};
}
export default{id:'perception-smartgames-bunny-boo',canvas:[960,720],async create({canvas,seed}){
 const e=await engine(canvas,{physicsScale:1000,physicsStep:1/960,solverIterations:32,contactFrequency:100,softCcdPrediction:2,maxPenetrationMm:1,auditInterval:1/30,translation:180,rotation:90,moveTime:1,catchup:.3,releaseTime:.8,stableTime:.7,normalizedPick:true,handForce:5,handTorque:.06,handFrequency:40,density:600,friction:.6,tableX:650,tableZ:450,cameraTarget:[25,85,0],distance:670,elevation:29,azimuth:12});
 const poses={red:[0,36,0],yellow:[135,14,65],rabbit:[-125,19,80],blue:[-140,35,-60]},objects={};
 for(const[id,p]of Object.entries(poses)){const o=e.object(id,COLORS[id],p);shape(e,o,id);objects[id]=o;}
 const alternate=seed%2===0;
 // Paired target changes the visible relationship: the rabbit is on the red
 // bridge either inside the yellow bore or beside it. Both targets are feasible.
 const target=alternate?{red:[0,36,0],yellow:[-27,86,0],rabbit:[27,91,0]}:{red:[0,36,0],yellow:[0,86,0],rabbit:[0,91,0]};
 const disposeCard=reference(e,objects,target);
 function relations(){
  const r=position(objects.red),out={};
  for(const id of ['yellow','rabbit']){
   const p=position(objects[id]).sub(r).applyQuaternion(rotation(objects.red).invert()),t=vec(...target[id]).sub(vec(...target.red));
   // Legacy ideal-pose distances remain diagnostics, never acceptance criteria.
   out[id]={distance:p.distanceTo(t),up:axis(objects[id],vec(0,1,0)).y,front:axis(objects[id],vec(0,0,1)).dot(axis(objects.red,vec(0,0,1))),position:p.toArray()};
  }
  function supported(a,b){return e.supports(a,b,.3)||a.colliders.some(c=>b.colliders.some(d=>{const h=c.contactCollider(d,.3);return h&&h.distance<=.3&&h.normal1.y>.8;}));}
  const yellow=objects.yellow,rabbit=objects.rabbit,center=localOf(yellow,position(rabbit)),u=axis(rabbit,vec(0,1,0)).applyQuaternion(rotation(yellow).invert());
  // Clip the actual finite body prisms to the entire real bore depth. This
  // includes tilted end caps and never substitutes an infinite cylinder or
  // assumes its central axis crosses the lower opening.
  const radius=16,halfBody=19,halfSlab=14;
  const body=BODY.map(part=>({...part,vertices:part.vertices.map(p=>localOf(yellow,localPoint(rabbit,vec(...p))).toArray())}));
  const bore=boreContainment(body);
  const inside=bore.contained&&localOf(yellow,localPoint(rabbit,vec(0,25,0))).y*Math.sign(axis(yellow,vec(0,1,0)).y)>halfSlab;
  const corners=[-34,34].flatMap(x=>[-34,34].flatMap(z=>[-14,14].map(y=>localOf(objects.red,localPoint(yellow,vec(x,y,z))))));
  const bunnyCenter=vec(...out.rabbit.position),bunnyAxis=axis(rabbit,vec(0,1,0)).applyQuaternion(rotation(objects.red).invert());
  const extentX=radius*Math.sqrt(Math.max(0,1-bunnyAxis.x*bunnyAxis.x))+halfBody*Math.abs(bunnyAxis.x),extentZ=radius*Math.sqrt(Math.max(0,1-bunnyAxis.z*bunnyAxis.z))+halfBody*Math.abs(bunnyAxis.z);
  const rightGap=bunnyCenter.x-extentX-Math.max(...corners.map(p=>p.x)),zMin=Math.min(...corners.map(p=>p.z)),zMax=Math.max(...corners.map(p=>p.z));
  const beside=!inside&&rightGap>=-.3&&bunnyCenter.z-extentZ>=zMin-.3&&bunnyCenter.z+extentZ<=zMax+.3&&out.yellow.position[0]<0&&bunnyCenter.x>0;
  return{targetVariant:alternate?'beside':'inside',...out,inside,beside,bore:{center:center.toArray(),axis:u.toArray(),...bore},besideGeometry:{rightGap,zMin,zMax},redUp:axis(objects.red,vec(0,1,0)).y,redOnTable:supported(e.table,objects.red),yellowOnRed:supported(objects.red,yellow),rabbitOnRed:supported(objects.red,rabbit),rabbitOnYellow:supported(yellow,rabbit)};
 }
 e.goal=()=>{if(!e.empty()||!e.quiet([objects.red,objects.yellow,objects.rabbit],3,.08))return false;const r=relations();return r.redOnTable&&r.yellowOnRed&&r.rabbitOnRed&&r.redUp>.97&&Math.abs(r.yellow.up)>.97&&r.rabbit.up>.96&&r.rabbit.front>.8&&(alternate?r.beside:r.inside);};
 e.diagnostics=()=>({...relations()});e.publicText=()=>null;e.simulate(1.5);
 const destroy=e.interface.destroy;e.interface.destroy=()=>{disposeCard();destroy();};return e.interface;
}};
