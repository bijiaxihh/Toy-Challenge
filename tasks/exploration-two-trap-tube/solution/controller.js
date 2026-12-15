import * as THREE from 'three';
export function move(s,id,p,orient,hand='right'){
 const o=s.objects[id],v=new THREE.Vector3(...p).sub(new THREE.Vector3(...o.position));
 const a={action:'move',hand,right:v.x,lift:v.y,away:-v.z};
 if(orient){const old=new THREE.Quaternion(...o.quaternion),axis=new THREE.Vector3(0,1,0).applyQuaternion(old);let d;
  if(Array.isArray(orient))d=new THREE.Quaternion().setFromUnitVectors(axis,new THREE.Vector3(...orient).normalize());
  else if(orient==='flip'){const yaw=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),Math.PI);axis.applyQuaternion(yaw);d=new THREE.Quaternion().setFromUnitVectors(axis,new THREE.Vector3(1,0,0)).multiply(yaw);}
  else d=new THREE.Quaternion().setFromUnitVectors(axis,new THREE.Vector3(-1,0,0));
  const r=new THREE.Euler().setFromQuaternion(d,'YXZ');Object.assign(a,{pitch:r.x*180/Math.PI,yaw:r.y*180/Math.PI,roll:r.z*180/Math.PI});
 }return a;
}
export function pick(s,id,hand='right'){
 const p=id==='rod'?s.rodEnds.reduce((a,b)=>a.position[0]>b.position[0]?a:b).pixel:s.objects[id].pixel;
 return {action:'pick',hand,x:p.x/960,y:p.y/720};
}
