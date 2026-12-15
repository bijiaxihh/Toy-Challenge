// Engineering oracle for the one-pass precursor. Every effect goes through
// public actions; IDs/poses are used only to construct visible picks and moves.
import {Quaternion,Euler} from 'three';
const qx=a=>({x:Math.sin(a/2),y:0,z:0,w:Math.cos(a/2)});
const qz=a=>({x:0,y:0,z:Math.sin(a/2),w:Math.cos(a/2)});
const front=qz(-Math.PI/2),disk=qz(Math.PI/2),upright=qx(-Math.PI/2);
const moves=[
 ['grab','left','bead-front'],
 ['move','left',[-.335,1.85,.08],front],
 ['grab','right','disk-front'],
 ['move','right',[.02,1.88,.8],disk],
 ['move','right',[.02,1.88,-.8]],
 ['release','right'],['grab','right','ring'],
 ['move','right',[-.095,1.5,.055]],['move','right',[-.095,2.3,.055]],
 ['move','right',[0,2.73,0],upright],['move','right',[0,2.73,-.8],upright],
 ['move','right',[0,1.88,-.8],front],['move','right',[0,1.88,.8]],
 ['move','left',[-.335,1.85,.8]],['move','right',[-.8,1.85,.8]],
 ['release','right']
];
let index=0,attempt=0;
function quaternion(q){return new Quaternion(q.x,q.y,q.z,q.w);}
export default {next(s,c){
 if(c.attempt!==attempt||c.step===1){index=0;attempt=c.attempt;}
 if(Object.values(s.pending).some(Boolean))return{action:'wait'};
 const op=moves[index];if(!op)return null;
 const [action,hand,value,rotation]=op;
 if(action==='grab'){
  const point=s.targets[value]?.pick;
  if(!point)return{action:'look',horizontal:45};
  index++;return{action,hand,x:point.x,y:point.y};
 }
 index++;
 if(action==='release')return{action,hand};
 const target=s.handTargets[hand],a={action,hand,duration:.25};
 for(let i=0;i<3;i++)a[['dx','dy','dz'][i]]=100*(value[i]-target.position[['x','y','z'][i]]);
 if(rotation){const delta=quaternion(rotation).multiply(quaternion(target.rotation).invert());const e=new Euler().setFromQuaternion(delta,'ZYX');a.rx=e.x*180/Math.PI;a.ry=e.y*180/Math.PI;a.rz=e.z*180/Math.PI;}
 return a;
}};
