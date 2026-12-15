import {orientedCollision, turn, axisOf, sleeveEngagesShaft, spinInSleeve} from './orientation.js';
export const BIG=1.6,SMALL=.8,H=.16;
export const XY={input:[-2.4,5.9],central:[0,5.9],east:[2.4,5.9],south:[0,3.5],output:[4.8,5.9],lower:[0,2.1]};
export const SLOTS=['central','east','south'],PARTS=['green','purple','red'],FIXED=['input','output','lower'];
export const SHAFTS=Object.fromEntries(Object.keys(XY).map(k=>[k,{min:-3,max:k==='lower'?1.1:4,caps:SLOTS.includes(k)?[-3.1]:[-3.1,k==='lower'?1.2:4.1]}]));
export const INITIAL_VIEW={horizontal:0,vertical:90,distance:26};
const types={C:{spacing:1,small:.8},A:{spacing:1.8,small:.8},B:{spacing:.7,small:.6}};
const permutations=[['B','C','A'],['A','B','C'],['C','A','B'],['B','A','C'],['C','B','A'],['A','C','B']];
export function initial(seed){
 const order=permutations[((seed-1)%6+6)%6],places=[[-4.8,10.5],[.2,11.3],[5,10.2]];
 return {seed,time:0,phase:'active',motion:null,view:{...INITIAL_VIEW},lastContact:null,hands:{left:null,right:null},
 wheels:Object.fromEntries(PARTS.map((id,i)=>{const t=types[order[i]];return[id,{...t,x:places[i][0],y:t.spacing-.13,z:places[i][1],side:1,mount:null,q:turn([0,0,0,1],[-90,0,0])}];})),
 fixed:{input:0,output:3.6,lower:.6},continuous:0,complete:false,success:false,contacts:[],angles:Object.fromEntries([...FIXED,...PARTS].map(k=>[k,0]))};
}
export function discs(s,id,w=s.wheels[id]){
 if(w){const axis=axisOf(w);return[[w.side*w.spacing,BIG],[-w.side*w.spacing,w.small]].map(([offset,r])=>({x:w.x+axis[0]*offset,y:w.y+axis[1]*offset,z:w.z+axis[2]*offset,axis,r,h:H}));}
 return[{x:XY[id][0],y:XY[id][1],z:s.fixed[id],axis:[0,0,1],r:SMALL,h:H}];
}
function rimRadius(d,nx,ny){const slope=(d.axis[0]*nx+d.axis[1]*ny)/d.axis[2];return d.r/Math.hypot(1,slope);}
function faceZ(d,x,y){return d.z-(d.axis[0]*(x-d.x)+d.axis[1]*(y-d.y))/d.axis[2];}
function rimsMeet(a,b){
 const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy);if(d<1e-9)return false;
 const nx=dx/d,ny=dy/d,ra=rimRadius(a,nx,ny),rb=rimRadius(b,nx,ny);
 if(Math.abs(d-ra-rb)>=.025)return false;
 const za=faceZ(a,a.x+nx*ra,a.y+ny*ra),zb=faceZ(b,b.x-nx*rb,b.y-ny*rb);
 return Math.abs(za-zb)<a.h/Math.abs(a.axis[2])+b.h/Math.abs(b.axis[2])-.025;
}
export function graph(s,source='input'){
 const ids=[...FIXED,...PARTS],edges=Object.fromEntries(ids.map(k=>[k,[]]));
 for(let i=0;i<ids.length;i++)for(let j=i+1;j<ids.length;j++){
  const a=ids[i],b=ids[j];
  if((s.wheels[a]&&!mountFor(s.wheels[a]))||(s.wheels[b]&&!mountFor(s.wheels[b])))continue;
  for(const da of discs(s,a))for(const db of discs(s,b))if(rimsMeet(da,db)){edges[a].push({to:b,ratio:-da.r/db.r});edges[b].push({to:a,ratio:-db.r/da.r});}
 }
 const ratios={[source]:1},queue=[source];let jam=false;
 while(queue.length){const a=queue.shift();for(const e of edges[a]){const r=ratios[a]*e.ratio;if(e.to in ratios){if(Math.abs(r-ratios[e.to])>1e-6)jam=true;}else{ratios[e.to]=r;queue.push(e.to);}}}
 for(const part of Object.values(s.hands))if(part&&part!==source&&part in ratios)jam=true;
 return {edges,ratios,jam,both:!jam&&'output'in ratios&&'lower'in ratios};
}
export function frameBoxes(){
 const a=[];
 for(const z of [-3.15,4.15]){
  a.push({p:[1,-.12,z],d:[13.5,.3,.3]},{p:[1,8.2,z],d:[13.5,.25,.3]});
  for(const x of [-5.6,7.6])a.push({p:[x,4,z],d:[.3,8.2,.3]});
 }
 for(const[id,[x,y]]of Object.entries(XY))for(const z of SHAFTS[id].caps)a.push({p:[x,(y-.3)/2,z],d:[.36,y+.3,.23]});
 return a;
}
export function collision(s,id,w){return orientedCollision(s,id,w,{frameBoxes,XY,SHAFTS,FIXED,PARTS,BIG,SMALL,H});}
// Current bore/shaft overlap determines guidance; no insertion-history gate.
export function mountFor(w){
 for(const k of SLOTS){const shaft=SHAFTS[k];if(sleeveEngagesShaft(w,XY[k],shaft.min,shaft.max))return k;}
 return null;
}
function syncMount(w){w.mount=mountFor(w);}
export function translate(s,id,[dx,dy,dz]){
 const w=s.wheels[id];if(!w)return;syncMount(w);
 const n=Math.max(1,Math.ceil(Math.hypot(dx,dy,dz)/.01));
 for(let i=0;i<n;i++){
  const next={...w,z:w.z+dz/n};if(!w.mount){next.x+=dx/n;next.y=w.y+dy/n;}
  const hit=collision(s,id,next);if(hit){s.contacts.push(hit);s.lastContact=hit;break;}
  Object.assign(w,next);syncMount(w);
 }
 if(!graph(s).both){s.complete=false;s.continuous=0;}
}
export function spin(s,id,degrees){
 s.angles[id]+=degrees;
 if(s.wheels[id])s.wheels[id].q=spinInSleeve(s.wheels[id],degrees);
}
export function rotatePart(s,id,angles){
 const w=s.wheels[id];if(!w)return;syncMount(w);
 if(w.mount){
  if(angles[0]||angles[1])s.lastContact='shaft holds the sleeve axis';
  const g=graph(s,id);if(g.jam){s.lastContact='held or inconsistent gear train';return;}
  if(angles[2]&&'input'in g.ratios&&!s.complete)s.continuous=0;
  for(const[k,r]of Object.entries(g.ratios))spin(s,k,angles[2]*r);
  return;
 }
 const n=Math.max(1,Math.ceil(Math.hypot(...angles)));
 for(let i=0;i<n;i++){const next={...w,q:turn(w.q,angles.map(v=>v/n))};const hit=collision(s,id,next);if(hit){s.contacts.push(hit);s.lastContact=hit;break;}w.q=next.q;syncMount(w);if(w.mount)break;}
 if(!graph(s).both){s.complete=false;s.continuous=0;}
}
export function gravity(s,dt){
 for(const[id,w]of Object.entries(s.wheels))if(!w.mount&&!Object.values(s.hands).includes(id))translate(s,id,[0,-4*dt,0]);
}
