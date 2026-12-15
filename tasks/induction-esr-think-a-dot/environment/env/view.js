import * as THREE from '/shell/vendor/three.module.js';
import {HEIGHT,WIDTH,RADIUS,CENTRES,INLETS,worldPoint} from './mechanics.js';
import {detent,colour} from './cams.js';
export const W=1100,H=850;
export function createView(canvas,sim){
 const renderer=new THREE.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});renderer.setSize(W,H,false);renderer.setPixelRatio(1);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.toneMapping=THREE.ACESFilmicToneMapping;
 const scene=new THREE.Scene();scene.background=new THREE.Color('#e9e4dc');scene.add(new THREE.HemisphereLight('#ffffff','#a18d77',2));
 const sun=new THREE.DirectionalLight('#fff7e9',2.5);sun.position.set(-160,270,220);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-250,right:250,top:250,bottom:-250,near:1,far:700});sun.shadow.bias=-.0004;scene.add(sun);
 const fill=new THREE.DirectionalLight('#dfeaff',.8);fill.position.set(180,130,250);scene.add(fill);
 const camera=new THREE.PerspectiveCamera(35,W/H,1,1500);camera.position.set(30,222,340);camera.lookAt(-24,72,0);camera.updateMatrixWorld(true);
 const mats=[],geos=[],textures=[],pickables=[];
 const mat=(color,extra={})=>{const m=new THREE.MeshStandardMaterial({color,roughness:.42,...extra});mats.push(m);return m;};
 const red=mat('#b72134'),edge=mat('#d32d42'),white=mat('#f5f1e7',{roughness:.7}),dark=mat('#1c1718',{roughness:.6}),line=mat('#b4ac9d',{roughness:.8});
 const toy=new THREE.Group();scene.add(toy);
 function mesh(g,m,parent=toy){geos.push(g);const a=new THREE.Mesh(g,m);a.castShadow=true;a.receiveShadow=true;parent.add(a);return a;}
 function put(a,x,y,z){a.position.set(x,y-67,z);return a;}
 function box(w,h,d,x,y,z,m=red){return put(mesh(new THREE.BoxGeometry(w,h,d),m),x,y,z);}
 const outer=new THREE.Shape();outer.moveTo(-61,15);outer.lineTo(61,15);outer.lineTo(57,134);outer.lineTo(-57,134);outer.closePath();
 const opening=new THREE.Path();opening.moveTo(-53,29);opening.lineTo(-53,124);opening.lineTo(53,124);opening.lineTo(53,29);opening.closePath();outer.holes.push(opening);
 const front=mesh(new THREE.ExtrudeGeometry(outer,{depth:1.8,bevelEnabled:true,bevelSize:.9,bevelThickness:.45,bevelSegments:3,steps:1}),red);front.position.set(0,-67,11);pickables.push(front);
 const rearShape=new THREE.Shape();rearShape.moveTo(-61,15);rearShape.lineTo(61,15);rearShape.lineTo(57,134);rearShape.lineTo(-57,134);rearShape.closePath();const rear=mesh(new THREE.ExtrudeGeometry(rearShape,{depth:2,bevelEnabled:false}),red);rear.position.set(0,-67,-12.3);pickables.push(rear);
 const face=new THREE.Shape();face.moveTo(-53,29);face.lineTo(53,29);face.lineTo(53,124);face.lineTo(-53,124);face.closePath();
 for(const [x,y]of CENTRES){const h=new THREE.Path();h.absarc(x,y,8.3,0,Math.PI*2,true);face.holes.push(h);}
 const panel=mesh(new THREE.ExtrudeGeometry(face,{depth:1.2,bevelEnabled:false,curveSegments:48}),white);panel.position.set(0,-67,11.5);pickables.push(panel);
 for(const side of[-1,1]){const a=box(2.5,114,24.5,side*58,77,0);pickables.push(a);}
 const roofShape=new THREE.Shape();roofShape.moveTo(-57,-12.3);roofShape.lineTo(57,-12.3);roofShape.lineTo(57,12.3);roofShape.lineTo(-57,12.3);roofShape.closePath();for(const [x]of INLETS){const h=new THREE.Path();h.absarc(x,0,11.5,0,Math.PI*2,true);roofShape.holes.push(h);}
 const roof=mesh(new THREE.ExtrudeGeometry(roofShape,{depth:2,bevelEnabled:false,curveSegments:48}),red);roof.rotation.x=Math.PI/2;roof.position.set(0,134-67,0);pickables.push(roof);
 for(const [x]of INLETS){const profile=[new THREE.Vector2(12.5,-1),new THREE.Vector2(12.5,1),new THREE.Vector2(11,1),new THREE.Vector2(9,-2),new THREE.Vector2(12.5,-2)];const funnel=mesh(new THREE.LatheGeometry(profile,64),edge);put(funnel,x,134,0);pickables.push(funnel);}
 // Open side return trays and the lower moulded fascia.
 box(WIDTH,2,32,0,1,0);box(121,13,2,0,21.5,11.25);box(121,13,2,0,21.5,-11.25);box(WIDTH,4,2,0,4,15);box(WIDTH,4,2,0,4,-15);
 for(const side of[-1,1])box(2,5,32,side*(WIDTH/2-1),4.5,0);
 // Only the small part of each indexed drum behind its closed window is
 // visible. Map the exposed arc to a three-sector strip; a detent moves the
 // strip by exactly one third of a turn, including the wraparound.
 const dots=[],inks={B:'#1531bd',Y:'#ffcc08',G:'#00834d'};
 for(let i=0;i<8;i++){const [x,y]=CENTRES[i];
  const backing=put(mesh(new THREE.CircleGeometry(8.4,64),dark),x,y,9.8);backing.castShadow=false;
  const strip=texture(600,4,(c)=>{for(let j=0;j<3;j++){c.fillStyle=inks[colour(i,j)];c.fillRect(j*200,0,200,4);}});
  strip.wrapS=THREE.RepeatWrapping;strip.repeat.x=.22;
  const m=mat('#ffffff',{map:strip,roughness:.52});
  const dot=put(mesh(new THREE.CircleGeometry(8.25,64),m),x,y,10.9);dot.castShadow=false;dots.push(strip);
 }
 for(const [a,b]of[[0,3],[1,3],[1,4],[2,4],[3,5],[3,6],[4,6],[4,7]]){
  const p=new THREE.Vector3(CENTRES[a][0],CENTRES[a][1]-67,12.82),q=new THREE.Vector3(CENTRES[b][0],CENTRES[b][1]-67,12.82),v=q.clone().sub(p),len=v.length(),c=mesh(new THREE.CylinderGeometry(.36,.36,len-17,8),line);c.position.copy(p).add(q).multiplyScalar(.5);c.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),v.normalize());c.castShadow=false;
 }
 function texture(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;textures.push(t);return t;}
 const label=texture(1024,180,(c,w,h)=>{c.fillStyle='#bd2638';c.fillRect(0,0,w,h);c.fillStyle='#f2dad6';c.textAlign='center';c.font='bold 100px Arial';c.fillText('THiNKaDOT',w/2,105);c.font='bold 38px Arial';c.fillText('THREE-COLOUR STUDY',w/2,156);});const labelMat=new THREE.MeshStandardMaterial({map:label,roughness:.65});mats.push(labelMat);put(mesh(new THREE.PlaneGeometry(92,16),labelMat),0,21,13.4);
 const floorMat=mat('#d5b995',{roughness:.9});const floor=mesh(new THREE.PlaneGeometry(1400,1400),floorMat,scene);floor.rotation.x=-Math.PI/2;floor.castShadow=false;pickables.push(floor);
 const marble=mesh(new THREE.SphereGeometry(RADIUS,40,28),mat('#17212c',{roughness:.14,metalness:.07}),scene);
 const cardTex=texture(540,600,(c,w,h)=>{c.fillStyle='#fffdf5';c.fillRect(0,0,w,h);c.strokeStyle='#bdb3a4';c.lineWidth=4;c.strokeRect(5,5,w-10,h-10);c.fillStyle='#323332';c.textAlign='center';c.font='bold 48px Georgia';c.fillText('STUDY CARD',w/2,83);const xy=CENTRES.map(p=>[w/2+p[0]*4.1,170+(109-p[1])*4.3]);c.strokeStyle='#aaa18e';c.lineWidth=4;for(const[a,b]of[[0,3],[1,3],[1,4],[2,4],[3,5],[3,6],[4,6],[4,7]]){c.beginPath();c.moveTo(...xy[a]);c.lineTo(...xy[b]);c.stroke();}for(let i=0;i<8;i++){c.beginPath();c.arc(...xy[i],31,0,Math.PI*2);c.fillStyle=inks[colour(i,detent(sim.s.target,i))];c.fill();c.strokeStyle='#514e42';c.lineWidth=3;c.stroke();}});const cm=new THREE.MeshStandardMaterial({map:cardTex,roughness:.9,side:THREE.DoubleSide});mats.push(cm);const card=mesh(new THREE.PlaneGeometry(61,68),cm,scene);card.position.set(-112,62,25);card.castShadow=true;card.rotation.y=.12;
 function sync(){const s=sim.s,a=s.angle*Math.PI/180;toy.rotation.z=a;toy.position.y=67*Math.abs(Math.cos(a))+WIDTH/2*Math.abs(Math.sin(a));marble.position.set(...sim.marblePoint());
  for(let i=0;i<8;i++){const f=s.turns[i],u=f?Math.min(1,(s.time-f.start)/.035):1,sector=f&&u<1?f.from+f.direction*u:detent(s.state,i);dots[i].offset.x=(sector+.5)/3-.11;}
  scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);
 }
 function project(p){sync();const v=new THREE.Vector3(...p).project(camera);return{x:(v.x+1)/2,y:(1-v.y)/2};}
 function ray(x,y){sync();const r=new THREE.Raycaster();r.setFromCamera(new THREE.Vector2(x*2-1,1-y*2),camera);return r;}
 function hitMarble(x,y){if(!['pocket','loose'].includes(sim.s.marble.mode))return false;const r=ray(x,y),hits=r.intersectObjects(scene.children,true);return hits.length>0&&hits[0].object===marble;}
 function releasePoint(x,y){const r=ray(x,y),a=sim.s.angle*Math.PI/180,normal=new THREE.Vector3(-Math.sin(a),Math.cos(a),0),plane=new THREE.Plane().setFromNormalAndCoplanarPoint(normal,new THREE.Vector3(...worldPoint([0,134,0],sim.s.angle))),p=new THREE.Vector3();
  if(r.ray.intersectPlane(plane,p)){const inv=p.clone().sub(toy.position).applyAxisAngle(new THREE.Vector3(0,0,1),-a);const near=INLETS.some(q=>Math.hypot(inv.x-q[0],inv.z)<15);if(near&&Math.abs(inv.z)<15)return p.addScaledVector(normal,8).toArray();}
  const hits=r.intersectObjects(scene.children,true).filter(h=>h.object!==marble);if(hits.length){const h=hits[0],n=h.face.normal.clone().transformDirection(h.object.matrixWorld);return h.point.clone().addScaledVector(n,RADIUS+.2).toArray();}
  return null;
 }
 function render(){sync();renderer.render(scene,camera);}
 function pixels(){return{marble:project(sim.marblePoint()),inlets:INLETS.map(p=>project(worldPoint([p[0],134,0],sim.s.angle)))};}
 render();return{render,pixels,hitMarble,releasePoint,dispose(){for(const g of geos)g.dispose();for(const m of mats)m.dispose();for(const t of textures)t.dispose();renderer.dispose();}};
}
