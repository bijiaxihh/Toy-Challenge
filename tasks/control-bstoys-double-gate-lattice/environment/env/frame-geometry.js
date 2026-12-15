import {engine,vec,q,position,axis,localPoint,localOf,THREE} from './engine.js';
import {polygonMoments} from './convex-parts.js';
// The official nesting photograph shows a real gap between L and M. Nominal
// 9 mm borders give a 72 mm opening for a 70 mm frame, instead of zero clearance.
export const BAR=9;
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

export function addFrame(e,o,size){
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

