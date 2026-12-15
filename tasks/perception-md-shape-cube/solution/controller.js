import * as THREE from 'three';
export function moveTo(s,piece,target,angles=[0,0,0],hand='right'){
 const o=s.objects[piece],current=new THREE.Quaternion(...o.quaternion);
 const to=new THREE.Quaternion().setFromEuler(new THREE.Euler(...angles.map(x=>x*Math.PI/180),'YXZ'));
 const e=new THREE.Euler().setFromQuaternion(to.multiply(current.invert()),'YXZ');
 const [x,y,z]=target.map((v,i)=>v-o.position[i]);
 return {action:'move',hand,right:x,lift:y,away:-z,pitch:e.x*180/Math.PI,yaw:e.y*180/Math.PI,roll:e.z*180/Math.PI};
}
export function pick(s,piece,hand='right'){const p=s.objects[piece].pixel;return {action:'pick',x:p.x/960,y:p.y/720,hand};}
