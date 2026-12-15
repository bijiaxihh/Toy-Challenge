import {engine,THREE,vec,q,position,axis} from './engine.js';
import {circle,regular,plate,inside} from './geometry.js';
const ID='perception-ravensburger-colorama';
const shapes=[circle(24),[[-22,-22],[22,-22],[22,22],[-22,22]],regular(3,28),regular(6,25)];
function printed(e,b,poly,color,x,z){const points=poly.map(([X,Y])=>[X+x,5.15,-Y+z]),faces=[];for(let i=1;i<poly.length-1;i++)faces.push([0,i+1,i]);const m=e.surface(b,points,faces);m.material=new THREE.MeshBasicMaterial({color,side:THREE.DoubleSide});}
export default {id:ID,canvas:[960,720],async create({canvas,seed}){
 const ids=['red-square','blue-square','red-triangle'];
 const e=await engine(canvas,{physicsScale:1000,physicsStep:1/480,solverIterations:24,softCcdPrediction:3,translation:250,rotation:90,moveTime:1,catchup:.25,releaseTime:.8,stableTime:.5,normalizedPick:true,handForce:6,handTorque:.08,handFrequency:40,density:500,friction:.55,tableX:760,tableZ:580,cameraTarget:[0,35,20],distance:720,elevation:58,azimuth:7,pickable:ids}),board=e.object('board','#fbf4e3',[0,0,0],q(),true);e.box(board,[320,10,185],[0,0,0]);
 const specs=[{p:1,c:'#d63c34',x:-112.5,z:45},{p:1,c:'#277fba',x:-37.5,z:-45},{p:2,c:'#d63c34',x:112.5,z:45}];
 for(let row=0;row<2;row++)for(let col=0;col<4;col++){
  const x=-112.5+col*75,z=-45+row*90,ix=(row*4+col)%4,color=['#e5bb2d','#228fc2','#d63e36','#489c4d'][(col+row)%4];
  if((row===0&&col===1)||(row===1&&(col===0||col===3)))continue;
  printed(e,board,shapes[ix].map(([x,y])=>[x*1.12,y*1.12]),color,x,z);const o=e.object('filled-'+row+'-'+col,color,[x,9,z],q(),true);plate(e,o,shapes[ix],[],8,.4);
 }
 for(const a of specs)printed(e,board,shapes[a.p].map(([x,y])=>[x*1.12,y*1.12]),a.c,a.x,a.z);
 const slots=seed%2?[1,2,0]:[2,0,1],pieces=ids.map((id,i)=>{const a=specs[i],o=e.object(id,a.c,[-120+slots[i]*120,4.1,145],q(0,[26,-19,42][i],0));plate(e,o,shapes[a.p],[],8,.4);return o;});
 const fits=(o,i)=>{const a=specs[i],p=position(o),outline=shapes[a.p].map(([x,y])=>[x*1.12,y*1.12]);return Math.abs(p.y-9)<1.3&&Math.abs(axis(o,vec(0,1,0)).y)>.99&&e.supports(board,o)&&o.faceOutline.every(([x,y])=>{const w=position(o).add(axis(o,vec(x,0,-y)));return inside(outline,[w.x-a.x,-(w.z-a.z)],.4);});};
 e.goal=()=>e.empty()&&pieces.every(fits)&&e.quiet(pieces,3,.2);
 e.diagnostics=()=>({seed,order:ids,clearance:65,targets:Object.fromEntries(ids.map((id,i)=>[id,[specs[i].x,9,specs[i].z]])),fits:pieces.map(fits)});
 e.publicText=()=>null;e.simulate(.5);return e.interface;
}};
