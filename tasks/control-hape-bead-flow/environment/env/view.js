import {C,THREE} from './sim.js';
export const V=Object.freeze({width:960,height:720,offsets:{demo:-.135,player:.135},visibleSamples:19,totalSamples:37,middleEdge:.056-.0012/2});
export function createView(sources){
 const scene=new THREE.Scene();scene.background=new THREE.Color('#edf0ec');scene.add(new THREE.HemisphereLight('#ffffff','#a19887',2.1));
 const light=new THREE.DirectionalLight('#ffffff',2.6);light.position.set(.2,.5,.3);scene.add(light);
 const camera=new THREE.PerspectiveCamera(36,4/3,.001,3);camera.position.set(.02,.22,.75);camera.lookAt(0,.145,0);camera.updateMatrixWorld(true);
 const materials=[],geometries=[],textures=[],opaque=[],groups={};
 function mat(color,extra={}){const m=new THREE.MeshStandardMaterial({color,roughness:.48,...extra});materials.push(m);return m;}
 function mesh(g,m,p=new THREE.Vector3(),parent=scene){const o=new THREE.Mesh(g,m);o.position.copy(p);parent.add(o);geometries.push(g);if(!m.transparent)opaque.push(o);return o;}
 for(const name of ['demo','player']){
  const s=sources[name],offset=V.offsets[name],assembly=new THREE.Group();scene.add(assembly);
  for(const p of s.solids){if(!p.geometry||p.kind==='end-cap')continue;const o=mesh(p.geometry,mat(p.color),p.local,assembly);o.quaternion.copy(p.quat);}
  const glass=mat('#c5f2f3',{transparent:true,opacity:.12,roughness:.12,metalness:0,side:THREE.DoubleSide,depthWrite:false});
  const tube=mesh(new THREE.CylinderGeometry(C.outerRadius,C.outerRadius,C.tubeHalf*2,64,1,true),glass,new THREE.Vector3(),assembly);tube.renderOrder=3;
  for(const sign of [-1,1]){
   mesh(new THREE.CylinderGeometry(.025,.025,.009,48),mat('#149dce'),new THREE.Vector3(0,sign*.0815,0),assembly);
   mesh(new THREE.CylinderGeometry(.025,.025,.014,48),mat('#d3af79'),new THREE.Vector3(0,sign*.093,0),assembly);
  }
  for(const y of [-.036,.036]){const seam=mesh(new THREE.TorusGeometry(C.outerRadius,.00022,5,64),mat('#a5c8ca',{transparent:true,opacity:.3,depthWrite:false}),new THREE.Vector3(0,y,0),assembly);seam.rotation.x=Math.PI/2;}
  const balls=s.beads.map(b=>mesh(new THREE.SphereGeometry(C.beadRadius,12,8),mat(b.color)));
  const skin=mat('#deb898');
  for(const sign of [-1,1]){
   const palm=mesh(new THREE.SphereGeometry(.013,20,14),skin,new THREE.Vector3(.031,sign*.0885,-.012),assembly);palm.scale.set(.65,1,1.3);
   for(const y of [-.007,0,.007]){const finger=mesh(new THREE.CapsuleGeometry(.003,.017,5,12),skin,new THREE.Vector3(.022,sign*.0885+y,.008),assembly);finger.rotation.z=Math.PI/2;}
  }
  groups[name]={source:s,offset,assembly,balls};
 }
 mesh(new THREE.BoxGeometry(.8,.012,.5),mat('#ddd3bf',{roughness:.6}),new THREE.Vector3(0,-.006,0));
 function sync(states=null){
  for(const name of ['demo','player']){
   const g=groups[name],s=states?.[name];
   if(s){g.assembly.position.copy(s.root.translation);g.assembly.quaternion.copy(s.root.rotation);s.beads.forEach((b,i)=>{g.balls[i].position.copy(b.position);g.balls[i].quaternion.copy(b.rotation);});}
   else{g.assembly.position.copy(g.source.body.translation()).divideScalar(g.source.physicsScale);g.assembly.quaternion.copy(g.source.body.rotation());g.source.beads.forEach((b,i)=>{g.balls[i].position.copy(b.body.translation()).divideScalar(g.source.physicsScale);g.balls[i].quaternion.copy(b.body.rotation());});}
   g.assembly.position.x+=g.offset;for(const b of g.balls)b.position.x+=g.offset;
  }
  scene.updateMatrixWorld(true);
 }
 const ray=new THREE.Raycaster(),up=new THREE.Vector3(0,1,0);
 const project=p=>{const v=p.clone().project(camera);return{x:(v.x+1)*V.width/2,y:(1-v.y)*V.height/2};};
 function visibility(name,id){
  const bead=groups[name].balls[id],center=bead.position,view=camera.position.clone().sub(center).normalize(),u=up.clone().cross(view).normalize(),v=view.clone().cross(u).normalize();let seen=0;
  const rings=[0,Math.sqrt(1/6),Math.sqrt(3/6),Math.sqrt(5/6)];
  for(const r of rings)for(let j=0;j<(r===0?1:12);j++){
   const theta=j*Math.PI/6,target=center.clone().addScaledVector(u,C.beadRadius*r*Math.cos(theta)).addScaledVector(v,C.beadRadius*r*Math.sin(theta)).addScaledVector(view,C.beadRadius*Math.sqrt(1-r*r));
   ray.set(camera.position,target.sub(camera.position).normalize());if(ray.intersectObjects(opaque,false)[0]?.object===bead)seen++;
  }
  return seen;
 }
 function witness(name,previousWorld,currentWorld,candidates){
  const after=currentWorld[name],offset=V.offsets[name],rotation=new THREE.Quaternion().copy(after.root.rotation),center=new THREE.Vector3().copy(after.root.translation);let result=null;
  for(const w of candidates){
   const a=new THREE.Vector3(...w.from).applyQuaternion(rotation).add(center),b=new THREE.Vector3(...w.to).applyQuaternion(rotation).add(center);a.x+=offset;b.x+=offset;
   const pa=project(a),pb=project(b),pixels=Math.hypot(pa.x-pb.x,pa.y-pb.y);
   const depth=-b.clone().applyMatrix4(camera.matrixWorldInverse).z,diameterPixels=C.beadRadius*camera.projectionMatrix.elements[5]*V.height/depth;
   if(pixels<diameterPixels)continue;
   let beforeVisible=0,afterVisible=0;
   if(Math.abs(w.to[1])<V.middleEdge){sync(currentWorld);afterVisible=visibility(name,w.id);}
   if(Math.abs(w.from[1])<V.middleEdge){sync(previousWorld);beforeVisible=visibility(name,w.id);}
   if(Math.max(beforeVisible,afterVisible)>=V.visibleSamples){result={...w,projectedDisplacementPixels:pixels,projectedDiameterPixels:diameterPixels,beforeVisibleSamples:beforeVisible,afterVisibleSamples:afterVisible,totalVisibilitySamples:V.totalSamples};break;}
  }
  sync(currentWorld);return result;
 }
 sync();return{scene,camera,groups,sync,witness,project,visibility,destroy(){for(const g of geometries)g.dispose();for(const m of materials)m.dispose();for(const t of textures)t.dispose();}};
}
