import {engine,THREE,vec,q,position,rotation,localOf,localPoint} from './engine.js';
import {B,buildPlatform,batchPlatform} from './geometry.js';
const ID='spatial-trajectory-gonge-balanco-red-insert';

export default {id:ID,canvas:[960,900],async create({canvas,seed}){
 const e=await engine(canvas,{physicsScale:1000,physicsStep:1/1920,softCcdPrediction:3,contactFrequency:800,solverIterations:48,
  maxPenetrationMm:.35,density:300,friction:.65,linearDamping:.02,angularDamping:.02,translation:100,rotation:90,
  moveTime:.5,waitTime:1,stableTime:.5,pickable:[],tableX:3000,tableZ:3000,cameraTarget:[0,70,0],distance:800,elevation:62,azimuth:0});
 const board=e.object('balanco-platform','#34373a',[0,65,0]);
 const pieces=buildPlatform(e,board);batchPlatform(board);
 // Diagnostic: fixed timestep + unchanged full independent penetration audit.
 board.body.enableCcd(false);
 // Exact support-plane depth for the actual convex underside vertices. The
 // table is much wider than the platform; fall back near any finite table edge.
 const undersideVertices=pieces.underside.shape.vertices;
 e.auditPairDepth=(a,b)=>{
  if(!((a.handle===pieces.underside.handle&&b.handle===e.table.colliders[0].handle)||
       (b.handle===pieces.underside.handle&&a.handle===e.table.colliders[0].handle)))return;
  const p=pieces.underside.translation(),r=pieces.underside.rotation();
  if(Math.abs(p.x)+350>=1500||Math.abs(p.z)+350>=1500||p.y<=0)return;
  const yx=2*(r.x*r.y+r.w*r.z),yy=1-2*(r.x*r.x+r.z*r.z),yz=2*(r.y*r.z-r.w*r.x);
  let low=Infinity;
  for(let i=0;i<undersideVertices.length;i+=3)
   low=Math.min(low,p.y+yx*undersideVertices[i]+yy*undersideVertices[i+1]+yz*undersideVertices[i+2]);
  return Math.max(0,-low);
 };
 const ball=e.object('steel-ball','#b5bcc1',[0,65+B.floorHeight+B.ballRadius+.05,140]);
 e.sphere(ball,B.ballRadius);ball.material.metalness=.8;ball.material.roughness=.24;
 ball.colliders[0].setDensity(7800/1e9);ball.colliders[0].setFriction(.22);ball.colliders[0].setRestitution(.08);ball.body.recomputeMassPropertiesFromColliders();
 let stance={left:50,forward:0},movement=null,mouseDuration=.5;
 const originalSubmit=e.interface.submit,originalGesture=e.interface.gesture;
 e.interface.submit=a=>{
  if(a.action==='select'){
   if(a.duration!==undefined){if(!Number.isFinite(a.duration)||a.duration<=0)return{accepted:false,error:'Duration must be positive seconds.'};mouseDuration=a.duration;}
   return{accepted:true,error:null};
  }
  if(a.action==='load'){
   if(!Number.isFinite(a.left)||a.left<0||a.left>100||!Number.isFinite(a.forward)||Math.abs(a.forward)>B.footForward||!Number.isFinite(a.duration)||a.duration<=0)
    return{accepted:false,error:'Use left load 0–100 percent, forward pressure -65–65 mm and positive seconds.'};
   const result=originalSubmit({action:'wait',duration:a.duration});
   if(result.accepted)movement={from:{...stance},to:{left:a.left,forward:a.forward},time:0,duration:a.duration};
   return result;
  }
  if(!['wait','look','front'].includes(a.action))return{accepted:false,error:'Control the standing load; the covered ball cannot be picked.'};
  return originalSubmit(a);
 };
 const applied={leftForceN:98.1,rightForceN:98.1,pressurePoints:[]};
 e.beforeServo=dt=>{
  if(movement){
   movement.time=Math.min(movement.duration,movement.time+dt);const u=movement.time/movement.duration,t=u*u*(3-2*u);
   stance={left:movement.from.left+(movement.to.left-movement.from.left)*t,forward:movement.from.forward+(movement.to.forward-movement.from.forward)*t};
   if(u>=1)movement=null;
  }
  applied.leftForceN=B.playerMass*9.81*stance.left/100;applied.rightForceN=B.playerMass*9.81-applied.leftForceN;
  applied.pressurePoints=[];
  for(const [x,f] of [[-B.footX,applied.leftForceN],[B.footX,applied.rightForceN]]){
   const p=localPoint(board,vec(x,30,-stance.forward));applied.pressurePoints.push(p.toArray());
   board.body.addForceAtPoint(vec(0,-f*1000,0),p,true);
  }
 };
 const floorSupport=()=>{
  let normalImpulse=0,contacts=0,minGap=Infinity;
  for(const bc of ball.colliders)e.world.contactPair(pieces.floor,bc,(m,flipped)=>{
   const n=vec().copy(m.normal()).multiplyScalar(flipped?-1:1),up=vec(0,1,0).applyQuaternion(rotation(board));
   for(let i=0;i<m.numContacts();i++)normalImpulse+=Math.max(0,n.dot(up))*m.contactImpulse(i);
   for(let i=0;i<m.numSolverContacts();i++){minGap=Math.min(minGap,m.solverContactDist(i));contacts++;}
  });
  return {contacts,minGap:Number.isFinite(minGap)?minGap:null,normalImpulseKgMmS:normalImpulse,normalForceN:normalImpulse/(1000*e.config.physicsStep)};
 };
 const relations=()=>{
  const p=localOf(board,position(ball)),r=Math.hypot(p.x,p.z),offset=vec().copy(ball.body.translation()).sub(vec().copy(board.body.worldCom()));
  const materialVelocity=vec().copy(board.body.linvel()).add(vec().copy(board.body.angvel()).cross(offset));
  const relative=vec().copy(ball.body.linvel()).sub(materialVelocity);
  return {ballLocal:p.toArray(),radiusMm:r,angleDeg:Math.atan2(p.z,p.x)*180/Math.PI,
   relativeSpeedMmS:relative.length(),insideWholeInnerChannel:r>=B.bossRadius+B.ballRadius-.15&&r<=B.innerWallRadius-B.wallThickness/2-B.ballRadius+.15,
   floorHeightCorrect:Math.abs(p.y-(B.floorHeight+B.ballRadius))<.35};
 };
 let last={};const samples=[];let sampleClock=0,maxBallSpeed=0,maxBoardSpeed=0;
 e.goal=()=>{const a=relations();const s=floorSupport();last={...a,...s};return a.insideWholeInnerChannel&&a.floorHeightCorrect&&a.relativeSpeedMmS<4&&s.normalForceN>0;};
 e.stepHook=(dt,stage)=>{if(stage!=='after')return;
  maxBallSpeed=Math.max(maxBallSpeed,e.speed(ball).linear);maxBoardSpeed=Math.max(maxBoardSpeed,e.speed(board).linear);
  sampleClock+=dt;if(sampleClock>.02-1e-10){sampleClock=0;samples.push({time:e.elapsed+dt,stance:{...stance},boardPosition:position(board).toArray(),boardQuaternion:rotation(board).toArray(),ballPosition:position(ball).toArray(),ballVelocity:{...ball.body.linvel()},...relations()});}
 };
 e.diagnostics=()=>({seed,baseline:B,stance:{...stance},targetStance:movement?.to??{...stance},applied:{...applied},relations:last,
  support:floorSupport(),maxBallSpeedMmS:maxBallSpeed,maxBoardSpeedMmS:maxBoardSpeed,physicalSamples:samples});
 e.publicText=()=>`Left foot ${stance.left.toFixed(1)}%, right foot ${(100-stance.left).toFixed(1)}%; forward pressure ${stance.forward.toFixed(1)} mm. Drag time ${mouseDuration}s. Guide the ball into the innermost channel and let it rest. Waiting holds this stance; wall capture and tilted completion are legal.`;
 e.interface.gesture=a=>{
  if(a.type==='pick')return {action:'select'};
  if(a.type==='drag')return{action:'load',left:Math.round(Math.max(0,Math.min(100,stance.left-a.dx*100))*10)/10,
   forward:Math.round(Math.max(-65,Math.min(65,stance.forward-a.dy*160))*10)/10,duration:mouseDuration};
  return ['orbit','zoom'].includes(a.type)?originalGesture(a):null;
 };
 e.interface.controls={hint:'Drag right to load the right foot; drag up to shift pressure forward. Drag time controls the transition only. Wait holds the current stance. Right-drag orbits; wheel zooms. Load buttons are ordinary force inputs, not board-angle commands.',buttons:[
  ...[.2,.5,1,2].map(duration=>({label:`Drag time ${duration}s`,action:{action:'select',duration}})),
  ...[['Neutral',50,0],['Left 60%',60,0],['Right 60%',40,0],['Forward 30mm',50,30],['Back 30mm',50,-30]].map(([label,left,forward])=>({label,action:{action:'load',left,forward,duration:.5}})),
  ...[.25,1,2,5].map(duration=>({label:`Wait ${duration}s`,action:{action:'wait',duration}})),{label:'Initial view',action:{action:'front'}}]};
 e.interface.render();return e.interface;
}};
