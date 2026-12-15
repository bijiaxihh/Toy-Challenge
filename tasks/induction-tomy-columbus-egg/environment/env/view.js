import * as THREE from './vendor/three.module.js';
import {Y,P,TABS,TEETH,TAU,STEP,wrap,signed,radiusAt} from './mechanics.js';
import{BODY,WINDOW,MOVING,SHAFT,HOUSING,BOTTOM_PROFILE,HAND,shellRadius,supportHeight}from'./geometry.js';
export const W=1100,H=780;
export{shellRadius};

export function createView(canvas,sim){
 const renderer=new THREE.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});
 renderer.setSize(W,H,false);renderer.setPixelRatio(1);renderer.shadowMap.enabled=true;
 renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.toneMapping=THREE.ACESFilmicToneMapping;
 renderer.toneMappingExposure=1.05;
 const scene=new THREE.Scene();scene.background=new THREE.Color('#e7e3dd');
 scene.add(new THREE.HemisphereLight('#faf5e8','#77716c',1.25));
 const key=new THREE.DirectionalLight('#fff8e8',2.5);key.position.set(-65,145,95);key.castShadow=true;
 key.shadow.mapSize.set(4096,4096);Object.assign(key.shadow.camera,{left:-95,right:95,top:105,bottom:-80,near:1,far:380});
 key.shadow.bias=-.00002;key.shadow.normalBias=.015;scene.add(key);
 const fill=new THREE.DirectionalLight('#edf2ff',.5);fill.position.set(100,45,-30);scene.add(fill);
 const camera=new THREE.PerspectiveCamera(33,W/H,.1,1000);
 let orbit={yaw:0,elevation:20,distance:164};
 const toy=new THREE.Group();scene.add(toy);
 const white=new THREE.MeshStandardMaterial({color:'#f1eee3',roughness:.38});
 const cream=new THREE.MeshStandardMaterial({color:'#eae4d2',roughness:.27});
 const inside=new THREE.MeshStandardMaterial({color:'#dedbd0',roughness:.65,side:THREE.DoubleSide});
 const red=new THREE.MeshStandardMaterial({color:'#a70f19',roughness:.48});
 const frame=new THREE.MeshStandardMaterial({color:'#d0c7b7',roughness:.32});
 const seam=new THREE.MeshStandardMaterial({color:'#817b70',roughness:.6});
 const metal=new THREE.MeshStandardMaterial({color:'#8e8e89',roughness:.38,metalness:.35});
 const skin=new THREE.MeshStandardMaterial({color:'#c89170',roughness:.8});
 const nail=new THREE.MeshStandardMaterial({color:'#e2bba5',roughness:.65});
 const pick=[];
 function mesh(g,m,parent=toy){const v=new THREE.Mesh(g,m);v.castShadow=true;v.receiveShadow=true;parent.add(v);return v;}
 function mark(m,part){m.userData.part=part;pick.push(m);return m;}
 function box(w,h,d,x,y,z,m=cream,parent=toy){const a=mesh(new THREE.BoxGeometry(w,h,d),m,parent);a.position.set(x,y,z);return a;}
 function cylinder(r,h,y,m,parent=toy){const a=mesh(new THREE.CylinderGeometry(r,r,h,96),m,parent);a.position.y=y;return a;}
 function rawGeometry(vertices,indices){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));g.setIndex(indices);g.computeVertexNormals();return g;}
 const point=(y,a,r)=>[Math.sin(a)*r,y,Math.cos(a)*r];
 function surface(lo,hi,inner=false,skipWindow=true){
  const yy=[lo,hi];for(let y=Math.ceil(lo*2)/2;y<hi;y+=.5)yy.push(y);
  for(const y of[WINDOW.lo,WINDOW.hi])if(y>lo&&y<hi)yy.push(y);
  const ys=[...new Set(yy)].sort((a,b)=>a-b);
  const aa=[];for(let i=0;i<=180;i++)aa.push(i*TAU/180);
  aa.push(WINDOW.half,TAU-WINDOW.half);const as=[...new Set(aa)].sort((a,b)=>a-b);
  const v=[],ix=[];
  for(let j=0;j<ys.length-1;j++)for(let k=0;k<as.length-1;k++){
   const y0=ys[j],y1=ys[j+1],a0=as[k],a1=as[k+1],ym=(y0+y1)/2,am=signed((a0+a1)/2);
   if(skipWindow&&ym>WINDOW.lo&&ym<WINDOW.hi&&Math.abs(am)<WINDOW.half)continue;
   const r0=Math.max(.01,shellRadius(y0)-(inner?.85:0)),r1=Math.max(.01,shellRadius(y1)-(inner?.85:0)),n=v.length/3;
   v.push(...point(y0,a0,r0),...point(y1,a0,r1),...point(y1,a1,r1),...point(y0,a1,r0));
   if(inner)ix.push(n,n+1,n+2,n,n+2,n+3);else ix.push(n,n+2,n+1,n,n+3,n+2);
  }
  return rawGeometry(v,ix);
 }
 const body=mark(mesh(surface(-14,44),cream),'body');
 mark(mesh(surface(-14,44,true),inside),'body');
 const base=new THREE.Group();toy.add(base);
 mark(mesh(surface(-40,-14,false,false),cream,base),'base');
 // Thin moulded joint, not an added rotation scale.
 const joint=mesh(new THREE.TorusGeometry(25.99,.12,8,128),seam);joint.rotation.x=Math.PI/2;joint.position.y=-14;
 // Native clear window and its narrow moulded edge. No transparent shell.
 function curvedPatch(yl,yh,al,ah,offset,material){
  const v=[],ix=[],N=24;
  for(let i=0;i<N;i++){
   const y0=yl+(yh-yl)*i/N,y1=yl+(yh-yl)*(i+1)/N,n=v.length/3;
   v.push(...point(y0,al,shellRadius(y0)+offset),...point(y1,al,shellRadius(y1)+offset),...point(y1,ah,shellRadius(y1)+offset),...point(y0,ah,shellRadius(y0)+offset));
   ix.push(n,n+2,n+1,n,n+3,n+2);
  }
  const a=mesh(rawGeometry(v,ix),material);a.castShadow=false;return a;
 }
 const lip=.7*Math.PI/180;
 curvedPatch(WINDOW.lo-.45,WINDOW.hi+.45,-WINDOW.half-lip,-WINDOW.half, .06,frame);
 curvedPatch(WINDOW.lo-.45,WINDOW.hi+.45,WINDOW.half,WINDOW.half+lip,.06,frame);
 curvedPatch(WINDOW.lo-.45,WINDOW.lo,-WINDOW.half,WINDOW.half,.06,frame);
 curvedPatch(WINDOW.hi,WINDOW.hi+.45,-WINDOW.half,WINDOW.half,.06,frame);
 const glassMat=new THREE.MeshPhysicalMaterial({color:'#f3f6f6',roughness:.05,transparent:true,opacity:.085,metalness:.0,side:THREE.DoubleSide,depthWrite:false});
 mark(curvedPatch(WINDOW.lo,WINDOW.hi,-WINDOW.half,WINDOW.half,.1,glassMat),'body');
 // Visible thickness of the aperture prevents a paper-thin window effect.
 for(const a of[-WINDOW.half,WINDOW.half]){
  const v=[],ix=[];for(let i=0;i<24;i++){const y0=WINDOW.lo+i,y1=y0+1,n=v.length/3;
   v.push(...point(y0,a,shellRadius(y0)),...point(y1,a,shellRadius(y1)),...point(y1,a,shellRadius(y1)-.85),...point(y0,a,shellRadius(y0)-.85));ix.push(n,n+1,n+2,n,n+2,n+3);}
  mesh(rawGeometry(v,ix),inside);
 }
 // Four free rings with the patent's bevelled cross section. Each missing
 // tooth removes the outer projection; the remaining white material is real.
 const rings=[];
 function makeRing(i){
  const v=[],ix=[],groups=[],N=360,hy=P.halfHeight;
  for(let j=0;j<N;j++){
   const a0=j*TAU/N,a1=(j+1)*TAU/N,am=(a0+a1)/2;
   const r0=i===4?17.8:radiusAt(a0+1e-7),r1=i===4?17.8:radiusAt(a1-1e-7);
   const shape=r=>i===4?[[14.8,-hy],[r,-hy],[r,hy],[14.8,hy]]:[[P.inner,-hy],[P.root,-hy],[r,-P.flatHalf],[r,P.flatHalf],[P.root,hy],[P.inner,hy]];
   const p0=shape(r0),p1=shape(r1),redSector=Math.abs(signed(am))<P.toothHalf;
   for(let k=0;k<p0.length;k++){
    const l=(k+1)%p0.length,n=v.length/3,start=ix.length;
    v.push(...point(Y[i]+p0[k][1],a0,p0[k][0]),...point(Y[i]+p1[k][1],a1,p1[k][0]),...point(Y[i]+p1[l][1],a1,p1[l][0]),...point(Y[i]+p0[l][1],a0,p0[l][0]));
    ix.push(n,n+1,n+2,n,n+2,n+3);groups.push([start,6,redSector&&(i===4?k===1:k>=1&&k<=3)?1:0]);
   }
  }
  const g=rawGeometry(v,ix),merged=[];for(const a of groups){const last=merged.at(-1);if(last&&last[2]===a[2]&&last[0]+last[1]===a[0])last[1]+=a[1];else merged.push([...a]);}for(const a of merged)g.addGroup(...a);const m=mesh(g,[white,red]);rings.push(m);
 }
 for(let i=0;i<5;i++)makeRing(i);
 function lathe(profile,material){const a=mesh(new THREE.LatheGeometry(profile.map(([r,y])=>new THREE.Vector2(r,y)),96),material);return a;}
 function tube(g,material){return lathe([[g.inner,g.lo],[g.outer,g.lo],[g.outer,g.hi],[g.inner,g.hi],[g.inner,g.lo]],material);}
 const housing=tube(HOUSING,white),shaft=tube(SHAFT,inside);
 const weight=cylinder(MOVING.r,MOVING.h,MOVING.top,metal),staticWeight=lathe([...BOTTOM_PROFILE,BOTTOM_PROFILE[0]],metal);
 // Selector shell, guide and four finite tabs use the SAME dimensions as
 // collision. The plate is on the back; normal front views cannot see it.
 const slider=new THREE.Group();toy.add(slider);const selectorAngle=(P.tabStart+P.tabEnd)/2;
 function polarBox(w,h,d,r,y,angle,mat,parent){const a=box(w,h,d,Math.sin(angle)*r,y,Math.cos(angle)*r,mat,parent);a.rotation.y=angle;return a;}
 polarBox(9.2,24,1.2,24.5,3.7,selectorAngle,frame,toy);
 const plate=mark(polarBox(8.3,22,.9,25.35,3.7,selectorAngle,cream,slider),'slider');
 for(const y of[-3.3,3.7,10.7]){
  const a=mesh(new THREE.SphereGeometry(.75,20,12),white,slider);a.scale.set(1,.7,.5);a.position.set(Math.sin(selectorAngle)*26,y,Math.cos(selectorAngle)*26);
 }
 const tabMeshes=[];
 for(const t of TABS){
  const shape=new THREE.Shape();for(let i=0;i<=8;i++){const a=P.tabStart+(P.tabEnd-P.tabStart)*i/8;const x=Math.sin(a)*P.tabOuter,z=Math.cos(a)*P.tabOuter;i?shape.lineTo(x,z):shape.moveTo(x,z);}
  for(let i=8;i>=0;i--){const a=P.tabStart+(P.tabEnd-P.tabStart)*i/8;shape.lineTo(Math.sin(a)*P.tabInner,Math.cos(a)*P.tabInner);}shape.closePath();
  const g=new THREE.ExtrudeGeometry(shape,{depth:t.h,bevelEnabled:false});g.rotateX(Math.PI/2);
  const m=mesh(g,cream,slider);m.position.y=t.y+t.h/2;tabMeshes.push(m);
 }
 // Original front printing, adapted only to a texture on the same shell.
 const logoCanvas=document.createElement('canvas');logoCanvas.width=700;logoCanvas.height=310;
 const c=logoCanvas.getContext('2d');c.clearRect(0,0,700,310);c.fillStyle='#172125';c.textAlign='center';c.font='bold 47px Georgia';c.fillText('SUPER PUZZLE',350,63);c.font='130px Georgia';c.fillText('THE',225,220);c.font='bold 220px Georgia';c.fillText('X',478,244);
 const logoTexture=new THREE.CanvasTexture(logoCanvas);logoTexture.colorSpace=THREE.SRGBColorSpace;
 const lv=[],li=[],luv=[];for(let i=0;i<=40;i++)for(let j=0;j<=18;j++){
  const u=i/40,v=j/18,x=-13+9*v,y=10-20*u,z=Math.sqrt(shellRadius(y)**2-x*x)+.04;lv.push(x,y,z);luv.push(u,v);
 }for(let i=0;i<40;i++)for(let j=0;j<18;j++){const a=i*19+j,b=a+19;li.push(a,b,b+1,a,b+1,a+1);}
 const lg=rawGeometry(lv,li);lg.setAttribute('uv',new THREE.Float32BufferAttribute(luv,2));
 const logo=mark(mesh(lg,new THREE.MeshStandardMaterial({map:logoTexture,transparent:true,depthWrite:false,roughness:.5,side:THREE.DoubleSide})),'body');logo.castShadow=false;
 // Natural hands are finite objects. They do not turn into invisible clamps.
 const hands={};
 for(const name of['L','R']){
  const group=new THREE.Group();toy.add(group);
  const palm=mesh(new THREE.SphereGeometry(1,24,16),skin,group);palm.scale.set(...HAND.palm);palm.position.set(0,0,0);
  for(const off of HAND.fingerOffsets){
   const finger=mesh(new THREE.CapsuleGeometry(HAND.fingerRadius,HAND.fingerLength,8,16),skin,group);finger.rotation.z=HAND.fingerTilt;finger.position.set(off,1.8,-3.2);
   const n=mesh(new THREE.SphereGeometry(1,16,10),nail,group);n.scale.set(...HAND.nailRadii);n.position.set(off+1.6,6,-4.45);
  }
  const thumb=mesh(new THREE.CapsuleGeometry(HAND.thumbRadius,HAND.thumbLength,8,16),skin,group);thumb.rotation.z=HAND.thumbTilt;thumb.position.set(...HAND.thumbCentre);
  hands[name]=group;
 }
 const floor=mesh(new THREE.PlaneGeometry(1200,1200),new THREE.MeshStandardMaterial({color:'#b9a88d',roughness:.9}),scene);floor.rotation.x=-Math.PI/2;floor.castShadow=false;
 function sync(){
  const s=sim.s;
  // Axial roll, followed by tilt, followed by world-vertical azimuth. Neither
  // roll nor azimuth changes the gravity projection onto the egg shaft.
  const qRoll=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),s.roll||0),qTilt=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),s.pose),qYaw=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),s.yaw||0);
  toy.quaternion.copy(qYaw).multiply(qTilt).multiply(qRoll);toy.position.set(s.x||0,supportHeight(s.pose)+(s.height||0),s.z||0);
  base.rotation.y=s.base;for(let i=0;i<5;i++)rings[i].rotation.y=s.phi[i];
  housing.rotation.y=s.phi[4];slider.position.y=s.slide;weight.position.y=s.ballast;
  for(const name of['L','R']){
   const h=s.hands[name],g=hands[name];g.visible=!!h;if(!h)continue;
   let az=h.azimuth,y=h.y??(h.part==='body'?23:-25),r=shellRadius(y)+3;
   if(h.part==='base')az+=s.base-s.heldAngle[name];
   g.position.set(Math.sin(az)*r,y,Math.cos(az)*r);g.rotation.set(0,az,0);
  }
  const yaw=orbit.yaw*Math.PI/180,el=orbit.elevation*Math.PI/180,d=orbit.distance;
  const target=new THREE.Vector3(0,toy.position.y+1,0);camera.position.copy(target).add(new THREE.Vector3(Math.sin(yaw)*Math.cos(el)*d,Math.sin(el)*d,Math.cos(yaw)*Math.cos(el)*d));camera.lookAt(target);
  scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);
 }
 function render(){sync();renderer.render(scene,camera);}
 function look(a){orbit={yaw:Number(a.yaw??orbit.yaw),elevation:Number(a.elevation??orbit.elevation),distance:Number(a.distance??orbit.distance)};render();return true;}
 function hit(x,y){sync();const ray=new THREE.Raycaster();ray.setFromCamera(new THREE.Vector2(x*2-1,1-y*2),camera);const hits=ray.intersectObjects(scene.children,true).filter(h=>{let o=h.object;while(o){if(!o.visible)return false;o=o.parent;}return true;});if(!hits.length||!hits[0].object.userData.part)return null;const h=hits[0],p=toy.worldToLocal(h.point.clone());return{part:h.object.userData.part,azimuth:Math.atan2(p.x,p.z),yLocal:p.y};}
 function pixels(){sync();const project=(y,a)=>{const p=new THREE.Vector3(Math.sin(a)*shellRadius(y),y,Math.cos(a)*shellRadius(y));toy.localToWorld(p);p.project(camera);return{x:(p.x+1)/2,y:(1-p.y)/2};};return{body:project(23,50*Math.PI/180),base:project(-25,50*Math.PI/180)};}
 render();return{render,look,hit,pixels,canvas,scene,camera,orbit:()=>({...orbit}),dispose(){renderer.dispose();}};
}
