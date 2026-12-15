import * as THREE from 'three';

const L=117,T=7.8,rad=Math.PI/180;
const innerAngle=(Math.atan2(T,L)+Math.acos((L-2*T)/2/Math.hypot(L,T)))/rad;
const innerX=(L-2*T)/4;
const innerY=T/2+(L*Math.sin(innerAngle*rad)+T*Math.cos(innerAngle*rad))/2+.1;
const roofAngle=69,roofOtherAngle=70;
const a=roofAngle*rad,b=roofOtherAngle*rad;
const roofHalfHeight=(L*Math.sin(a)+T*Math.cos(a))/2;
const roofOtherHalfHeight=(L*Math.sin(b)+T*Math.cos(b))/2;
// One end rests on the opposite side face, avoiding an unstable exact
// corner-to-corner ridge. Feet remain on the full unmodified lintel.
const roofDeltaX=(L*Math.cos(a)+T*Math.sin(a))/2+
  (T/2+Math.cos(b)*(L*Math.sin(a)-roofOtherHalfHeight))/Math.sin(b);
const roofFootSpan=roofDeltaX+(L*Math.cos(a)-T*Math.sin(a))/2+
  (L*Math.cos(b)-T*Math.sin(b))/2;
const roofX=roofFootSpan/2-(L*Math.cos(a)-T*Math.sin(a))/2;
const roofY=T/2+roofHalfHeight+.1;

function pick(s,id,hand){
 const p=s.objects[id].pixel;
 return {action:'pick',hand,x:p.x/960,y:p.y/720};
}
function place(s,id,base,offset,roll,hand,front=false){
 const current=s.objects[id],frame=s.objects[base];
 const frameQ=new THREE.Quaternion(...frame.quaternion);
 const target=new THREE.Vector3(...offset).applyQuaternion(frameQ).add(new THREE.Vector3(...frame.position));
 if(front)target.z=180;
 const targetQ=frameQ.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),roll*rad));
 const delta=new THREE.Euler().setFromQuaternion(targetQ.multiply(new THREE.Quaternion(...current.quaternion).invert()),'YXZ');
 const shift=target.sub(new THREE.Vector3(...current.position));
 return {action:'move',hand,right:shift.x,lift:shift.y,away:-shift.z,
   pitch:delta.x/rad,yaw:delta.y/rad,roll:delta.z/rad,duration:3};
}
function matchRoof(s,front=false){
 // The first hand keeps the left roof member in place while the free lintel
 // can shift below it. Match the held ridge, not a newly sampled lintel center.
 const anchor=s.objects.loose_0,current=s.objects.loose_3;
 const frameQ=new THREE.Quaternion(...anchor.quaternion).multiply(
   new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),-roofAngle*rad));
 const target=new THREE.Vector3(roofDeltaX,roofOtherHalfHeight-roofHalfHeight,0).applyQuaternion(frameQ).add(new THREE.Vector3(...anchor.position));
 if(front)target.z=180;
 const targetQ=frameQ.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),(180-roofOtherAngle)*rad));
 const delta=new THREE.Euler().setFromQuaternion(targetQ.multiply(new THREE.Quaternion(...current.quaternion).invert()),'YXZ');
 const shift=target.sub(new THREE.Vector3(...current.position));
 return {action:'move',hand:'right',right:shift.x,lift:shift.y,away:-shift.z,
   pitch:delta.x/rad,yaw:delta.y/rad,roll:delta.z/rad,duration:3};
}
function seatRoof(s,id,hand){
 const o=s.objects[id],rotation=new THREE.Quaternion(...o.quaternion);
 const extent=[[L,1,0,0],[T,0,1,0],[23.4,0,0,1]].reduce((sum,[size,x,y,z])=>
   sum+size/2*Math.abs(new THREE.Vector3(x,y,z).applyQuaternion(rotation).y),0);
 const gap=o.position[1]-extent-(s.objects.lintel.position[1]+T/2);
 return {action:'move',hand,lift:-gap-.3,duration:1};
}

export default {next(s,c){
 switch(c.step){
 case 1:return pick(s,'loose_1','left');
 case 2:return place(s,'loose_1','square_floor',[-innerX,innerY,0],180-innerAngle,'left',true);
 case 3:return place(s,'loose_1','square_floor',[-innerX,innerY,0],180-innerAngle,'left');
 case 4:return pick(s,'loose_2','right');
 case 5:return place(s,'loose_2','square_floor',[innerX,innerY,0],innerAngle,'right',true);
 case 6:return place(s,'loose_2','square_floor',[innerX,innerY,0],innerAngle,'right');
 case 7:return {action:'release',hand:'left'};
 case 8:return {action:'release',hand:'right'};
 case 9:return pick(s,'loose_0','left');
 case 10:return place(s,'loose_0','lintel',[-roofX,roofY,0],roofAngle,'left',true);
 case 11:return place(s,'loose_0','lintel',[-roofX,roofY,0],roofAngle,'left');
 case 12:return pick(s,'loose_3','right');
 case 13:return matchRoof(s,true);
 case 14:return matchRoof(s);
 case 15:return seatRoof(s,'loose_0','left');
 case 16:return seatRoof(s,'loose_3','right');
 case 17:return s.contacts.loose_0.includes('lintel')&&s.contacts.loose_3.includes('lintel')
   ?{action:'release',hand:'both'}:null;
 case 18:return {action:'wait',duration:3.2};
 default:return null;
 }
}};
