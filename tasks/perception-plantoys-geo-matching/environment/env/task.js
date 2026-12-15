import {engine,vec,q,position,axis} from './engine.js';
import {circle,regular,plate,inside} from './geometry.js';
const ID='perception-plantoys-geo-matching';
const outlines=[circle(32),[[-29,-29],[29,-29],[29,29],[-29,29]],regular(3,38),[[-34,-24],[34,-24],[34,24],[-34,24]],circle(32).map(([x,y])=>[x,y*.66])];
export default {id:ID,canvas:[960,720],async create({canvas,seed}){
 const ids=['circle-core','square-core','triangle-core'];
 const e=await engine(canvas,{physicsScale:1000,physicsStep:1/480,solverIterations:24,softCcdPrediction:3,translation:240,rotation:90,moveTime:1,catchup:.25,releaseTime:.8,stableTime:.5,normalizedPick:true,handForce:6,handTorque:.08,handFrequency:40,density:600,friction:.5,tableX:700,tableZ:540,cameraTarget:[0,35,30],distance:660,elevation:56,azimuth:7,pickable:ids});
 const frames=[],coords=[[-100,0],[0,0],[100,0],[-55,-95],[55,-95]],colors=['#e86330','#3099cb','#198f52','#a6c733','#e4be32'];
 for(let i=0;i<5;i++){
  const [x,z]=coords[i],o=e.object('frame-'+i,'#d5b783',[x,23,z],q(),true),outer=outlines[i].map(([x,y])=>[x*1.35,y*1.35]);
  plate(e,o,outer,[outlines[i].map(([x,y])=>[x*.94,y*.94])],46,.6);frames.push(o);
  if(i>=3){const c=e.object('filled-'+i,colors[i],[x,21,z],q(),true);plate(e,c,outlines[i].map(([x,y])=>[x*.85,y*.85]),[],42,.6);}
 }
 const slots=seed%2?[1,2,0]:[2,0,1];
 const pieces=ids.map((id,i)=>{const o=e.object(id,colors[i],[-125+slots[i]*125,21,140],q(0,[13,32,-24][i],0));plate(e,o,outlines[i].map(([x,y])=>[x*.85,y*.85]),[],42,.6);return o;});
 const fits=(o,i)=>{const [x,z]=coords[i],p=position(o);if(Math.abs(p.y-21)>1.5||Math.abs(axis(o,vec(0,1,0)).y)<.99||!e.supports(e.table,o))return false;return o.solids.every(s=>s.vertices.every(v=>{const w=vec(...v).applyQuaternion(o.body.rotation()).add(p);return inside(outlines[i].map(([X,Y])=>[X*.94,Y*.94]),[w.x-x,-(w.z-z)],.3);}));};
 e.goal=()=>e.empty()&&pieces.every(fits)&&e.quiet(pieces,3,.2);
 e.diagnostics=()=>({seed,order:ids,clearance:105,targets:Object.fromEntries(ids.map((id,i)=>[id,[coords[i][0],21,coords[i][1]]])),fits:pieces.map(fits)});
 e.publicText=()=>null;e.simulate(.5);return e.interface;
}};
