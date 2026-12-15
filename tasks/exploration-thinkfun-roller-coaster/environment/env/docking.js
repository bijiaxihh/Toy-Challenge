import * as THREE from './vendor/three.module.js';

// Authored local magnetic guidance, not manufacturer dimensions. Completion
// still uses the actual narrow fitting predicates in task.js.
export const CAPTURE_DISTANCE=5, CAPTURE_ANGLE=4*Math.PI/180;
const up=new THREE.Vector3(0,1,0);

export function correction(root, moving, target, square=false){
 const distance=moving.p.distanceTo(target.p);
 if(distance>CAPTURE_DISTANCE)return null;
 let orientation=target.q.clone(),angle=moving.q.angleTo(orientation);
 if(square)for(let turn=1;turn<4;turn++){
  const q=target.q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(up,turn*Math.PI/2));
  const a=moving.q.angleTo(q);if(a<angle){orientation=q;angle=a;}
 }
 if(angle>CAPTURE_ANGLE)return null;
 const rotation=orientation.multiply(moving.q.clone().invert());
 return {p:root.p.clone().sub(moving.p).applyQuaternion(rotation).add(target.p),
  q:rotation.clone().multiply(root.q),distance,angle,
  source:moving.p.clone(),target:target.p.clone(),up:up.clone().applyQuaternion(target.q)};
}

export function unambiguous(candidates){
 if(!candidates.length)return null;
 // Multiple nearby ports may constrain the same seated pose. Do not choose
 // between incompatible constructions using an intended route or hidden ID.
 const sorted=[...candidates].sort((a,b)=>(a.distance/CAPTURE_DISTANCE+a.angle/CAPTURE_ANGLE)-(b.distance/CAPTURE_DISTANCE+b.angle/CAPTURE_ANGLE));
 const best=sorted[0];
 if(sorted.some(c=>c.p.distanceTo(best.p)>.4||c.q.angleTo(best.q)>.5*Math.PI/180))return null;
 return best;
}
