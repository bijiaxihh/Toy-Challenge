import * as THREE from 'three';
import {pick} from './controller.js';
const v=a=>new THREE.Vector3(...a),quat=a=>new THREE.Quaternion(...a);
function world(s,id,p){return v(p).applyQuaternion(quat(s.objects[id].quaternion)).add(v(s.objects[id].position));}
function move(s,id,target,orientation,hand='right'){
 const o=s.objects[id],r=new THREE.Euler().setFromQuaternion(orientation.clone().multiply(quat(o.quaternion).invert()),'YXZ'),d=target.clone().sub(v(o.position));
 return {action:'move',hand,right:d.x,lift:d.y,away:-d.z,pitch:r.x*180/Math.PI,yaw:r.y*180/Math.PI,roll:r.z*180/Math.PI};
}
function hardware(s){return quat(s.objects.box.quaternion).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),Math.PI/2));}
function second(s,x){
 // The selected free strip hole and the matching wall hole are both exposed
 // after the ordinary inside look. Use their visible common passage, not seed.
 const b=world(s,'box',[62,33,26]),p=world(s,'strip',[-52,0,0]),m=b.add(p).multiplyScalar(.5);
 const d=new THREE.Vector3(1,0,0).applyQuaternion(quat(s.objects.box.quaternion)),o=v(s.objects.box.position);
 return m.addScaledVector(d,x-m.clone().sub(o).dot(d));
}
function entrance(s){return world(s,'screw2',[0,0,-22]);}
export default {next(s,c){
 const n=c.step,orientation=hardware(s);
 if(n===1)return {action:'look',horizontal:-80-s.view.horizontal,vertical:42-s.view.vertical};
 // A lightly tightened ordinary joint may also be adjusted directly by hand.
 // Inspect the hidden relation, then turn the actual strip against contact.
 if(n===2)return pick(s,'strip','right');
 if(n===3)return move(s,'strip',world(s,'box',[56,33,-26]),orientation,'right');
 if(n===4)return {action:'release',hand:'right'};
 if(n===5)return pick(s,'screw2','left');
 if(n===6)return move(s,'screw2',second(s,110),orientation,'left');
 if(n===7)return move(s,'screw2',second(s,46.03),orientation,'left');
 if(n===8)return pick(s,'nut2','right');
 if(n>=9&&n<=10){
  const q=quat(s.objects.screw2.quaternion),d=new THREE.Vector3(0,0,1).applyQuaternion(q),p=entrance(s);
  if(n===9)p.addScaledVector(d,-5);
  return move(s,'nut2',p,q,'right');
 }
 if(n===11)return {action:'rotate',pitch:2400,hand:'right'};
 if(n===12)return {action:'release',hand:'right'};
 if(n===13)return {action:'release',hand:'left'};
 // The framework settles the released assembly without adding agent actions.
 return null;
}};
