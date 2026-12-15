import * as THREE from 'three';
const plans=[['look'],...['pick','lift','above','insert','release'].map(a=>[a,'white7','right']),...['pick','lift','above','insert'].map(a=>[a,'white8','right']),...['pick','lift','above','insert','release'].map(a=>[a,'white2','left']),['close','white8','right'],['release','white8','right'],['wait']];
export default {next(s,c){
 const p=plans[c.step-1];if(!p)return null;
 if(p[0]==='look')return {action:'look',horizontal:145,vertical:20};
 if(p[0]==='release')return {action:'release',hand:p[2]};
 if(p[0]==='wait')return {action:'wait',duration:2};
 const id=p[1],o=s.objects[id],goal=s.goalPoses[id],hand=p[2];
 if(p[0]==='pick')return {action:'pick',x:o.pixel.x/960,y:o.pixel.y/720,hand};
 const point=new THREE.Vector3(...o.position),target=new THREE.Vector3(...goal.position),cup=new THREE.Quaternion(...goal.quaternion);
 // Keep the last side piece lightly out while the other hand lowers the plate.
 // Both are freely held rigid bodies; releasing the side closes the natural fit.
 if(id==='white8')target.add(new THREE.Vector3(0,0,p[0]==='close'?-4:1).applyQuaternion(cup));
 if(id==='white2')target.add(new THREE.Vector3(.2,.2,.2).applyQuaternion(cup));
 if(p[0]==='lift')target.set(point.x,190,point.z);
 if(p[0]==='above'){if(id==='white2')target.add(new THREE.Vector3(0,110,0).applyQuaternion(cup));else target.y=190;}
 const wanted=p[0]==='lift'?new THREE.Quaternion(...o.quaternion):new THREE.Quaternion(...goal.quaternion);
 const turn=wanted.multiply(new THREE.Quaternion(...o.quaternion).invert());
 const angles=new THREE.Euler().setFromQuaternion(turn,'YXZ');
 return {action:'move',right:target.x-point.x,lift:target.y-point.y,away:point.z-target.z,pitch:angles.x*180/Math.PI,yaw:angles.y*180/Math.PI,roll:angles.z*180/Math.PI,duration:p[0]==='insert'?2:1.4,hand};
}};
