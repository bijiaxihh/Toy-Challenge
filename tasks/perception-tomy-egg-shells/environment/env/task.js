import {engine,THREE,vec,q,position,axis} from './engine.js';
import {circle,regular,plate,hull} from './geometry.js';
const ID='perception-tomy-egg-shells';
function dome(e,o,r,height,base=0,color){
 const rings=Array.from({length:9},(_,i)=>{const a=i*Math.PI/16;return{y:base+height*Math.sin(a),r:r*Math.cos(a)};});
 return hull(e,o,rings.flatMap(l=>circle(l.r,32).map(([x,z])=>[x,l.y,z])),color);
}
function shell(e,o){
 // Hollow egg cap: independent convex sectors with an open lower rim.
 const profiles=[[0,28,25.7],[13,27,24.7],[26,22,19.7],[36,12,9.7],[40,0,0]];
 for(let j=0;j<32;j++)for(let k=0;k<profiles.length-1;k++){
  const a=j*Math.PI/16,b=(j+1)*Math.PI/16;
  const pts=[profiles[k],profiles[k+1]].flatMap(([y,outer,inner])=>[a,b].flatMap(t=>[[outer*Math.cos(t),y,outer*Math.sin(t)],[inner*Math.cos(t),y,inner*Math.sin(t)]]));
  const solid=hull(e,o,pts,'#fff9ee');if(solid)solid.mesh.visible=false;
 }
 const pts=[],faces=[];
 for(const [y,outer,inner] of profiles)for(const r of [outer,inner])for(let j=0;j<32;j++){const a=j*Math.PI/16;pts.push([r*Math.cos(a),y,r*Math.sin(a)]);}
 for(let k=0;k<profiles.length-1;k++)for(let side=0;side<2;side++)for(let j=0;j<32;j++){
  const a=k*64+side*32+j,b=k*64+side*32+(j+1)%32,c=a+64,d=b+64;
  faces.push(...(side?[[a,b,c],[b,d,c]]:[[a,c,b],[b,c,d]]));
 }
 for(let j=0;j<32;j++){const b=(j+1)%32;faces.push([j,j+32,b],[b,j+32,b+32]);}
 e.surface(o,pts,faces);
}
function face(o,color,scale=1,y=18,z=25){
 const canvas=document.createElement('canvas');canvas.width=128;canvas.height=96;const c=canvas.getContext('2d');c.clearRect(0,0,128,96);c.strokeStyle=color;c.fillStyle=color;c.lineWidth=8;c.lineCap='round';
 for(const x of [39,89]){c.beginPath();c.ellipse(x,27,6,9,0,0,Math.PI*2);c.fill();}c.beginPath();c.arc(64,47,24,0,Math.PI);c.stroke();
 const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;
 const isCap=o.id.endsWith('shell'),pts=[],uvs=[],indices=[],rows=12,cols=16;
 for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
  const yy=y+(j/rows-.5)*28.5*scale;
  let r;
  if(isCap){const profile=[[0,28],[13,27],[26,22],[36,12],[40,0]],k=Math.min(3,Math.max(0,profile.findIndex((a,k)=>k<4&&yy>=a[0]&&yy<=profile[k+1][0])));const A=profile[k],B=profile[k+1];r=A[1]+(B[1]-A[1])*(yy-A[0])/(B[0]-A[0]);}
  else {const chick=scale<1,h=chick?29:48,rad=chick?20:27;r=rad*Math.sqrt(Math.max(0,1-((yy-12)/h)**2));}
  const angle=(i/cols-.5)*1.25*scale;r+=.16;pts.push(r*Math.sin(angle)/1000,yy/1000,r*Math.cos(angle)/1000);uvs.push(i/cols,j/rows);
  if(i<cols&&j<rows){const a=j*(cols+1)+i,b=a+1,C=a+cols+1,d=C+1;indices.push(a,b,C,b,d,C);}
 }
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));g.setIndex(indices);g.computeVertexNormals();
 const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,side:THREE.DoubleSide}));o.group.add(m);
}
export default {id:ID,canvas:[960,720],async create({canvas,seed}){
 const ids=['red-shell','yellow-shell','purple-shell'];
 const e=await engine(canvas,{physicsScale:1000,physicsStep:1/480,solverIterations:24,softCcdPrediction:3,translation:200,rotation:90,moveTime:1,catchup:.25,releaseTime:.8,stableTime:.5,normalizedPick:true,handForce:6,handTorque:.08,handFrequency:40,density:350,friction:.45,tableX:650,tableZ:520,cameraTarget:[0,35,35],distance:640,elevation:52,azimuth:8,pickable:ids});
 const tray=e.object('carton','#efcd27',[0,0,0],q(),true);e.box(tray,[242,12,158],[0,6,0]);for(const z of [-77,77])e.box(tray,[242,15,6],[0,18,z]);for(const x of [-118,118])e.box(tray,[6,15,158],[x,18,0]);
 e.box(tray,[240,8,150],[0,95,-105],q(72,0,0));
 const colors=['#d83437','#d9ae10','#8051a4'],cups=[],coords=[[-75,38],[0,38],[75,38]];
 for(let i=0;i<6;i++){
  const x=-75+(i%3)*75,z=i<3?38:-38,o=e.object('egg-'+i,'#fff8e9',[x,12,z],q(),true);
  e.cylinder(o,27,12,[0,6,0]);
  if(i<3){dome(e,o,20,29,12,colors[i]);face(o,'#fbefce',.6,29,18);cups.push(o);}
  else{dome(e,o,27,48,12);face(o,['#f18f24','#a4bd32','#d86aa2'][i-3],1,36,24);}
 }
 const slots=seed%2?[1,2,0]:[2,0,1];
 const caps=ids.map((id,i)=>{const o=e.object(id,'#fff9ee',[-110+slots[i]*110,1,155],q());shell(e,o);face(o,colors[i],1,17,26.4);return o;});
 const seated=(o,i)=>{const p=position(o),[x,z]=coords[i];return Math.hypot(p.x-x,p.z-z)<5.5&&Math.abs(p.y-24)<1.7&&axis(o,vec(0,1,0)).y>.98&&e.supports(cups[i],o);};
 e.goal=()=>e.empty()&&caps.every(seated)&&e.quiet(caps,3,.2);
 e.diagnostics=()=>({seed,order:ids,clearance:110,targets:Object.fromEntries(ids.map((id,i)=>[id,[coords[i][0],24,coords[i][1]]])),seated:caps.map(seated)});
 e.publicText=()=>null;e.simulate(.5);return e.interface;
}};
