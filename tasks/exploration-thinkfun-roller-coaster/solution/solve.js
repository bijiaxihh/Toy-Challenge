import * as THREE from '../env/vendor/three.module.js';
const degrees=Math.atan2(60,165)*180/Math.PI;
function plan(s){
 const h=s.required,a=[{action:'look',azimuth:130,elevation:32}];
 a.push({pick:'support-unit-0',lift:200,group:true},{action:'place',x:50,y:5.5,z:30});
 a.push({pick:'support-unit-'+(h/20-1),lift:200},{action:'place',x:50,y:5.5+20*(h/20-1),z:30});
 a.push({pick:'hill-support-0',lift:200,group:true},{action:'place',x:80,y:5.5,z:240});
 a.push({pick:'finish-post',lift:200},{action:'place',x:80,y:(h+12)/2-4.5,z:480});
 a.push({pick:'curve',lift:220},{action:'move',x:50,y:h+100,z:30},{action:'place',x:50,y:h,z:30});
 a.push({pick:'hill',lift:220},{action:'place',x:80,y:h,z:240});
 a.push({pick:'downstream',lift:220},{action:'place',x:80,y:h,z:240});
 const x=-120;
 a.push({pick:'car',lift:220},{action:'move',x:-210,y:h+60*(210-15)/165+7,z:0,roll:-degrees},{action:'place',x,y:h+60*(-x-15)/165+7,z:0,roll:-degrees});
 return a;
}
export default{next(s,c){const a=plan(s)[c.step-1];if(!a)return null;if(a.pick){const p=s.pick[a.pick];if(!p)throw Error(`No exposed grip point for ${a.pick}`);return{action:'grasp',...p,lift:a.lift,...(a.group?{group:true}:{})};}if(a.action==='move'||a.action==='place'){
 const held=s.parts[s.held],p=held.position,q=new THREE.Quaternion().fromArray(held.quaternion);
 const target=new THREE.Quaternion().setFromEuler(new THREE.Euler((a.pitch??0)*Math.PI/180,(a.yaw??0)*Math.PI/180,(a.roll??0)*Math.PI/180,'YXZ'));
 const local=new THREE.Vector3().fromArray(s.gripLocal),fromGrip=local.clone().applyQuaternion(q).add(new THREE.Vector3(...p)),toGrip=local.clone().applyQuaternion(target).add(new THREE.Vector3(a.x,a.y,a.z)),delta=toGrip.sub(fromGrip);
 const e=new THREE.Euler().setFromQuaternion(target.multiply(q.invert()),'YXZ');
 return{action:a.action,right:delta.x,lift:delta.y,away:-delta.z,pitch:e.x*180/Math.PI,yaw:e.y*180/Math.PI,roll:e.z*180/Math.PI};
 }return a;}};
