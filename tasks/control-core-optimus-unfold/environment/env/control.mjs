import {clone,jointInfo,manipulate,sweep} from './model.mjs';
export const JOINTS=jointInfo();
export const moveLimit=id=>JOINTS[id]?.type==='slide'?15:180;
export function validateMove(id,axis,delta){
 if(!JOINTS[id]||!['x','y','z'].includes(axis)||!Number.isFinite(delta)||Math.abs(delta)<.001||Math.abs(delta)>moveLimit(id))return false;
 return JOINTS[id].type==='ball'||JOINTS[id].axis===axis;
}
export function splitDelta(delta){const chunks=[];let remaining=delta;while(Math.abs(remaining)>1e-9){const d=Math.sign(remaining)*Math.min(15,Math.abs(remaining));chunks.push(d);remaining-=d;}return chunks;}
// Each chunk follows the original signed local-axis command and original
// collision sweep. In particular, no 180-degree quaternion interpolation is
// allowed to choose the opposite rotation path.
export function* motion(pose,id,axis,delta){
 if(!validateMove(id,axis,delta))throw new Error('Invalid joint motion');
 let p=clone(pose);
 for(const part of splitDelta(delta)){
  const start=clone(p),next=manipulate(start,id,axis,part),result=sweep(start,next.pose);
  p=clone(result.pose);yield {...result,start,pose:p,delta:part};
  if(!result.clear)return;
 }
}
export function executeMove(pose,id,axis,delta){
 const segments=[...motion(pose,id,axis,delta)],last=segments.at(-1);
 return {...last,segments,pose:clone(last?.pose??pose)};
}
