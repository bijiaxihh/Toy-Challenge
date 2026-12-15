import {THREE,RAPIER,vec} from './engine.js';
import {separatingGap} from './chain-geometry.js';
import {convexParts} from './convex-parts.js';
const data=await(await fetch(new URL('./chain-apertures.json',import.meta.url))).json();
const eps=1e-6; // floating-point contact epsilon, millimetres, not an exit margin

export function aperture(o,id){
 o.apertures=data.apertures[id].flatMap(a=>{
  const contour=a.polygon.map(p=>new THREE.Vector2(...p));
  // Merge adjacent triangles only when their union is convex. This preserves
  // the same finite aperture while avoiding redundant internal boundaries.
  return convexParts(THREE.ShapeUtils.triangulateShape(contour,[]),contour).map(t=>
   RAPIER.ColliderDesc.convexHull(new Float32Array(a.z.flatMap(z=>t.flatMap(i=>[contour[i].x,contour[i].y,z])))).shape);
 });
}

// Reuse an exact-pose result, or first test a previously blocking material
// cell. Both are equivalent to the full predicate; moving apart always falls
// back to the complete search. This avoids repeating thousands of convex
// queries at every solver substep when a released chain remains interlinked.
const cached = new WeakMap();
function poseKey(a,b){
 return [a,b].flatMap(o=>{const p=o.body.translation(),q=o.body.rotation();return [p.x,p.y,p.z,q.x,q.y,q.z,q.w];});
}
export function separation(a,b,allBlockers=false){
 if(allBlockers)return computeSeparation(a,b,true);
 let partners=cached.get(a);if(!partners){partners=new WeakMap();cached.set(a,partners);}
 const prior=partners.get(b),key=poseKey(a,b);
 if(prior&&key.every((x,i)=>x===prior.key[i]))return prior.result;
 if(prior?.result.blockers.length){
  const old=prior.result.blockers[0],from=old.material===a.id?a:b,to=from===a?b:a;
  const c=from.colliders[old.cell],shape=to.apertures[old.apertureCell];
  const h=c.shape.contactShape(c.translation(),c.rotation(),shape,to.body.translation(),to.body.rotation(),0);
  if(h&&h.distance < -eps){
   const result={separated:false,blockers:[{...old,depthMm:-h.distance}]};
   partners.set(b,{key,result});return result;
  }
 }
 const result=computeSeparation(a,b,false);partners.set(b,{key,result});return result;
}
function computeSeparation(a,b,allBlockers=false){
 const blockers=[];
 if(separatingGap(a,b)>eps)return {separated:true,blockers};
 // A whole piece has left only when none of its finite material occupies the
 // other's natural C aperture, in either direction. The natural open mouth
 // closes the aperture volume, not a motion route or goal orientation.
 for(const [from,to]of [[a,b],[b,a]]){
  for(let i=0;i<from.colliders.length;i++){
   const c=from.colliders[i];
   for(let j=0;j<to.apertures.length;j++){
    const h=c.shape.contactShape(c.translation(),c.rotation(),to.apertures[j],to.body.translation(),to.body.rotation(),0);
    if(h&&h.distance < -eps){blockers.push({material:from.id,cell:i,aperture:to.id,apertureCell:j,depthMm:-h.distance});if(!allBlockers)return {separated:false,blockers};break;}
   }
  }
 }
 return {separated:blockers.length===0,blockers};
}
