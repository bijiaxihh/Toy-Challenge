import {engine,vec,q,position,rotation} from './engine.js';
import {circle,plate,hull} from './geometry.js';
const ID='perception-plantoys-color-cups';
function bowl(e,o,color){e.cylinder(o,27,5,[0,2.5,0]);for(let j=0;j<40;j++){const a=j*Math.PI/20,b=(j+1)*Math.PI/20;hull(e,o,[[0,27,23],[25,37,32]].flatMap(([y,r,R])=>[a,b].flatMap(t=>[[r*Math.cos(t),y,r*Math.sin(t)],[R*Math.cos(t),y,R*Math.sin(t)]])),color);}}
export default {id:ID,canvas:[960,720],async create({canvas,seed}){
 const ids=['yellow-token','red-token','blue-token','green-token'];
 const e=await engine(canvas,{physicsScale:1000,physicsStep:1/480,solverIterations:24,softCcdPrediction:3,translation:240,rotation:90,moveTime:1,catchup:.25,releaseTime:.8,stableTime:.5,normalizedPick:true,handForce:6,handTorque:.08,handFrequency:40,density:600,friction:.5,tableX:700,tableZ:540,cameraTarget:[0,35,30],distance:660,elevation:56,azimuth:7,pickable:ids}),colors=['#efc32b','#d8373b','#209fc9','#80b538','#ed7d25'],coords=[[-125,-15],[-45,30],[45,30],[125,-15],[0,-70]],cups=[];
 for(let i=0;i<5;i++){const [x,z]=coords[i],o=e.object('cup-'+i,colors[i],[x,0,z],q(),true);bowl(e,o,colors[i]);cups.push(o);for(let j=0;j<2;j++)e.cylinder(o,17,5,[0,7.5+j*5,0]);}
 const slots=seed%2?[2,0,3,1]:[1,3,0,2];
 const pieces=ids.map((id,i)=>{const o=e.object(id,colors[i],[-135+slots[i]*90,2.6,145],q());e.cylinder(o,17,5);return o;});
 const tokenVertices=[-2.5,2.5].flatMap(y=>circle(17,64).map(([x,z])=>vec(x,y,z)));
 const fits=(o,i)=>{const p=position(o),r=rotation(o),[x,z]=coords[i];return e.supports(cups[i],o)&&tokenVertices.every(v=>{const w=v.clone().applyQuaternion(r).add(p);return w.y>=3.9&&w.y<=25.8&&Math.hypot(w.x-x,w.z-z)<=23+.36*Math.min(25,Math.max(0,w.y))+.8;});};
 e.goal=()=>e.empty()&&pieces.every(fits)&&e.quiet(pieces,3,.2);
 e.diagnostics=()=>({seed,order:ids,clearance:75,targets:Object.fromEntries(ids.map((id,i)=>[id,[coords[i][0],17.5,coords[i][1]]])),fits:pieces.map(fits)});
 e.publicText=()=>null;e.simulate(.5);return e.interface;
}};
