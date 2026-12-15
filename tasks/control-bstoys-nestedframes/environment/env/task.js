import {engine,vec,q,position,axis,localPoint,localOf,THREE} from './engine.js';
import {polygonMoments} from './convex-parts.js';
const SIZES={largeBlue:{outer:90,depth:9},largeGreen:{outer:90,depth:9},mediumYellow:{outer:70,depth:20},mediumPurple:{outer:70,depth:20},smallYellow:{outer:50,depth:25},smallBlue:{outer:50,depth:25}};
const COLORS={largeBlue:'#1697bd',largeGreen:'#a1bd37',mediumYellow:'#f3c443',mediumPurple:'#91437f',smallYellow:'#f3c443',smallBlue:'#1697bd'};
// The official nesting photograph shows a real gap between L and M. Nominal
// 9 mm borders give a 72 mm opening for a 70 mm frame, instead of zero clearance.
const BAR=9;
function roundedSquare(size,radius){
 const h=size/2,points=[];
 for(let corner=0;corner<4;corner++){
  const a=corner*Math.PI/2,cx=(corner===0||corner===3?1:-1)*(h-radius),cy=(corner<2?1:-1)*(h-radius);
  for(let k=0;k<=4;k++){
   const t=a+k*Math.PI/8;
   points.push([cx+radius*Math.cos(t),cy+radius*Math.sin(t)]);
  }
 }
 return points;
}

function addFrame(e,o,size){
 const outside=roundedSquare(size.outer,1.5),inside=roundedSquare(size.outer-2*BAR,2);
 const h=size.outer/2,r=1.5,ri=2;
 function prism(poly){
  const n=poly.length,points=[-size.depth/2,size.depth/2].flatMap(z=>poly.map(([x,y])=>[x,y,z])),faces=[];
  for(let i=1;i<n-1;i++)faces.push([0,i+1,i],[n,n+i,n+i+1]);
  for(let i=0;i<n;i++){const j=(i+1)%n;faces.push([i,j,j+n],[i,j+n,i+n]);}
  e.convex(o,points,faces).visible=false;
 }
 // Axis-aligned rectangular rails give Rapier exact flat contact faces. Small
 // corner solids complete the same rounded outline. Rail overlaps are excluded
 // from the mass: exact uniform union moments are assigned below.
 // Long almost-box convex trapezoids gave unstable EPA contact normals.
 for(const sign of [-1,1]){
  e.box(o,[size.outer-2*r,BAR,size.depth],[0,sign*(h-BAR/2),0]).visible=false;
  e.box(o,[BAR,size.outer-2*r,size.depth],[sign*(h-BAR/2),0,0]).visible=false;
 }
 for(const sx of [-1,1])for(const sy of [-1,1]){
  const outerArc=Array.from({length:5},(_,i)=>[sx*(h-r+r*Math.cos(i*Math.PI/8)),sy*(h-r+r*Math.sin(i*Math.PI/8))]);
  prism([[sx*(h-r),sy*(h-r)],...outerArc]);
  const innerArc=Array.from({length:5},(_,i)=>[sx*(h-BAR-ri+ri*Math.cos(i*Math.PI/8)),sy*(h-BAR-ri+ri*Math.sin(i*Math.PI/8))]);
  for(let i=0;i<4;i++)prism([[sx*(h-BAR),sy*(h-BAR)],innerArc[i],innerArc[i+1]]);
 }
 const outer=polygonMoments(outside.map(p=>new THREE.Vector2(...p))),inner=polygonMoments(inside.map(p=>new THREE.Vector2(...p)));
 const area=outer.area-inner.area,mass=area*size.depth*600/1e9;
 const xx=(outer.area*outer.xx-inner.area*inner.xx)/area,yy=(outer.area*outer.yy-inner.area*inner.yy)/area;
 for(const collider of o.colliders)collider.setDensity(0);
 o.body.recomputeMassPropertiesFromColliders();
 o.body.setAdditionalMassProperties(mass,vec(),vec(mass*(yy+size.depth**2/12),mass*(xx+size.depth**2/12),mass*(xx+yy)),q(),true);
 o.body.recomputeMassPropertiesFromColliders();
 const shape=new THREE.Shape(outside.map(([x,y])=>new THREE.Vector2(x/1000,y/1000)));
 shape.holes.push(new THREE.Path(inside.slice().reverse().map(([x,y])=>new THREE.Vector2(x/1000,y/1000))));
 const geometry=new THREE.ExtrudeGeometry(shape,{depth:size.depth/1000,bevelEnabled:false,steps:1});
 geometry.translate(0,0,-size.depth/2000);
 const mesh=new THREE.Mesh(geometry,o.material);mesh.castShadow=true;mesh.receiveShadow=true;mesh.userData.piece=o.id;o.group.add(mesh);
 return geometry;
}

function printedCard(e){
 const o=e.object('pattern-card','#fffdf8',[-215,.2,-170],q(),true);e.box(o,[112,.4,140]);
 const c=document.createElement('canvas');c.width=640;c.height=800;const ctx=c.getContext('2d');
 ctx.fillStyle='#fffdf8';ctx.fillRect(0,0,640,800);ctx.strokeStyle='#dedad3';ctx.lineWidth=2;ctx.strokeRect(18,18,604,764);
 const frame=(id,x,y)=>{const size=SIZES[id].outer*2,px=320+x*2,py=640-y*2;ctx.fillStyle=COLORS[id];ctx.fillRect(px-size/2,py-size/2,size,size);ctx.fillStyle='#fffdf8';ctx.fillRect(px-size/2+18,py-size/2+18,size-36,size-36);};
 frame('largeBlue',-45,45);frame('largeGreen',45,45);frame('smallYellow',-55,34);frame('mediumPurple',45,44);frame('mediumYellow',-35,125);frame('smallBlue',25,115);
 ctx.fillStyle='#292623';ctx.fillRect(110,640,420,9);
 const texture=new THREE.CanvasTexture(c);texture.colorSpace=THREE.SRGBColorSpace;const material=new THREE.MeshStandardMaterial({map:texture,roughness:1});
 const mesh=new THREE.Mesh(new THREE.PlaneGeometry(.112,.14),material);mesh.rotation.x=-Math.PI/2;mesh.position.y=.00025;mesh.userData.piece=o.id;o.group.add(mesh);
 return {object:o,texture,material,geometry:mesh.geometry};
}
export default {
 id:'spatial-align-bstoys-nestedframes',canvas:[960,720],
 async create({canvas,seed}){
  const e=await engine(canvas,{physicsScale:1000,contactFrequency:800,solverIterations:48,physicsStep:1/1920,softCcdPrediction:5,maxPenetrationMm:.7,
   translation:100,rotation:120,moveTime:.65,catchup:.5,releaseTime:.5,stableTime:1,normalizedPick:true,
   handForce:5,handTorque:.03,density:600,friction:.5,tableX:600,tableZ:500,cameraTarget:[0,65,0],distance:630,elevation:38,azimuth:10,pickable:Object.keys(SIZES)});
  const card=printedCard(e),geometries=[];
  const starts=[['largeBlue',-160,-65,-20],['largeGreen',155,-65,25],['smallYellow',-160,110,15],['mediumPurple',155,110,-15],['mediumYellow',-55,155,-35],['smallBlue',60,155,40]];
  const frames=Object.fromEntries(starts.map(([id,x,z,yaw])=>{const o=e.object(id,COLORS[id],[x,SIZES[id].outer/2+.08,z],q(0,yaw+(seed%5-2)*2,0));geometries.push(addFrame(e,o,SIZES[id]));return [id,o];}));
  const all=Object.values(frames),lb=frames.largeBlue,lg=frames.largeGreen;
  function support(lower,upper){
   // Inside a hollow frame the supported object's COM can be below the
   // supporting frame's COM. Use the real upward contact, not COM ordering.
   for(const a of lower.colliders)for(const b of upper.colliders){
    let yes=false;e.world.contactPair(a,b,(m,flipped)=>{if(m.normal().y*(flipped?-1:1)<.5)return;for(let i=0;i<m.numSolverContacts();i++)if(m.solverContactDist(i)<=e.physical(.1)&&m.solverContactDist(i)>=e.physical(-.08))yes=true;});
    if(yes)return true;const p=a.contactCollider(b,e.physical(.1));if(p&&p.distance>=e.physical(-.08)&&p.distance<=e.physical(.1)&&p.normal1.y>.5)return true;
   }return false;
  }
  function relations(){
   const delta=position(lg).sub(position(lb)),across=delta.clone();across.y=0;across.normalize();const normal=vec(0,1,0).cross(across).normalize();
   const upright=all.every(o=>Math.abs(axis(o,vec(0,0,1)).y)<.16&&Math.max(Math.abs(axis(o,vec(1,0,0)).y),Math.abs(axis(o,vec(0,1,0)).y))>.98);
   const parallel=all.every(o=>Math.abs(axis(o,vec(0,0,1)).dot(normal))>.97);
   const nesting=(outer,inner)=>{const a=SIZES[outer.id],b=SIZES[inner.id],d=position(inner).sub(position(outer));return Math.abs(d.dot(across))<=(a.outer-2*BAR-b.outer)/2+.25&&Math.abs(d.y)<=(a.outer-2*BAR-b.outer)/2+.25&&Math.abs(d.dot(normal))<(a.depth+b.depth)/2-3&&support(outer,inner);};
   const top=(lower,upper)=>support(lower,upper)&&position(upper).y>position(lower).y+SIZES[lower.id].outer/2;
   const bases=[lb,lg].every(o=>support(e.table,o)||support(card.object,o));
   const topsMeet=position(frames.smallBlue).sub(position(frames.mediumYellow));
   return {upright,parallel,bases,adjacent:Math.abs(delta.length()-90)<5,nestedYellow:nesting(lb,frames.smallYellow),nestedPurple:nesting(lg,frames.mediumPurple),topYellow:top(lb,frames.mediumYellow),topBlue:top(lg,frames.smallBlue),upperAdjacency:Math.abs(topsMeet.dot(across)-60)<6&&Math.abs(topsMeet.dot(normal))<8};
  }
  e.goal=()=>e.empty()&&Object.values(relations()).every(Boolean)&&e.quiet(all,2,.08);
  e.publicText=()=>e.empty()?'Both hands are empty. Build the complete upright pattern on the card.':'A wooden frame is held.';
  e.diagnostics=()=>({seed,relations:relations(),sizes:SIZES});e.simulate(.6);
  const destroy=e.interface.destroy;e.interface.destroy=()=>{card.texture.dispose();card.material.dispose();card.geometry.dispose();geometries.forEach(g=>g.dispose());destroy();};return e.interface;
 }
};
