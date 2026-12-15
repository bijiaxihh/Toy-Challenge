import {engine,vec,q,position,rotation,axis} from './engine.js';
import {circle,regular,plate} from './geometry.js';
const ID='perception-md-geometric-stacker';
export default {id:ID,canvas:[960,720],async create({canvas,seed}){
 const ids=['octagon-yellow','round-lime','round-yellow'];
 const e=await engine(canvas,{physicsScale:1000,physicsStep:1/480,solverIterations:24,translation:200,rotation:90,moveTime:1,catchup:.25,releaseTime:.7,stableTime:.45,normalizedPick:true,handForce:6,handTorque:.08,handFrequency:40,density:600,friction:.5,tableX:650,tableZ:500,cameraTarget:[0,55,20],distance:650,elevation:53,azimuth:9,pickable:ids});
 const base=e.object('base','#d7ba88',[0,0,0],q(),true);e.box(base,[235,12,110],[0,6,0]);
 const lower=[],kind=[8,48],xs=[-65,65];
 for(let k=0;k<2;k++){
  e.cylinder(base,6,128,[xs[k],76,0]);
  let top=base;
  for(let j=0;j<3;j++){
   const o=e.object('fixed-'+k+'-'+j,['#79519d','#2788b7','#16883e'][j],[xs[k],23+j*22,0],q(),true);
   plate(e,o,regular(kind[k],48-j*7),[circle(10,32)],22,.8);top=o;
  }
  lower.push(top);
 }
 const specs=[{x:-65,y:89,r:27,n:8,c:'#efca2d'},{x:65,y:89,r:29,n:48,c:'#a4c935'},{x:65,y:111,r:23,n:48,c:'#f3d22b'}];
 const slots=seed%2?[0,1,2]:[1,2,0];
 const pieces=specs.map((a,i)=>{const o=e.object(ids[i],a.c,[-130+slots[i]*130,11.1,145],q(0,[22,-18,13][i],0));plate(e,o,regular(a.n,a.r),[circle(10,32)],22,.8);return o;});
 const seated=(o,i)=>{const a=specs[i],p=position(o),below=i===2?pieces[1]:lower[i===0?0:1];return Math.hypot(p.x-a.x,p.z)<3.8&&Math.abs(p.y-a.y)<1.5&&Math.abs(axis(o,vec(0,1,0)).y)>.995&&e.supports(below,o);};
 e.goal=()=>e.empty()&&pieces.every(seated)&&e.quiet(pieces,3,.2);
 e.diagnostics=()=>({seed,order:ids,clearance:185,targets:Object.fromEntries(ids.map((id,i)=>[id,[specs[i].x,specs[i].y,0]])),seated:pieces.map(seated)});
 e.publicText=()=>null;e.simulate(.5);return e.interface;
}};
