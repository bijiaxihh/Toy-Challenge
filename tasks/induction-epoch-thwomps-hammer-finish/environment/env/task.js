import {engine,vec,q,position,RAPIER} from './engine.js';
import {finiteButtonDrive} from './finite-drive.js';

export default {id:'spatial-trajectory-epoch-thwomps-hammer-finish',canvas:[960,720],async create({canvas,seed}){
 const e=await engine(canvas,{physicsScale:1000,physicsStep:1/1920,surfaceSweepMm:.5,softCcdPrediction:3,contactFrequency:800,solverIterations:48,maxPenetrationMm:.7,density:1050,friction:.24,translation:100,rotation:120,moveTime:.5,waitTime:1,stableTime:.4,pickable:[],tableX:350,tableZ:200,cameraTarget:[15,37,12],distance:350,elevation:35,azimuth:10});
 const deg=Math.PI/180,runY=x=>28-x*Math.tan(4*deg);
 const base=e.object('green-base','#279f50',[10,1,9],q(),true);e.box(base,[240,2,120]);
 const wall=e.object('castle-back-wall','#65706c',[66,49,-12],q(),true);e.box(wall,[104,58,3]);
 const runway=e.object('fixed-gray-runway','#8c9794',[53.5,runY(53.5)-1,0],q(0,0,-4),true);
 e.box(runway,[117/Math.cos(4*deg),2,20]);
 // The exposed front edge is deliberately left as in the source. Neither
 // Thwomp has a logical detector: its protruding face physically contacts the ball.
 const panels=[35,79].map((x,i)=>{
  const panel=e.object(i?'right-thwomp':'left-thwomp','#7b8581',[x,runY(x)+10,-6]);
  e.box(panel,[18,20,3],[0,0,-.5]);
  for(const sx of[-1,1])e.box(panel,[3,4,1],[sx*4.5,3,1.5],q(), '#e5e6cf');
  e.box(panel,[7,2,1],[0,-4,1.5],q(), '#343c3b');
  return panel;
 });
 const inlet=e.object('green-inlet','#24a95a',[0,0,0],q(),true);
 e.ring(inlet,9,11,9,[0,48.5,0],q(90,0,0));
 // Limited concealed outlet toward +x, 18 mm wide, retains the visible
 // front/rear outer wall. v002 is source correction, not a head-aiming fit.
 function clip(poly,axis,value,sign){
  const out=[];
  for(let j=0;j<poly.length;j++){const a=poly[j],b=poly[(j+1)%poly.length],da=(a[axis]-value)*sign,db=(b[axis]-value)*sign;
   if(da>=-1e-9)out.push(a);
   if((da>0&&db<0)||(da<0&&db>0)){const t=da/(da-db);out.push(a.map((v,k)=>v+(b[k]-v)*t));}
  }return out;
 }
 function tubeSector(poly){if(poly.length<3)return;const n=poly.length,points=[31,44].flatMap(y=>poly.map(([x,z])=>[x,y,z])),faces=[];
  for(let i=1;i<n-1;i++)faces.push([0,i,i+1],[n,n+i+1,n+i]);
  for(let i=0;i<n;i++){const j=(i+1)%n;faces.push([i,j,j+n],[i,j+n,i+n]);}e.convex(inlet,points,faces);
 }
 for(let i=0;i<32;i++){
  const a=i*Math.PI/16,b=(i+1)*Math.PI/16,poly=[[9,a],[11,a],[11,b],[9,b]].map(([r,t])=>[r*Math.cos(t),r*Math.sin(t)]);
  tubeSector(clip(poly,0,0,-1));
  const front=clip(poly,0,0,1);tubeSector(clip(front,1,9,1));tubeSector(clip(front,1,-9,-1));
 }
 const slope=12*deg,approachZ=-18.5,approachY=53+10.5*Math.tan(slope);
 e.box(inlet,[18,2,21/Math.cos(slope)],[0,approachY-1/Math.cos(slope),approachZ],q(12,0,0));
 for(const x of[-10,10])e.box(inlet,[2,6,21/Math.cos(slope)],[x,approachY+3,approachZ],q(12,0,0));
 // Source gray launch recess, including its open hole and fixed far end.
 const greenHead=e.object('green-launch-head','#168b4c',[106,runY(106)-5.5,0]);
 e.cylinder(greenHead,6,2,[0,0,0],q(20,0,0));
 // Cut the real launch-head opening in a separate local runway tile; the
 // long runway below is split at the head to keep its rising contact exposed.
 // The long slab stops before x=98; its right-side recess is finite source geometry.
 e.world.removeCollider(runway.colliders[0],true);runway.colliders=[];
 runway.group.clear();
 e.box(runway,[103/Math.cos(4*deg),2,20],[-7,0,0]);
 const launchRecess=e.object('gray-launch-recess','#8c9794',[106,runY(106)-1,0],q(),true);
 e.perforated(launchRecess,[[-8,-10],[8,-10],[8,10],[-8,10]],[{x:0,y:0,r:6.3}],2,[0,0,0],q(90,0,0));
 e.box(launchRecess,[2,10,20],[9,4,0]);
 const returnLane=e.object('fixed-green-return-channel','#209c4f',[57,41.5,31],q(0,0,Math.atan2(21,122)/deg),true);
 const returnLength=Math.hypot(122,21);
 e.box(returnLane,[returnLength,2,20],[0,-1,0]);
 for(const z of[-11,11])e.box(returnLane,[returnLength,7,2],[0,3.5,z]);
 const receiver=e.object('green-hammer-receiver','#209c4f',[118,52,31],q(),true);
 e.cylinder(receiver,15,2);
 // Source-visible vertical supports beneath the fixed receiving platform.
 // These are original finite pillars, not an added wall along the gray runway.
 const receiverPillars=e.object('receiver-support-pillars','#248f4e',[0,0,0],q(),true);
 for(const z of[17,45])e.cylinder(receiverPillars,5,49,[118,27.5,z]);
 // Native circular receiver, open toward the descending return lane.
 for(let i=0;i<16;i++){
  const a=(-75+i*10)*deg;
  e.box(receiver,[2,7,3],[14*Math.cos(a),4.5,14*Math.sin(a)],q(0,-a/deg,0));
 }
 const hammer=e.object('orange-hammer-bro','#e78d2f',[118,66,45]);
 e.box(hammer,[20,24,3]);e.cylinder(hammer,10,2,[0,-12,0]);
 e.box(hammer,[11,10,1],[0,3,-2],q(),'#dfc56b');
 const cup=e.object('gray-final-cup','#8a9390',[-17,31,31],q(),true);
 e.ring(cup,10,12,6,[0,0,0],q(90,0,0));
 // The source cup has a small blue moving head and a fixed annular floor.
 e.ring(cup,6.3,10,2,[0,-3,0],q(90,0,0));
 const brownHead=e.object('blue-final-launch-head','#2386c5',[-17,28,31]);
 e.cylinder(brownHead,6,2,[0,0,0],q(0,0,20));
 const goalFloor=e.object('original-goal-floor','#8a9390',[-71,17,31],q(),true);e.box(goalFloor,[46,2,28]);
 const goalWalls=e.object('original-goal-walls','#7b8581',[-71,28,31],q(),true);
 for(const z of[-15,15])e.box(goalWalls,[48,20,2],[0,0,z]);
 e.box(goalWalls,[2,20,28],[24,0,0]);
 e.box(goalWalls,[2,12,28],[-24,-4,0]);
 e.label(goalFloor,'GOAL',[0,1.1,0]);
 // Kamek is a passive outward-tipping obstacle. Brown input has no connection.
 const kamekBearing=e.object('kamek-bearing','#777777',[-94,30,31],q(),true);
 const kamek=e.object('passive-kamek','#db8739',[-94,30,31]);
 e.box(kamek,[2,25,22],[0,12.5,0]);
 e.box(kamek,[1,15,13],[1.5,14,0],q(),'#4aa3c7');
 const kamekHinge=e.world.createImpulseJoint(RAPIER.JointData.revolute(vec(),vec(),vec(0,0,1)),kamekBearing.body,kamek.body,true);kamekHinge.setLimits(0,110*deg);
 kamek.body.setLinearDamping(0);kamek.body.setAngularDamping(.08);
 const buttons={};
 for(const[color,x]of[['brown',-35],['red',32],['green',89]]){
  const b=e.object(color+'-button',{brown:'#80502f',red:'#d93d35',green:'#26994a'}[color],[x,7,67]);
  e.box(b,[14,8,14]);buttons[color]=b;
 }
 const initialZ=-18,initialY=53+(-8-initialZ)*Math.tan(slope)+7/Math.cos(slope)+.03;
 const ball=e.object('red-ball','#e52f37',[0,initialY,initialZ]);e.sphere(ball,7);ball.colliders[0].setRestitution(.12);ball.body.setLinearDamping(.015);ball.body.setAngularDamping(.025);
 const drives={
  red:finiteButtonDrive(e,{id:'red-drive',button:buttons.red,outputs:[{object:panels[0],arm:80}],pivot:[32,7,55]}),
  green:finiteButtonDrive(e,{id:'green-drive',button:buttons.green,outputs:[{object:panels[1],arm:80},{object:greenHead,arm:35},{object:hammer,arm:70}],pivot:[89,7,55]}),
  brown:finiteButtonDrive(e,{id:'brown-drive',button:buttons.brown,outputs:[{object:brownHead,arm:20}],pivot:[-35,7,55]})
 };
 // Mechanisms have hidden bearings and do not collide with their housings.
 // All original surfaces respond to the free ball. Kamek responds to its hinge
 // and to the ball, not to overlap between its decorative stand and housing.
 for(const o of e.objects.values())for(const c of o.colliders)c.setCollisionGroups(o===ball?0x0001ffff:0x00020001);
 e.externalAccelerationBoundMm=()=>Object.values(drives).reduce((a,d)=>a+d.forceLimitN*1000/Math.min(d.minMass,ball.body.mass()),0);
 let depths={red:0,green:0,brown:0},move=null,fallen=false,selected=null,controlDuration=1;
 const oldSubmit=e.interface.submit;
 e.interface.submit=a=>{
  if(a.action==='select_control'){if(e.interface.busy())return{accepted:false,error:'busy'};selected=a.control==='none'?null:a.control;return{accepted:true,error:null};}
  if(a.action==='movement_duration'){if(e.interface.busy())return{accepted:false,error:'busy'};controlDuration=a.duration;return{accepted:true,error:null};}
  if(a.action==='button'){
   if(e.interface.busy())return{accepted:false,error:'busy'};
   const duration=a.duration??controlDuration,result=oldSubmit({action:'wait',duration});
   if(result.accepted)move={color:a.color,time:0,duration,from:depths[a.color],to:a.depth};
   return result;
  }
  if(!['wait','look','front'].includes(a.action))return{accepted:false,error:'Use the three native buttons; the ball cannot be held.'};
  return oldSubmit(a);
 };
 e.beforeServo=dt=>{
  const velocities={red:0,green:0,brown:0};
  if(move){move.time+=dt;const t=Math.min(1,move.time/move.duration),s=t*t*(3-2*t);depths[move.color]=move.from+(move.to-move.from)*s;velocities[move.color]=(move.to-move.from)*6*t*(1-t)/move.duration;if(t===1)move=null;}
  for(const c of['red','green','brown'])drives[c].apply(depths[c],velocities[c]);
 };
 e.stepHook=(dt,stage)=>{if(stage!=='after'||fallen)return;const p=position(ball);if(p.y<9||Math.abs(p.z)>100||p.x< -135||p.x>150){fallen=true;e.fail('The ball fell off the playable course.');}};
 function inGoal(){const p=position(ball);return p.x>=-95&&p.x<=-47&&p.z>=16&&p.z<=46&&p.y<46&&(e.supports(goalFloor,ball)||e.supports(goalWalls,ball))&&e.speed(ball).linear<15;}
 e.goal=()=>!fallen&&inGoal();
 e.diagnostics=()=>({heldControls:{...depths},drives:Object.fromEntries(Object.entries(drives).map(([c,d])=>[c,d.snapshot()])),ballPosition:position(ball).toArray(),ballVelocity:vec().copy(ball.body.linvel()).toArray(),ballSpeed:e.speed(ball),ballSupports:[inlet,runway,launchRecess,greenHead,returnLane,receiver,cup,brownHead,goalFloor,goalWalls].filter(o=>e.supports(o,ball)).map(o=>o.id),fallen,insideGoal:inGoal(),controlDuration,selectedControl:selected});
 e.publicText=()=>['red','green','brown'].map(c=>`${c} requested ${depths[c].toFixed(2)} mm; actual ${drives[c].actual().toFixed(2)} mm`).join('; ')+`. Finite-force drives may lag or stall. Requested move duration: ${controlDuration} s. Selected control: ${selected??'none'}.`;
 const oldGesture=e.interface.gesture;
 e.interface.gesture=a=>{
  if(a.type==='pick'){const hit=e.pickPixel(a.x,a.y,true);return Object.values(buttons).some(o=>o.id===hit)?{action:'select_control',control:hit}:null;}
  if(a.type==='release')return selected?{action:'select_control',control:'none'}:null;
  if(a.type==='drag'&&selected){const color=selected.replace('-button','');return{action:'button',color,depth:Math.max(0,Math.min(4,depths[color]+a.dy*20)),duration:controlDuration};}
  return['orbit','zoom'].includes(a.type)?oldGesture(a):null;
 };
 e.interface.controls={hint:'Set the move duration before a press, return, or handle drag. Each is a separate move. Buttons stay held; all three may be held together. Green moves the right Thwomp, launch head and Hammer together. Right-drag orbits; wheel zooms.',buttons:[
  ...['red','green','brown'].flatMap(color=>[{label:`Press ${color}`,action:{action:'button',color,depth:4}},{label:`Return ${color}`,action:{action:'button',color,depth:0}}]),
  ...[.005,.01,.02,.05,.1,1].map(duration=>({label:`Move over ${duration} s`,action:{action:'movement_duration',duration}})),
  ...[.01,.02,.05,.1,.5,1,3].map(duration=>({label:`Wait ${duration} s`,action:{action:'wait',duration}})),{label:'Initial view',action:{action:'front'}}],sliders:[
   {label:'Controller move duration',unit:' s',min:.001,max:5,step:.001,value:1,action:'movement_duration',field:'duration'}]};
 globalThis.epochLate={e,ball,buttons,drives,panels,greenHead,brownHead,hammer,kamek,inlet,runway,returnLane,goalFloor,goalWalls};
 // No hidden settling interval: reset is the real supported inlet snapshot.
 e.interface.render();return e.interface;
}};
