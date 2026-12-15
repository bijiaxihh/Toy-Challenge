// Each accepted action is a visible-marble gesture or a wait. The planner
// reads the current window colours and printed card, never a seed or answer.
import {readFace,discreteDrop} from '../env/cams.js';
export function nextInlet(face,card) {
 const start=readFace(face),goal=readFace(card);
 if(start===goal)return null;
 const queue=[{state:start,first:null}],seen=new Set([start]);
 for(let k=0;k<queue.length;k++){
  const {state,first}=queue[k];
  for(const h of [0,1,2]){
   const t=discreteDrop(state,h).state,f=first??h;
   if(t===goal)return f;
   if(!seen.has(t)){seen.add(t);queue.push({state:t,first:f});}
  }
 }
 throw new Error('No upright route to printed card');
}
export default{next(s){
 if(s.phase!=='active')return null;
 if(!['loose','pocket'].includes(s.marble.mode)){
  // At the frame immediately after release the marble is visible above its
  // inlet. If this drop will finish the card, let normal passive time run it.
  const d=s.pixels.inlets.map(b=>Math.hypot(s.pixels.marble.x-b.x,s.pixels.marble.y-b.y)),h=d.indexOf(Math.min(...d));
  if(s.marble.mode==='falling'&&d[h]<.05&&discreteDrop(readFace(s.face),h).state===readFace(s.card))return null;
  return{action:'wait'};
 }
 if(s.face===s.card)return null;
 const a=s.pixels.marble,b=s.pixels.inlets[nextInlet(s.face,s.card)];
 return{action:'drag',from_x:a.x,from_y:a.y,to_x:b.x,to_y:b.y};
}};
