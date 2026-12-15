import {pictureQuarter, cord} from './picture.js';
import * as THREE from './vendor/three.module.js';
import {createInitialState, snapshot, planTurn, advance, isSolved, FACE_NORMALS, FACE_BASES} from './mechanics.js';

export function createView(canvas) {
const W=1120,H=900;
const renderer=new THREE.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});
renderer.setPixelRatio(1);renderer.setSize(W,H,false);renderer.setClearColor('#e9e7df');renderer.outputColorSpace=THREE.SRGBColorSpace;
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(31,W/H,.1,100);
scene.add(new THREE.HemisphereLight('#ffffff','#727782',2.35));
const light=new THREE.DirectionalLight('#ffffff',2.15);light.position.set(4,7,6);scene.add(light);
const fill=new THREE.DirectionalLight('#d6e2ff',.65);fill.position.set(-5,-3,-4);scene.add(fill);
let state=createInitialState(),view={yaw:35,elevation:32},history=[];
const groups=new Map(),stickerMeshes=[],ray=new THREE.Raycaster(),pointer=new THREE.Vector2();
const N=Object.fromEntries(Object.entries(FACE_NORMALS).map(([f,n])=>[f,new THREE.Vector3(...n)]));
const palette={grey:'#292b2d',white:'#ddddda',red:'#b72e35',yellow:'#f3d735',blue:'#234f91',green:'#589344'};
const faceColor={U:'grey',D:'white',R:'red',L:'yellow',F:'blue',B:'green'};
const arrowFaces={U:'LR',R:'FB',F:'UD',D:'LR',L:'FB',B:'UD'};
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
function basis(face){const b=FACE_BASES[face];return Array.isArray(b)?{u:b[0],v:b[1]}:b;}
function artwork(face){
 const c=document.createElement('canvas');c.width=c.height=1024;const x=c.getContext('2d'),S=1024/3;
 x.fillStyle=palette[faceColor[face]];x.fillRect(0,0,1024,1024);x.translate(512,512);x.scale(S,-S);
 x.strokeStyle=face==='D'?'#f8f8f3':({U:'#414347',R:'#c04447',L:'#fbe65e',F:'#3467a7',B:'#74a45b'})[face];x.lineWidth=.31;x.beginPath();x.arc(0,0,1.035,0,Math.PI*2);x.stroke();
 const white='URF'.includes(face);x.strokeStyle=x.fillStyle=white?'#f7f6ef':'#171a1a';x.lineWidth=.083;x.beginPath();x.arc(0,0,1.035,0,Math.PI*2);x.stroke();
 const b=basis(face),n=FACE_NORMALS[face];
 for(const other of arrowFaces[face]){
  const p=FACE_NORMALS[other],u=dot(p,b.u),v=dot(p,b.v),sgn=white?1:-1,tx=sgn*v,ty=-sgn*u,r=1.035;
  x.beginPath();x.moveTo(u*r+tx*.25,v*r+ty*.25);x.lineTo(u*(r+.16)-tx*.15,v*(r+.16)-ty*.15);x.lineTo(u*r-tx*.065,v*r-ty*.065);x.lineTo(u*(r-.16)-tx*.15,v*(r-.16)-ty*.15);x.closePath();x.fill();
 }
 if(face==='D'){x.save();x.scale(1,-1);x.fillStyle='#171a1a';x.textAlign='center';x.font='bold 0.19px Arial';x.fillText('Latch Cube',0,-.05);x.font='0.11px Georgia';x.fillText('Katsuhiko',0,.10);x.fillText('Okamoto',0,.22);x.restore();}
 // The twin-outlined gold cord is printed into the same face atlas as the
 // native ring. Cropping below puts its two ends on separate moving stickers.
 x.save();x.rotate(pictureQuarter[face]*Math.PI/2);
 const u=cord.offset, ya=cord.ringY, yb=cord.beadY;
 x.lineCap='round';x.lineJoin='round';
 for(const [ink,w] of [['#27232c',.139],['#ffc957',.075]]) {
  x.strokeStyle=ink;x.lineWidth=w;
  x.beginPath();x.moveTo(u,ya+.082);x.lineTo(u,yb);x.stroke();
  x.beginPath();x.arc(u,ya,.083,0,2*Math.PI);x.stroke();
 }
 x.fillStyle='#27232c';x.beginPath();x.arc(u,yb,.098,0,2*Math.PI);x.fill();
 x.fillStyle='#ffd16b';x.beginPath();x.arc(u,yb,.056,0,2*Math.PI);x.fill();x.restore();
 return c;
}
const art=Object.fromEntries(Object.keys(N).map(f=>[f,artwork(f)]));
function texture(st){
 const c=document.createElement('canvas');c.width=c.height=320;const x=c.getContext('2d'),[u,v]=st.facelet,S=1024/3,span=.88;
 x.drawImage(art[st.homeFace],512+(u-span/2)*S,512-(v+span/2)*S,span*S,span*S,0,0,320,320);
 const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=8;return tex;
}
function roundedBody(){
 const g=new THREE.BoxGeometry(.95,.95,.95,6,6,6),a=g.attributes.position;
 for(let i=0;i<a.count;i++){const p=new THREE.Vector3().fromBufferAttribute(a,i),q=p.clone().clampScalar(-.425,.425);p.sub(q).normalize().multiplyScalar(.05).add(q);a.setXYZ(i,p.x,p.y,p.z);}g.computeVertexNormals();return g;
}
function stickerShape(){const s=new THREE.Shape(),h=.44,r=.045;s.moveTo(-h+r,-h);s.lineTo(h-r,-h);s.quadraticCurveTo(h,-h,h,-h+r);s.lineTo(h,h-r);s.quadraticCurveTo(h,h,h-r,h);s.lineTo(-h+r,h);s.quadraticCurveTo(-h,h,-h,h-r);s.lineTo(-h,-h+r);s.quadraticCurveTo(-h,-h,-h+r,-h);const g=new THREE.ShapeGeometry(s,8),p=g.attributes.position,uv=g.attributes.uv;for(let i=0;i<p.count;i++)uv.setXY(i,p.getX(i)/.88+.5,p.getY(i)/.88+.5);return g;}
const bodyGeom=roundedBody(),stickerGeom=stickerShape(),bodyMat=new THREE.MeshStandardMaterial({color:'#101315',roughness:.48,metalness:.03});
function makeCubies(){
 for(const c of snapshot(state).cubies){
  const g=new THREE.Group();g.userData.id=c.id;const body=new THREE.Mesh(bodyGeom,bodyMat);body.userData.body=true;g.add(body);
  for(const st of c.stickers){
   const m=new THREE.Mesh(stickerGeom,new THREE.MeshStandardMaterial({map:texture(st),roughness:.69,metalness:0}));
   const matrix=new THREE.Matrix4().makeBasis(new THREE.Vector3(...st.u),new THREE.Vector3(...st.v),new THREE.Vector3(...st.normal));m.quaternion.setFromRotationMatrix(matrix);m.position.set(...st.normal).multiplyScalar(.478);m.userData={sticker:st,cubie:c.id};g.add(m);stickerMeshes.push(m);
  }
  groups.set(c.id,g);scene.add(g);
 }
}
makeCubies();
function sync(){const s=snapshot(state);for(const c of s.cubies){const g=groups.get(c.id),r=c.ori;g.position.set(...c.pos);const m=new THREE.Matrix4().set(r[0][0],r[0][1],r[0][2],0,r[1][0],r[1][1],r[1][2],0,r[2][0],r[2][1],r[2][2],0,0,0,0,1);g.quaternion.setFromRotationMatrix(m);}scene.updateMatrixWorld(true);return s;}
function setCamera(){const y=view.yaw*Math.PI/180,e=view.elevation*Math.PI/180,d=9.4;camera.position.set(d*Math.cos(e)*Math.sin(y),d*Math.sin(e),d*Math.cos(e)*Math.cos(y));camera.lookAt(0,0,0);camera.updateMatrixWorld(true);}
function render(){sync();setCamera();renderer.render(scene,camera);}
function hit(x,y){render();pointer.set(x/W*2-1,1-y/H*2);ray.setFromCamera(pointer,camera);return ray.intersectObjects([...groups.values()],true)[0]||null;}
function faceAt(x,y){if(snapshot(state).busy)return null;const h=hit(x,y);if(!h)return null;let n;if(h.object.userData.sticker)n=new THREE.Vector3(0,0,1).transformDirection(h.object.matrixWorld);else n=h.face.normal.clone().transformDirection(h.object.matrixWorld);const f=Object.keys(N).find(f=>n.dot(N[f])>.98);if(!f||h.point.dot(N[f])<1.45)return null;return f;}
function pointTurn(x,y,q){const face=faceAt(x,y);if(!face)return {accepted:false,reason:'No aligned visible face selected'};const result=planTurn(state,face,q),accepted=result.accepted||result.blocked;history.push({type:'turn',x,y,quarters:q,face,accepted,moved:result.accepted,blocked:!!result.blocked});render();return {accepted,moved:result.accepted,blocked:!!result.blocked};}
function look(horizontal,vertical){if(snapshot(state).busy)return {accepted:false};view.yaw+=horizontal;view.elevation=Math.max(-82,Math.min(82,view.elevation+vertical));history.push({type:'look',horizontal,vertical,view:{...view}});render();return {accepted:true};}
function project(v){const p=new THREE.Vector3(...v).project(camera);return [(p.x+1)*W/2,(1-p.y)*H/2];}
function visibleArrows(){render();return stickerMeshes.filter(m=>m.userData.sticker.arrow).map(m=>{const p=m.getWorldPosition(new THREE.Vector3()),xy=project(p.toArray()),h=hit(...xy);const n=new THREE.Vector3(0,0,1).transformDirection(m.matrixWorld);return {cubie:m.userData.cubie,homeFace:m.userData.sticker.homeFace,arrow:m.userData.sticker.arrow,point:xy,visible:!!h&&h.object===m,normal:n.toArray(),face:Object.keys(N).find(f=>n.dot(N[f])>.999)};});}
function reset(){state=createInitialState();view={yaw:35,elevation:32};history=[];render();return {accepted:true};}
function destroy(){
 const materials=new Set(),geometries=new Set(),textures=new Set();
 scene.traverse(o=>{if(o.geometry)geometries.add(o.geometry);if(o.material)for(const m of (Array.isArray(o.material)?o.material:[o.material])){materials.add(m);if(m.map)textures.add(m.map);}});
 for(const t of textures)t.dispose();for(const m of materials)m.dispose();for(const g of geometries)g.dispose();renderer.dispose();
}
render();
return {
 pointTurn,look,
 advance(dt){const s=advance(state,dt);return s;},
 busy(){return snapshot(state).busy;},
 solved(){return isSolved(state);},
 snapshot(){return {...snapshot(state),view:{...view},history:structuredClone(history),arrows:visibleArrows()};},
 render,reset,destroy,
 image(){render();return canvas.toDataURL('image/png');},
 projectFace(face){render();return project(N[face].clone().multiplyScalar(1.478).toArray());},
 faceAt,
 geometry:{pitch:1,bodySide:.95,bodyRadius:.05,stickerSide:.88,stickerPlane:.478}
};
}
