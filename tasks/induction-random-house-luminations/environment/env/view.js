import * as THREE from '/shell/vendor/three.module.js';
import {V,RADIUS,CUT} from './mechanics.js';
export const W=1280,H=900;
export function createView(canvas,sim){
 const renderer=new THREE.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});renderer.setSize(W,H,false);renderer.setPixelRatio(1);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.toneMapping=THREE.ACESFilmicToneMapping;
 const scene=new THREE.Scene();scene.background=new THREE.Color('#ddd4c3');scene.add(new THREE.HemisphereLight('#f9f7ec','#6b6257',1.8));const light=new THREE.DirectionalLight('#fff4df',2.3);light.position.set(-70,-100,170);light.castShadow=true;light.shadow.mapSize.set(2048,2048);Object.assign(light.shadow.camera,{left:-80,right:80,top:100,bottom:-80,near:1,far:300});scene.add(light);
 const fill=new THREE.DirectionalLight('#e0e8ff',.8);fill.position.set(100,60,120);scene.add(fill);
 const camera=new THREE.PerspectiveCamera(35,W/H,1,600);let yaw=0,pitch=.72,camMotion=null;
 const target=new THREE.Vector3(0,0,29);
 function cameraUpdate(){target.z=sim.s.height;camera.position.set(118*Math.sin(yaw)*Math.sin(pitch),-118*Math.cos(yaw)*Math.sin(pitch),sim.s.height+118*Math.cos(pitch));camera.up.set(0,0,1);camera.lookAt(target);camera.updateMatrixWorld(true);}
 const mat=(color,options={})=>new THREE.MeshStandardMaterial({color,roughness:.43,...options}),bodymat=mat('#19221f'),panelmat=mat('#101815'),ribmat=mat('#2c3933'),skin=mat('#cea482',{roughness:.9});
 const body=new THREE.Group();scene.add(body);const textures=[],bulbs=[],pickable=[];
 function mesh(geometry,material,parent=body){const m=new THREE.Mesh(geometry,material);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;}
 function polygon(points,normal,material,parent=body){const center=points.reduce((s,p)=>s.add(p),new THREE.Vector3()).multiplyScalar(1/points.length),pos=[];for(let i=0;i<points.length;i++){const a=points[i],b=points[(i+1)%points.length],cross=a.clone().sub(center).cross(b.clone().sub(center));const pair=cross.dot(normal)>0?[a,b]:[b,a];pos.push(...center.toArray(),...pair[0].toArray(),...pair[1].toArray());}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.computeVertexNormals();return mesh(g,material,parent);}
 function sortFace(points,normal){const c=points.reduce((s,p)=>s.add(p),new THREE.Vector3()).multiplyScalar(1/points.length),e=points[0].clone().sub(c).normalize(),f=normal.clone().cross(e);return points.slice().sort((a,b)=>Math.atan2(a.clone().sub(c).dot(f),a.clone().sub(c).dot(e))-Math.atan2(b.clone().sub(c).dot(f),b.clone().sub(c).dot(e)));}
 const P=V.map((v,i)=>V.map((w,j)=>i===j?null:v.clone().multiplyScalar((1-CUT)*RADIUS).addScaledVector(w,CUT*RADIUS)));
 for(let f=0;f<4;f++){const n=V[f].clone().negate(),ids=[0,1,2,3].filter(i=>i!==f),pts=[];for(const i of ids)for(const j of ids)if(i!==j)pts.push(P[i][j]);const ordered=sortFace(pts,n);const wall=polygon(ordered,n,bodymat);pickable.push(wall);const c=n.clone().multiplyScalar(RADIUS/3+.08);polygon(ordered.map(p=>p.clone().sub(c).multiplyScalar(.84).add(c)),n,panelmat);
 }
 // Six ribbed edges and opaque inset faces follow the actual moulded housing.
 for(let i=0;i<4;i++)for(let j=i+1;j<4;j++){
  const a=P[i][j],b=P[j][i],direction=b.clone().sub(a),out=V[i].clone().add(V[j]).normalize();const curve=new THREE.LineCurve3(a.clone().addScaledVector(out,.25),b.clone().addScaledVector(out,.25));mesh(new THREE.TubeGeometry(curve,1,.9,8,false),ribmat);
  for(let k=1;k<16;k++){const p=a.clone().lerp(b,k/16).addScaledVector(out,.7),t=new THREE.Mesh(new THREE.BoxGeometry(2.8,.4,.38),mat('#516057'));t.position.copy(p);const across=new THREE.Vector3().crossVectors(direction,out).normalize(),basis=new THREE.Matrix4().makeBasis(across,direction.clone().normalize(),out);t.quaternion.setFromRotationMatrix(basis);body.add(t);}
 }
 function textTexture(text){const c=document.createElement('canvas');c.width=128;c.height=128;const k=c.getContext('2d');k.fillStyle='#dddcc1';k.font='bold 105px Arial';k.textAlign='center';k.textBaseline='middle';k.fillText(text,64,68);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;textures.push(t);return t;}
 const ledPositions=[];
 for(let i=0;i<4;i++){
  const n=V[i],tri=sortFace(P[i].filter(Boolean),n),c=n.clone().multiplyScalar(RADIUS*(1-4*CUT/3));polygon(tri,n,mat('#36403a'));
  const e=tri[0].clone().sub(c).normalize(),f=n.clone().cross(e).normalize();const colors=['r','y','g'],corner=[];
  for(let j=0;j<3;j++){
   const theta=j*Math.PI*2/3,p=c.clone().addScaledVector(n,3.0).addScaledVector(e,2.35*Math.cos(theta)).addScaledVector(f,2.35*Math.sin(theta));const material=mat({r:'#491d1c',y:'#575027',g:'#20472b'}[colors[j]],{roughness:.4,emissive:'#000000',toneMapped:false});const bulb=mesh(new THREE.SphereGeometry(1.25,28,18),material);bulb.position.copy(p);corner.push({bulb,material,color:colors[j],off:material.color.clone()});ledPositions.push(p.clone());
  }
  bulbs.push(corner);
  // The clear corner lens is native; the main housing stays opaque.
  const clear=mat('#d4e5d9',{transparent:true,opacity:.09,roughness:.1,depthWrite:false,side:THREE.DoubleSide});const tip=n.clone().multiplyScalar(RADIUS-.3);for(let j=0;j<3;j++)polygon([tri[j],tri[(j+1)%3],tip],n,clear);
  // A native corner number, printed on a small neighboring face beside its lamps.
  const face=V[[1,3,3,1][i]].clone().negate(),labelPos=c.clone().multiplyScalar(.77);labelPos.addScaledVector(face,RADIUS/3+.4-labelPos.dot(face));const label=mesh(new THREE.PlaneGeometry(3.6,3.6),new THREE.MeshBasicMaterial({map:textTexture(String(i+1)),transparent:true,depthWrite:false,side:THREE.DoubleSide}));label.position.copy(labelPos);label.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),face);
 }
 // Native recessed on/off slider on one edge-side panel.
 const switchGroup=new THREE.Group();body.add(switchGroup);const sn=V[3].clone().negate();switchGroup.position.copy(sn.clone().multiplyScalar(RADIUS/3+.4));switchGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),sn);
 const recess=mesh(new THREE.BoxGeometry(7,2.6,.6),mat('#070c0a'),switchGroup),slider=mesh(new THREE.BoxGeometry(2.1,2.3,.9),mat('#626e65'),switchGroup);slider.position.z=.35;
 const hand=new THREE.Group();body.add(hand);for(const v of [V[0],V[1]]){const finger=mesh(new THREE.SphereGeometry(2.4,24,16),skin,hand);finger.position.copy(v.clone().multiplyScalar(-RADIUS/3-1.8));finger.scale.set(1,1.7,1);}
 body.updateMatrixWorld(true);const support=[];body.traverse(o=>{if(!o.isMesh||o.parent===hand)return;const a=o.geometry.attributes.position;for(let i=0;i<a.count;i++)support.push(o.localToWorld(new THREE.Vector3().fromBufferAttribute(a,i)));});function restHeight(q){return .02-Math.min(...support.map(p=>p.clone().applyQuaternion(q).z));}sim.s.height=restHeight(sim.s.q);
 const floor=mesh(new THREE.PlaneGeometry(400,400),mat('#bdb19b',{roughness:.96}),scene);floor.position.z=-.15;floor.castShadow=false;
 function render(){cameraUpdate();body.quaternion.copy(sim.s.q);body.position.z=sim.s.height;hand.visible=sim.s.held;slider.position.x=sim.s.on?1.5:-1.5;const lamps=sim.lamps();bulbs.forEach((corner,i)=>corner.forEach(l=>{const on=lamps[i].lit===l.color;l.material.color.copy(on?new THREE.Color('#080808'):l.off);l.material.emissive.set(on?{r:'#ff0c04',y:'#ffd200',g:'#05ef23'}[l.color]:'#000000');l.material.emissiveIntensity=on?1.15:0;}));renderer.render(scene,camera);}
 const ray=new THREE.Raycaster();function hit(x,y){render();ray.setFromCamera(new THREE.Vector2(2*x-1,1-2*y),camera);return ray.intersectObjects(pickable,false).length>0;}
 function project(v){cameraUpdate();const p=v.clone().project(camera);return{x:(p.x+1)/2,y:(1-p.y)/2};}
 function visibility(){render();const opaque=[];scene.traverse(o=>{if(o.isMesh&&!o.material.transparent&&o!==floor)opaque.push(o);});return bulbs.map(corner=>corner.map(l=>{const center=l.bulb.getWorldPosition(new THREE.Vector3()),toCamera=camera.position.clone().sub(center).normalize(),e=new THREE.Vector3(0,0,1).cross(toCamera).normalize(),f=toCamera.clone().cross(e),r=new THREE.Raycaster();let visible=0,total=0;for(let ring=0;ring<3;ring++)for(let k=0;k<(ring?8:1);k++){const radius=ring*.42,a=k*Math.PI/4,p=center.clone().addScaledVector(e,radius*Math.cos(a)).addScaledVector(f,radius*Math.sin(a)).addScaledVector(toCamera,Math.sqrt(1.25*1.25-radius*radius));r.set(camera.position,p.clone().sub(camera.position).normalize());const hit=r.intersectObjects(opaque,false)[0];if(hit?.object===l.bulb)visible++;total++;}return visible/total;}));}
 function pixels(){render();const center=new THREE.Vector3(0,0,sim.s.height);return{grip:project(center),corners:V.map(v=>project(v.clone().multiplyScalar(RADIUS*(1-4*CUT/3)).applyQuaternion(sim.s.q).add(center))),leds:ledPositions.map(p=>project(p.clone().applyQuaternion(sim.s.q).add(center)))};}
 function look(dyaw,dpitch){camMotion={fromYaw:yaw,toYaw:yaw+dyaw*Math.PI/180,fromPitch:pitch,toPitch:Math.max(.06,Math.min(1.42,pitch+dpitch*Math.PI/180)),elapsed:0};return{accepted:true};}
 function advance(dt){if(!camMotion)return;const m=camMotion;m.elapsed=Math.min(.24,m.elapsed+dt);const u=m.elapsed/.24,t=u*u*(3-2*u);yaw=m.fromYaw+(m.toYaw-m.fromYaw)*t;pitch=m.fromPitch+(m.toPitch-m.fromPitch)*t;if(u===1)camMotion=null;}
 function destroy(){scene.traverse(o=>o.geometry?.dispose());textures.forEach(t=>t.dispose());renderer.dispose();}
 render();return{render,hit,pixels,visibility,restHeight,look,advance,busy:()=>!!camMotion,destroy};
}
