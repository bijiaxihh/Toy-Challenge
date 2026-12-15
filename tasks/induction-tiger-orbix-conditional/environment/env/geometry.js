import * as THREE from './vendor/three.module.js';
import {NORMALS} from './rules.js';
export {THREE};export const W=900,H=760,RADIUS=1.6;
export const LENSES=NORMALS.map((n,id)=>{const normal=new THREE.Vector3(...n),q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,0,1),normal);return{id,normal,q};});
export const CYLINDERS=LENSES.flatMap(l=>[
 {id:l.id,part:'bezel',center:l.normal.clone().multiplyScalar(1.61),normal:l.normal,radius:.68,halfHeight:.03},
 {id:l.id,part:'lens',center:l.normal.clone().multiplyScalar(1.641),normal:l.normal,radius:.615,halfHeight:.003}
]);
export const DOTS=LENSES.flatMap(l=>Array.from({length:18},(_,j)=>{const a=j*2.4,r=.5*Math.sqrt((j+1)/18);return{id:l.id,center:new THREE.Vector3(r*Math.cos(a),r*Math.sin(a),.006).applyQuaternion(l.q).addScaledVector(l.normal,1.644),radius:.027};}));
export function surfaceClearance(pos,q){
 let low=pos.z-RADIUS;
 for(const d of CYLINDERS){const nz=d.normal.clone().applyQuaternion(q).z,z=d.center.clone().applyQuaternion(q).z+pos.z;low=Math.min(low,z-d.halfHeight*Math.abs(nz)-d.radius*Math.sqrt(Math.max(0,1-nz*nz)));}
 for(const d of DOTS)low=Math.min(low,d.center.clone().applyQuaternion(q).z+pos.z-d.radius);
 return low;
}
export const REST=-surfaceClearance(new THREE.Vector3(),new THREE.Quaternion())+.003;
export function fingerCenters(grip){if(!grip)return[];const n=new THREE.Vector3(...grip.normal);return[n.clone().multiplyScalar(1.85),n.clone().multiplyScalar(-1.85)];}
