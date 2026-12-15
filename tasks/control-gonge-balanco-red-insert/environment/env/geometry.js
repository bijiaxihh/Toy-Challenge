import {THREE,vec,q} from './engine.js';

export const B={ballRadius:8,floorHeight:4,wallHeight:22,coverUnder:28,
 bossRadius:14,innerWallRadius:50,wallThickness:6,playerMass:20,
 footX:220,footForward:65,bodyRadii:[270,65,200],
 walls:[{radius:50,door:160,width:30},{radius:85,door:194,width:20},{radius:120,door:166,width:14}]};
const FACES=[[0,3,2],[0,2,1],[4,5,6],[4,6,7],[0,1,5],[0,5,4],[1,2,6],[1,6,5],[2,3,7],[2,7,6],[3,0,4],[3,4,7]].map(f=>[...f].reverse());
const rad=x=>x*Math.PI/180;
function density(o,start,d){for(const c of o.colliders.slice(start))c.setDensity(d/1e9);}

export function buildPlatform(e,o){
 const [rx,ry,rz]=B.bodyRadii,n=128,lat=64,points=[];
 for(let j=0;j<=lat;j++){
  const t=Math.PI/2*j/lat;
  for(let i=0;i<n;i++){const a=2*Math.PI*i/n;points.push([rx*Math.sin(t)*Math.cos(a),-ry*Math.cos(t),rz*Math.sin(t)*Math.sin(a)]);}
 }
 const faces=[];
 for(let j=0;j<lat;j++)for(let i=0;i<n;i++){const k=(i+1)%n,a=j*n+i,b=j*n+k,c=(j+1)*n+k,d=(j+1)*n+i;faces.push([a,d,b],[b,d,c]);}
 for(let i=1;i<n-1;i++)faces.push([lat*n,lat*n+i+1,lat*n+i]);
 const body=e.convex(o,points,faces,[0,0,0],q(),'#34373a');
 const underside=o.colliders.at(-1);
 // Independent minimum-height audit can reuse these actual convex vertices.
 o.underbodyVertices=points;
 let start=o.colliders.length;
 const redFloor=e.cylinder(o,158,4,[0,2,0],q(),'#c92e36');density(o,start,1100);
 const floor=o.colliders.at(-1);
 const arc=(ri,ro,start,end,color='#c92e36')=>{
  const begin=o.colliders.length,N=Math.max(1,Math.ceil((end-start)/360*192));
  for(let j=0;j<N;j++){
   const a=rad(start+(end-start)*j/N),b=rad(start+(end-start)*(j+1)/N);
   const plane=[[ri*Math.cos(a),ri*Math.sin(a)],[ro*Math.cos(a),ro*Math.sin(a)],[ro*Math.cos(b),ro*Math.sin(b)],[ri*Math.cos(b),ri*Math.sin(b)]];
   const points=[4,26].flatMap(y=>plane.map(([x,z])=>[x,y,z]));
   const mesh=e.convex(o,points,FACES,[0,0,0],q(),color);
   mesh.userData.renderSkip=new Set([...(j>0?[4,5]:[]),...(j<N-1?[8,9]:[])]);
  }
  density(o,begin,1100);
 };
 for(const w of B.walls)arc(w.radius-3,w.radius+3,w.door+w.width/2,w.door+360-w.width/2);
 arc(155,161,0,360);
 start=o.colliders.length;e.cylinder(o,B.bossRadius,22,[0,15,0],q(),'#cb343c');density(o,start,1100);
 start=o.colliders.length;e.box(o,[108,22,6],[-104,15,0],q(),'#c92e36');density(o,start,1100);
 // The source's complete peripheral frame, plus the two raised tread areas.
 const frameStart=o.colliders.length;
 e.ring(o,161,180,28,[0,14,0],q(90,0,0),'#7d8083',128);
 density(o,frameStart,300);
 const footMeshes=[];
 for(const x of [-B.footX,B.footX]){
  const mesh=e.box(o,[90,30,160],[x,15,0],q(),'#292d31');footMeshes.push(mesh);
  // Visible tread is cosmetic, situated on the actual physical pad surface.
  const tread=new THREE.Group();
  const material=new THREE.MeshStandardMaterial({color:'#575b5d',roughness:.9});
  const geom=new THREE.SphereGeometry(.0013,6,4);
  for(let ix=-3;ix<=3;ix++)for(let iz=-6;iz<=6;iz++){
   const dot=new THREE.Mesh(geom,material);dot.position.set((x+ix*11)/1000,.0302,iz*.011);tread.add(dot);
  }
  o.group.add(tread);
 }
 start=o.colliders.length;
 const cover=e.cylinder(o,160,3,[0,29.5,0],q(),'#dce7eb');density(o,start,1100);
 cover.material.transparent=true;cover.material.opacity=.11;cover.material.depthWrite=false;
 cover.material.roughness=.22;cover.castShadow=false;cover.renderOrder=3;
 for(const c of o.colliders){c.setFriction(.22);c.setRestitution(.08);}
 underside.setFriction(.65);o.body.recomputeMassPropertiesFromColliders();
 return {floor,cover:o.colliders.at(-1),underside,footMeshes};
}

export function batchPlatform(o){
 const groups=new Map();
 for(const mesh of [...o.group.children])if(mesh.isMesh&&!mesh.material.transparent){
  mesh.updateMatrix();const key=mesh.material.color.getHexString(),g=groups.get(key)??{material:mesh.material,positions:[],normals:[]};
  const original=mesh.geometry.clone().applyMatrix4(mesh.matrix),geo=original.index?original.toNonIndexed():original;
  const p=geo.attributes.position.array,n=geo.attributes.normal.array;
  for(let i=0;i<p.length;i+=9)if(!mesh.userData.renderSkip?.has(i/9)){g.positions.push(...p.slice(i,i+9));g.normals.push(...n.slice(i,i+9));}
  groups.set(key,g);mesh.visible=false;geo.dispose();if(geo!==original)original.dispose();
 }
 for(const g of groups.values()){
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(g.positions,3));geo.setAttribute('normal',new THREE.Float32BufferAttribute(g.normals,3));
  const mesh=new THREE.Mesh(geo,g.material);mesh.castShadow=true;mesh.receiveShadow=true;mesh.userData.piece=o.id;o.group.add(mesh);
 }
}
