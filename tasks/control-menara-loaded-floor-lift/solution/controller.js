import * as THREE from 'three';
export function moveTo(s,piece,target,angles=[0,0,0],hand='right'){
 const o=s.objects[piece],grip=s.grips[hand],current=new THREE.Quaternion(...grip.quaternion);
 const to=new THREE.Quaternion().setFromEuler(new THREE.Euler(...angles.map(x=>x*Math.PI/180),'YXZ'));
 // The engine already moves the anchor when it rotates about the body origin.
 // Translation therefore uses the currently held orientation, not the new one.
 const anchor=new THREE.Vector3(...grip.anchor).applyQuaternion(current).add(new THREE.Vector3(...target));
 const e=new THREE.Euler().setFromQuaternion(to.clone().multiply(current.invert()),'YXZ');
 const [x,y,z]=anchor.toArray().map((v,i)=>v-grip.target[i]);
 return {action:'move',hand,right:x,lift:y,away:-z,pitch:e.x*180/Math.PI,yaw:e.y*180/Math.PI,roll:e.z*180/Math.PI};
}
export function pick(s,piece,hand='right'){const p=s.objects[piece].pixel;return {action:'pick',x:p.x/960,y:p.y/720,hand};}
