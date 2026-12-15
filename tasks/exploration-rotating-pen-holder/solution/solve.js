// Engineering reference: private poses author ordinary public requests.
// It demonstrates feasibility, not image-only model skill or task difficulty.
import {THREE} from '../env/engine.js';
function pick(s,id,hand='right'){
 const p=s.objects[id].pixel;if(!p)throw Error('No visible surface: '+id);
 return {action:'pick',hand,x:p.x/960,y:p.y/720};
}
export default {next(s,c){
 const n=c.decision??c.step;
 if(n===1||n===15)return pick(s,'ruler');
 if(n===2)return {action:'move',away:136};
 if([3,9,13,17].includes(n))return {action:'release',hand:'right'};
 if(n===4)return pick(s,'holder','left');
 if(n===5)return {action:'rotate',hand:'left',yaw:160,duration:4};
 if(n===6)return {action:'look',horizontal:-32,vertical:-12,zoom:80};
 if(n===7)return pick(s,'liner');
 if(n===8)return {action:'rotate',hand:'right',yaw:-s.angles.relative};
 if(n===10)return {action:'look',vertical:60,zoom:160};
 if(n===11)return pick(s,'core');
 // A small ordinary lift unloads floor contact before turning the sleeve.
 if(n===12)return {action:'move',hand:'right',lift:.5,yaw:-s.angles.coreRelative};
 if(n===14)return {action:'look',horizontal:192,vertical:-48,zoom:-240};
 if(n===16){
  const holder=s.objects.holder,ruler=s.objects.ruler;
  const target=new THREE.Vector3(0,23,6).applyQuaternion(new THREE.Quaternion().fromArray(holder.quaternion)).add(new THREE.Vector3(...holder.position));
  return {action:'move',hand:'right',right:target.x-ruler.position[0],lift:target.y-ruler.position[1],away:ruler.position[2]-target.z};
 }
 if(n===18)return {action:'release',hand:'left'};
 return null;
}};
