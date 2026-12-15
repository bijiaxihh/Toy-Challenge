import {engine,THREE,vec,q,position,axis} from './engine.js';
import {circle,regular,plate,hull} from './geometry.js';
const ID='perception-plantoys-beehives';
function bee(e,o){e.capsule(o,11,11,[0,0,0],q(90,0,0));e.cylinder(o,11.15,3,[0,0,-3],q(90,0,0),'#282c2e');e.box(o,[4,15,1.5],[-4,12,-4],q(0,0,-24),'#f5f2e7');e.box(o,[4,15,1.5],[4,12,-4],q(0,0,24),'#f5f2e7');e.capsule(o,1.3,0,[-4,3,15],q(),'#1d2425');e.capsule(o,1.3,0,[4,3,15],q(),'#1d2425');}
export default {id:ID,canvas:[960,720],async create({canvas,seed}){
 const ids=['orange-bee','blue-bee','purple-bee'];
 const e=await engine(canvas,{physicsScale:1000,physicsStep:1/480,solverIterations:24,softCcdPrediction:3,translation:240,rotation:90,moveTime:1,catchup:.25,releaseTime:.8,stableTime:.5,normalizedPick:true,handForce:6,handTorque:.08,handFrequency:40,density:600,friction:.5,tableX:700,tableZ:540,cameraTarget:[0,35,30],distance:660,elevation:56,azimuth:7,pickable:ids}),colors=['#e57c2a','#25a7c6','#8c57a1','#84b93b','#d94339','#edbc31'],coords=[[-95,20],[0,20],[95,20],[-95,-70],[0,-70],[95,-70]],hives=[];
 for(let i=0;i<6;i++){const [x,z]=coords[i],o=e.object('hive-'+i,colors[i],[x,17,z],q(),true);plate(e,o,regular(6,39),[circle(26,40)],34,.6);e.cylinder(o,26,4,[0,-15,0]);hives.push(o);if(i>=3){const b=e.object('resting-bee-'+i,colors[i],[x,15,z],q(),true);bee(e,b);}}
 const slots=seed%2?[2,0,1]:[1,2,0];const pieces=ids.map((id,i)=>{const o=e.object(id,colors[i],[-110+slots[i]*110,11.2,140],q());bee(e,o);return o;});
 const fits=(o,i)=>{const p=position(o),[x,z]=coords[i],ends=[-5.5,5.5].map(v=>p.clone().add(axis(o,vec(0,0,v))));
  // The actual wooden capsule, rather than its centre, must fit the cavity.
  // Felt wings naturally remain above the rim in the manufacturer's play.
  return ends.every(a=>Math.hypot(a.x-x,a.z-z)+11.2<=26.8&&a.y-11>=3&&a.y+11<=34.8)&&e.supports(hives[i],o);
 };
 e.goal=()=>e.empty()&&pieces.every(fits)&&e.quiet(pieces,3,.2);
 e.diagnostics=()=>({seed,order:ids,clearance:90,targets:Object.fromEntries(ids.map((id,i)=>[id,[coords[i][0],15,coords[i][1]]])),fits:pieces.map(fits)});
 e.publicText=()=>null;e.simulate(.5);return e.interface;
}};
