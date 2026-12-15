import {CAR_TYPES,DEFAULT_TYPES,spec} from './cars.mjs';
import * as THREE from 'three';
import {Sim,CFG,path,LENGTH,at,body,V,carPose,vehiclePose,roadPoint,JUNCTIONS,BASE_SOLIDS,feedAt,pusherPose} from './physics.mjs';
import {gripPose} from './loading.mjs';
import {ROAD_SPHERE,SUPPORTS,BOOSTERS,MERGES,feedPoint} from './track.mjs';
const ID='temporal-timing-hotwheels-hypersphere-crash';
export default {id:ID,canvas:[960,720],create({canvas,seed=1}){
 const sim=new Sim({seed});
 const renderer=new THREE.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});renderer.setSize(960,720,false);renderer.setPixelRatio(1);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
 renderer.setClearColor('#f2eee6');renderer.outputColorSpace=THREE.SRGBColorSpace;
 const scene=new THREE.Scene(), camera=new THREE.PerspectiveCamera(38,960/720,1,5000);let azimuth=0,elevation=10*Math.PI/180,distance=1100;
 const target=new THREE.Vector3(100,218,0);function updateCamera(){camera.position.set(target.x+distance*Math.cos(elevation)*Math.cos(azimuth),target.y+distance*Math.sin(elevation),target.z+distance*Math.cos(elevation)*Math.sin(azimuth));camera.lookAt(target);}updateCamera();
 scene.add(new THREE.HemisphereLight(0xffffff,0x8c7863,1.7));let light=new THREE.DirectionalLight(0xffffff,2.0);light.position.set(100,900,500);light.castShadow=true;light.shadow.mapSize.set(2048,2048);light.shadow.camera.left=-600;light.shadow.camera.right=600;light.shadow.camera.top=650;light.shadow.camera.bottom=-650;light.shadow.camera.far=2200;light.shadow.normalBias=.6;scene.add(light);
 const materials=new Map();function mat(c){if(!materials.has(c))materials.set(c,new THREE.MeshStandardMaterial({color:c,roughness:.4,metalness:.05}));return materials.get(c);}
 function box(size,pos,color,parent=scene){const m=new THREE.Mesh(new THREE.BoxGeometry(...size),mat(color));m.position.set(...pos);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;}
 const floor=box([1100,16,900],[80,-15,0],'#d0b698');
 for(const solid of BASE_SOLIDS)box(solid.size,solid.pos,solid.color);
 const switchHousing=box([46,8,32],[325,40,210],'#e6d61a');const switchHandle=box([21,13,27],[337,48,210],'#273e49');
 // The motor housings are below the open road plane. Powered rubber rollers
 // meet the wheel sides; no solid housing is drawn through the driving lane.
 for(const booster of BOOSTERS)for(const {pose,radius,height}of booster.rollers){const roller=new THREE.Mesh(new THREE.CylinderGeometry(radius,radius,height,24),mat('#1e2e36'));roller.position.set(...pose.p);roller.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),new THREE.Vector3(...pose.u));scene.add(roller);}

 // A shared sphere supplies BOTH physical road normals and all junction
 // vertices. Each crossing is one solid road patch, never intersecting decks.
 const junctions=[],omitted=new Set(),feedCenters=Array.from({length:156},(_,i)=>feedAt(i*2).p);const feedClear=p=>feedCenters.every(q=>V.norm(V.sub(p,q))>43);
 for(const j of [...JUNCTIONS,...MERGES]){const ports=[],cut=j.cutArc??42;for(const branch of j.branches){let nearest=0,best=Infinity;for(let i=0;i<path.length;i++){const d=Math.abs(path[i].s-branch.s);if(d<best){best=d;nearest=i;}}let first=nearest,last=nearest,walk=0;while(walk<cut){const prev=(first-1+path.length)%path.length;walk+=V.norm(V.sub(path[first].p,path[prev].p));first=prev;}walk=0;while(walk<cut){const next=(last+1)%path.length;walk+=V.norm(V.sub(path[last].p,path[next].p));last=next;}for(let i=first;i!==last;i=(i+1)%path.length)omitted.add(i);ports.push(at(path[first].s),at(path[last].s));}junctions.push({...j,ports,color:j.color??(j.kind==='inverted'?'#b7e533':'#f48929')});}

 function mesh(pos,color){const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.computeVertexNormals();const m=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color,roughness:.45}));m.castShadow=true;m.receiveShadow=true;scene.add(m);}
 function quad(pos,a,b,c,d){pos.push(...a,...b,...c,...a,...c,...d);}
 function strip(indices,width,offset,lower,upper,color,ribs=false){
  const pos=[];
  function section(i){return[-1,1].flatMap(side=>[lower,upper].map(h=>roadPoint(path[i].s,offset+side*width/2,h).p));}
  for(let k=0;k<indices.length-1;k++){
   const i=indices[k];if(omitted.has(i))continue;if(upper>0&&Math.abs(offset)>CFG.roadHalf&&!feedClear(roadPoint(path[i].s,offset,upper/2).p))continue;
   if(ribs&&Math.floor(path[i].s/36)===Math.floor(path[indices[k+1]].s/36))continue;
   const a=section(i),b=section(indices[k+1]);
   quad(pos,a[1],a[3],b[3],b[1]);quad(pos,a[0],b[0],b[2],a[2]);
   quad(pos,a[0],a[1],b[1],b[0]);quad(pos,a[2],b[2],b[3],a[3]);
   if(ribs||k===0||omitted.has(indices[k-1]))quad(pos,a[0],a[2],a[3],a[1]);
   if(ribs||k===indices.length-2||omitted.has(indices[k+1]))quad(pos,b[0],b[1],b[3],b[2]);
  }
  mesh(pos,color);
 }
 let groups=[];let current=[];let lastKey='';for(let i=0;i<path.length;i++){let p=path[i],key=p.loop<0?'blue':p.p[1]>165?'lime':'orange';if(key!==lastKey&&current.length){current.push(i);groups.push([current,lastKey]);current=[i];}else current.push(i);lastKey=key;}current.push(0);groups.push([current,lastKey]);
 // The deck is split laterally so its mesh follows the actual curved
 // surface, including beneath all four tyres, without a wide planar chord.
 for(const [indices,key]of groups){const color={blue:'#177dd1',lime:'#b7e533',orange:'#f48929'}[key];for(let i=0;i<4;i++)strip(indices,CFG.roadHalf/2,-CFG.roadHalf+(i+.5)*CFG.roadHalf/2,-2,0,color);for(const side of[-1,1]){strip(indices,1,side*(CFG.roadHalf+1),3.8,4,color);strip(indices,3,side*(CFG.roadHalf+1),10.8,11,color);strip(indices,1,side*(CFG.roadHalf+1),0,10.8,color,true);}}
 function onSphere(q,height=0){const n=V.unit(V.sub(q,ROAD_SPHERE.center));return V.add(ROAD_SPHERE.center,V.mul(n,ROAD_SPHERE.radius-height));}
 function curvedTriangle(pos,a,b,c,height,depth=3,mask=null){if(depth){const ab=onSphere(V.mul(V.add(a,b),.5),height),bc=onSphere(V.mul(V.add(b,c),.5),height),ca=onSphere(V.mul(V.add(c,a),.5),height);curvedTriangle(pos,a,ab,ca,height,depth-1,mask);curvedTriangle(pos,ab,b,bc,height,depth-1,mask);curvedTriangle(pos,ca,bc,c,height,depth-1,mask);curvedTriangle(pos,ab,bc,ca,height,depth-1,mask);}else if(!mask||mask(V.mul(V.add(a,V.add(b,c)),1/3)))pos.push(...a,...b,...c);}
 for(const {center,normal,ports,color,id}of junctions){const merge=String(id).startsWith('merge-'),nearby=merge?path.filter(q=>V.norm(V.sub(q.p,center))<160):[],mask=merge?p=>nearby.some(q=>V.norm(V.sub(q.p,p))<CFG.roadHalf+.5):null;const across=ports[0].f,along=V.cross(normal,across),rim=ports.flatMap(p=>[-1,1].map(side=>{const top=roadPoint(p.s,side*CFG.roadHalf).p;return{top,bottom:onSphere(top,-2),angle:Math.atan2(V.dot(V.sub(top,center),along),V.dot(V.sub(top,center),across))};})).sort((a,b)=>a.angle-b.angle),pos=[],bottom=onSphere(center,-2);for(let i=0;i<rim.length;i++){const a=rim[i],b=rim[(i+1)%rim.length];curvedTriangle(pos,center,a.top,b.top,0,merge?5:3,mask);curvedTriangle(pos,bottom,b.bottom,a.bottom,-2,merge?5:3,mask);if(!merge)quad(pos,a.top,a.bottom,b.bottom,b.top);else for(let k=0;k<32;k++){const pa=onSphere(V.lerp(a.top,b.top,k/32)),pb=onSphere(V.lerp(a.top,b.top,(k+1)/32));if(mask(V.mul(V.add(pa,pb),.5)))quad(pos,pa,onSphere(pa,-2),onSphere(pb,-2),pb);}}mesh(pos,color);}
 // Keep the original blue supports outside the lower traffic lane, with short
 // brackets to the outside of the upper deck rather than posts through it.
 function beam(a,b,width,color){const d=new THREE.Vector3(...V.sub(b,a)),m=box([width,d.length(),width],V.mul(V.add(a,b),.5),color);m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());}
 for(const support of SUPPORTS){box(support.post.size,support.post.pos,'#1c91cb');box(support.foot.size,support.foot.pos,'#0677ba');beam(support.top,support.end,9,'#1c91cb');}
 const start=at(0),feedLength=310;let matrix=new THREE.Matrix4();
 const feedPos=[],feedRails=[];for(let d=0;d<feedLength;d+=2){const end=Math.min(feedLength,d+2),p=(distance,side,h)=>feedPoint(distance,side,h).p;for(let i=0;i<4;i++){const l=-31+i*15.5,r=l+15.5;quad(feedPos,p(d,l,0),p(d,r,0),p(end,r,0),p(end,l,0));quad(feedPos,p(d,l,-2),p(end,l,-2),p(end,r,-2),p(d,r,-2));}for(const side of[-1,1]){const edge=p((d+end)/2,side*31,5);if(!path.some(q=>V.norm(V.sub(q.p,edge))<43))quad(feedRails,p(d,side*31,0),p(end,side*31,0),p(end,side*31,11),p(d,side*31,11));}}mesh(feedPos,'#fa8b27');mesh(feedRails,'#f38825');
 const colors=['#ed3d30','#7949b9','#f5d53d','#f4f4e8','#28b65e','#2f9ed5'];
 function car(color,type){const c=spec(type),g=new THREE.Group();for(const b of c.boxes)box(b.size,b.pos,b.color==='body'?color:b.color,g);for(let x of[-19,19])for(let z of[-15,15]){let w=new THREE.Mesh(new THREE.CylinderGeometry(7,7,c.wheelWidth,20),mat('#17202a'));w.rotation.x=Math.PI/2;w.position.set(x,7,z);g.add(w);let hub=new THREE.Mesh(new THREE.CylinderGeometry(3,3,c.wheelWidth+.3,12),mat('#cad2d3'));hub.rotation.x=Math.PI/2;hub.position.copy(w.position);g.add(hub);}scene.add(g);return g;}
 const cars=colors.slice(0,sim.types.length).map((color,id)=>car(color,sim.types[id]));const handPushers=[0,1,2,3,4,5].map(()=>{const hand=new THREE.Group();box([24,6,31],[0,0,0],'#d6a685',hand);for(const side of[-1,1])box([14,14,4],[0,-7,side*13.5],'#d6a685',hand);scene.add(hand);return hand;});
 function transform(g,p){g.position.set(...p.p);matrix.makeBasis(new THREE.Vector3(...p.f),new THREE.Vector3(...p.u),new THREE.Vector3(...p.r));g.quaternion.setFromRotationMatrix(matrix);}
 function render(){
  for(const mesh of cars)mesh.visible=false;for(const hand of handPushers)hand.visible=false;
  for(const c of sim.cars){cars[c.id].visible=true;transform(cars[c.id],carPose(c));}
  for(const q of sim.waiting())if(q.ready){const pose=vehiclePose(-q.distance,-q.distance,q.type);cars[q.id].visible=true;transform(cars[q.id],pose);handPushers[q.id].visible=true;transform(handPushers[q.id],gripPose(pose,q.type));}
  for(const q of sim.reserves()){cars[q.id].visible=true;transform(cars[q.id],q.pose);handPushers[q.id].visible=true;transform(handPushers[q.id],gripPose(q.pose,q.type));}
  switchHandle.position.x=sim.power?337:319;renderer.render(scene,camera);
 }
 function submit(a){if(a.action==='view'){azimuth=(a.azimuth??azimuth*180/Math.PI)*Math.PI/180;elevation=(a.elevation??elevation*180/Math.PI)*Math.PI/180;distance=a.distance??distance;updateCamera();return{accepted:true,error:null};}return sim.submit(a);}
 const api={submit,advance:dt=>sim.advance(dt),busy:()=>!!sim.push||sim.loading,time:()=>sim.elapsed,status:()=>({phase:sim.phase,termination:sim.phase==='active'?null:sim.phase==='success'?'success':'collision_or_derailment'}),snapshot:()=>sim.snapshot(),observe:()=>({feedback:{power:sim.power?'on':'off',added:sim.added,waiting:sim.waiting().filter(q=>q.ready).length,table:sim.reserves().filter(q=>q.stage==='source').length,hand:sim.push?'pushing':sim.loading?'loading':sim.holding?'holding':'idle'},text:sim.last}),render,destroy:()=>{renderer.dispose();scene.traverse(o=>{o.geometry?.dispose();});},gesture(a){if(a.type==='orbit'){azimuth-=a.dx*4;elevation=Math.max(.05,Math.min(1.2,elevation+a.dy*2));updateCamera();return{action:'view',azimuth:azimuth*180/Math.PI,elevation:elevation*180/Math.PI};}return null;},controls:{hint:'Push introduces the nearest waiting car along the entry. A partial push can prepare it closer. Wait lets the live cars continue. Power only controls the booster; cars keep momentum.',buttons:[{label:'Push next car',action:{action:'push'}},{label:'Advance car 40 mm',action:{action:'push',distance:40}},{label:'Power on',action:{action:'power',on:true}},{label:'Power off',action:{action:'power',on:false}},{label:'Wait 0.25 s',action:{noop:true}}]}};
 render();return api;
}};
