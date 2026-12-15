import {engine,THREE,RAPIER,vec,q,position,axis} from './engine.js';
import {circle,hull} from './geometry.js';
import {supportsInBowl,registerBowlSurfaces} from './bowl-support.js';
const ID='perception-fatbrain-tobbles-size';
function tobble(e,o,r){
 o.bowlRadius=r;
 const lower=[[-1,0],[-.9,.43],[-.7,.71],[-.45,.89],[0,1],[.18,.98]];hull(e,o,lower.flatMap(([y,R])=>circle(R*r,48).map(([x,z])=>[x,y*r,z])));
 const profile=[[.18,.98,0],[.4,.91,.45],[.62,.76,.64]],pts=[],faces=[];
 for(let k=0;k<profile.length-1;k++)for(let j=0;j<48;j++){
  const a=j*Math.PI/24,b=(j+1)*Math.PI/24;
  const P=[profile[k],profile[k+1]].flatMap(([Y,O,I])=>[a,b].flatMap(t=>{const scallop=Y>.6?.045*Math.cos(8*t):0;return[[O*r*Math.cos(t),(Y+scallop)*r,O*r*Math.sin(t)],[I*r*Math.cos(t),(Y+scallop)*r,I*r*Math.sin(t)]];}));
  const h=hull(e,o,P);if(h){h.mesh.visible=false;registerBowlSurfaces(o,h,[{kind:'inner-wall',points:[1,3,5,7].map(i=>P[i])},...(k===profile.length-2?[{kind:'top-lip',points:[4,5,6,7].map(i=>P[i])}]:[])]);}
  const n=pts.length;pts.push(...P);for(const f of [[0,4,6],[0,6,2],[1,3,7],[1,7,5],[4,5,7],[4,7,6]])faces.push(f.map(i=>n+i));
 }
 const mesh=e.surface(o,pts,faces);mesh.material.side=THREE.DoubleSide;
 if(!o.fixed){const m=.08*(r/32)**3,I=m*(r*.45)**2;o.body.setAdditionalMassProperties(m,vec(0,-r*.6,0),vec(I,I,I),q(),true);o.body.setLinearDamping(6);o.body.setAngularDamping(9);}
}
export default {id:ID,canvas:[960,720],async create({canvas,seed}){
 const ids=['orange','magenta','yellow'];
 const e=await engine(canvas,{physicsScale:1000,physicsStep:1/960,solverIterations:32,softCcdPrediction:3,translation:240,rotation:90,moveTime:1,catchup:.4,releaseTime:1.5,stableTime:.4,normalizedPick:true,handForce:7,handTorque:.08,handFrequency:40,density:350,friction:.65,tableX:660,tableZ:510,cameraTarget:[0,145,30],distance:900,elevation:40,azimuth:7,pickable:ids});
 const colors=['#93bf2e','#27a4ce','#df5c79','#ed8b36','#ad4084','#e5c52e'],radii=[50,44,38,32,26,20],heights=[50];for(let i=1;i<6;i++)heights.push(heights[i-1]+1.28*radii[i]+.18*radii[i-1]);
 const base=e.object('base','#2193c5',[0,0,0],q(),true);e.cylinder(base,58,8,[0,4,0]);
 // Contact heights are measured by lowering each upright prefix piece to
 // first collider contact. The 0.01 mm clearance is numerical tolerance.
 const prefixY=[58,121.01156902313232,175.24980640411377];
 const lower=[];for(let i=0;i<3;i++){const o=e.object('lower-'+i,colors[i],[0,prefixY[i],0],q(),true);tobble(e,o,radii[i]);lower.push(o);}
 const settledShift=prefixY[2]-(heights[2]+8);
 const slots=seed%2?[1,2,0]:[2,0,1],pieces=ids.map((id,i)=>{const r=radii[i+3],o=e.object(id,colors[i+3],[-130+slots[i]*130,r+1,145],q());tobble(e,o,r);return o;});
 const fits=(o,i)=>{const p=position(o),below=i?pieces[i-1]:lower[2],b=position(below);return Math.hypot(p.x-b.x,p.z-b.z)<14&&p.y>b.y+15&&p.y<b.y+72&&supportsInBowl(e,below,o);};
 e.goal=()=>e.empty()&&pieces.every(fits)&&e.quiet(pieces,5,.3);
 e.diagnostics=()=>({seed,order:ids,clearance:390,targets:Object.fromEntries(ids.map((id,i)=>[id,[0,heights[i+3]+10+settledShift,0]])),fits:pieces.map(fits)});
 e.publicText=()=>null;e.simulate(1);return e.interface;
}};
