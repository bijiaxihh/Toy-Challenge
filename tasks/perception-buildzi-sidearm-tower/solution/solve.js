import * as THREE from 'three';
const plan=[
 ['pick','cyan_X'],['move','cyan_X',[38,345,0]],['move','cyan_X',[38,261,0]],['release'],
 ['pick','blue_F'],['move','blue_F',[13,390,0]],['move','blue_F',[13,306,0]],['release'],
 ['pick','yellow_L'],['move','yellow_L',[190,150,150]],['move','yellow_L',[83,42,-70]],['move','yellow_L',[83,42,0]],['release'],
 ['pick','purple_T'],['move','purple_T',[113,210,0]],['move','purple_T',[113,119,0]],['release'],['wait']
];
export default {next(s,c){
 const p=plan[c.step-1];if(!p)return null;
 if(p[0]==='pick'){const v=s.objects[p[1]].pixel;return{action:'pick',x:v.x/960,y:v.y/720};}
 if(p[0]==='release')return{action:'release'};
 if(p[0]==='wait')return{action:'wait',duration:5};
 const o=s.objects[p[1]],d=new THREE.Euler().setFromQuaternion(new THREE.Quaternion(...o.quaternion).invert(),'YXZ');
 return{action:'move',right:p[2][0]-o.position[0],lift:p[2][1]-o.position[1],away:o.position[2]-p[2][2],
  pitch:d.x*180/Math.PI,yaw:d.y*180/Math.PI,roll:d.z*180/Math.PI,duration:3};
}};
