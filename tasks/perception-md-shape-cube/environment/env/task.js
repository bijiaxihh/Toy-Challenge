import {engine,vec,q,position,rotation,axis} from './engine.js';
import {circle,regular,plate} from './geometry.js';
const ID='perception-md-shape-cube';
const square=[[-17,-17],[17,-17],[17,17],[-17,17]];
const triangle=regular(3,23);
const clover=Array.from({length:64},(_,i)=>{const a=i*Math.PI/32,r=19+4*Math.cos(4*a);return[r*Math.cos(a),r*Math.sin(a)];});
const polys=[triangle,clover,square],centers=[[-34,-29],[34,-29],[0,34]],colors=['#d93332','#147bba','#e5bc29'];
const scaled=(p,k)=>p.map(([x,z])=>[x*k,z*k]);
const shifted=(p,x,z)=>p.map(([a,b])=>[a+x,b+z]);
export default {id:ID,canvas:[960,720],async create({canvas,seed}){
 const ids=['triangle','clover','square'];
 const e=await engine(canvas,{physicsScale:1000,physicsStep:1/480,solverIterations:24,softCcdPrediction:3,translation:180,rotation:90,moveTime:1,catchup:.25,releaseTime:.7,stableTime:.45,normalizedPick:true,handForce:5,handTorque:.08,handFrequency:40,density:600,friction:.45,tableX:650,tableZ:520,cameraTarget:[0,55,25],distance:670,elevation:58,azimuth:8,pickable:ids});
 const base=e.object('cube','#d2b385',[0,0,0],q(),true);e.box(base,[142,8,142],[0,4,0]);
 const outline=[[-71,-71],[71,-71],[71,71],[-71,71]];
 const holes=polys.map((p,i)=>({points:shifted(scaled(p,1.1),...centers[i])}));
 e.perforated(base,outline,holes,8,[0,142,0],q(-90,0,0));
 // Side panels contain the cube's familiar geometric openings. Full finite
 // plate material, including every opening, is shared by rendering/collision.
 for(const side of [-1,1]){
  e.perforated(base,outline,[{points:shifted(circle(21),-31,25)},{points:shifted(regular(6,23),31,25)},{points:shifted(regular(5,22),0,-30)}],8,[0,75,side*67],q(0,side===1?0:180,0));
  e.perforated(base,outline,[{points:shifted(regular(4,22),-31,25)},{points:shifted(regular(3,23),31,25)},{points:shifted(regular(8,21),0,-30)}],8,[side*67,75,0],q(0,90,0));
 }
 const slots=seed%2?[0,1,2]:[2,0,1];
 const objects=ids.map((id,i)=>{const o=e.object(id,colors[i],[-120+slots[i]*120,15.1,155],q(0,[25,-17,35][i],0));plate(e,o,polys[i],[],30,.3);return o;});
 const contained=o=>{
  for(const s of o.solids)for(const point of s.vertices){const p=vec(...point).applyQuaternion(rotation(o)).add(position(o));if(Math.abs(p.x)>63.4||Math.abs(p.z)>63.4||p.y<6.5||p.y>138.2)return false;}
  return true;
 };
 const supported=()=>{const reached=new Set([base]);for(let j=0;j<objects.length;j++)for(const o of objects)if(!reached.has(o)&&[...reached].some(a=>e.supports(a,o)))reached.add(o);return objects.every(o=>reached.has(o));};
 e.goal=()=>e.empty()&&objects.every(contained)&&supported()&&e.quiet(objects,3,.2);
 e.diagnostics=()=>({seed,targets:Object.fromEntries(ids.map((id,i)=>[id,[centers[i][0],90,-centers[i][1]]])),contained:objects.map(contained)});
 e.publicText=()=>null;e.simulate(.5);return e.interface;
}};
