import * as T from 'three';
let attempt=-1,index=0,center=null,normal=null,targetQuaternion=null;
const v=a=>new T.Vector3(...a),quat=a=>new T.Quaternion(...a);
function pick(s,id,hand){const p=s.objects[id].pixel;return {action:'pick',hand,x:p.x/960,y:p.y/720};}
function pose(s,id,target,q,hand){const o=s.objects[id],d=target.clone().sub(v(o.position)),a={action:'move',hand,right:d.x,lift:d.y,away:-d.z};if(q){const e=new T.Euler().setFromQuaternion(q.clone().multiply(quat(o.quaternion).invert()),'YXZ');Object.assign(a,{pitch:T.MathUtils.radToDeg(e.x),yaw:T.MathUtils.radToDeg(e.y),roll:T.MathUtils.radToDeg(e.z)});}return a;}
export default {next(s,context){if(s.phase!=='active')return null;if(context.attempt!==attempt){attempt=context.attempt;index=0;center=normal=targetQuaternion=null;}const i=index++;
 if(i===0)return {action:'look',horizontal:95,vertical:38,zoom:70};
 if(i===1)return pick(s,'repair-bolt','left');if(i===2)return pick(s,'repair-nut','right');
 if(i===3)return {action:'rotate',hand:'right',spin:-1440};if(i===4)return {action:'release',hand:'right'};
 if(i===5)return pick(s,'far-rail','right');if(i===6)return {action:'move',hand:'left',away:-40};if(i===7)return {action:'release',hand:'left'};
 if(i===8)return pick(s,'rear-axle','left');
 if(i===9){const q=quat(s.objects['near-frame'].quaternion),f=new T.Vector3(1,0,0).applyQuaternion(q);f.y=0;f.normalize();normal=new T.Vector3(0,0,1).applyQuaternion(q);normal.y=0;normal.normalize();center=v(s.objects['far-rail'].position).addScaledVector(normal,35).addScaledVector(f,60);center.y=24;targetQuaternion=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),Math.atan2(normal.x,normal.z));return pose(s,'rear-axle',center.clone().addScaledVector(normal,50),targetQuaternion,'left');}
 if(i===10)return pose(s,'far-rail',v(s.objects['far-rail'].position),quat(s.objects['near-frame'].quaternion),'right');
 if(i===11)return pose(s,'rear-axle',center,targetQuaternion,'left');if(i===12)return {action:'release',hand:'right'};
 if(i===13)return pick(s,'loose-wheel','right');if(i===14)return pose(s,'loose-wheel',center.clone().addScaledVector(normal,-88),targetQuaternion,'right');if(i===15)return pose(s,'loose-wheel',center.clone().addScaledVector(normal,-70),targetQuaternion,'right');
 if(i===16)return {action:'release',hand:'right'};if(i===17)return {action:'release',hand:'left'};
 if(i===18){const p=s.objects['rear-axle'].pixel;return {action:'push',x:p.x/960,y:p.y/720,right:.04};}return null;
}};
