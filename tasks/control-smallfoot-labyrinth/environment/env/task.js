import {engine,vec,q,position,rotation,localOf,THREE,RAPIER,clamp} from './engine.js';
const geometry=await(await fetch(new URL('./geometry.json',import.meta.url))).json();
const [left,top,right,bottom]=geometry.image_bounds;
const point=([x,y])=>[(x-(left+right)/2)*180/(right-left),((top+bottom)/2-y)*180/(bottom-top)];
const photo=([x,y])=>[x*(right-left)/180+(left+right)/2,(top+bottom)/2-y*(bottom-top)/180];
export default {id:'spatial-trajectory-smallfoot-labyrinth',canvas:[960,720],async create({canvas,seed}){
 const e=await engine(canvas,{physicsScale:1000,physicsStep:1/1920,softCcdPrediction:5,contactFrequency:800,solverIterations:48,maxPenetrationMm:.7,density:600,friction:.25,translation:100,rotation:120,moveTime:.65,waitTime:1,stableTime:1,pickable:[],tableX:420,tableZ:400,cameraTarget:[0,25,0],distance:365,elevation:62,azimuth:0});
 const base=e.object('case','#c69254',[0,0,0],q(),true);
 e.box(base,[220,5,215],[0,2.5,0]);
 for(const x of [-107,107])e.box(base,[6,50,215],[x,30,0]);
 for(const z of [-104.5,104.5])e.box(base,[208,50,6],[0,30,z]);
 const frame=e.object('outer-gimbal','#d9b17b',[0,40,0]);frame.body.setBodyType(RAPIER.RigidBodyType.KinematicPositionBased,true);
 for(const x of [-98,98])e.box(frame,[6,9,196],[x,0,0]);
 for(const z of [-95,95])e.box(frame,[190,9,6],[0,0,z]);
 const board=e.object('maze-plate','#ebcc90',[0,40,0],q(-90,0,0));board.body.setBodyType(RAPIER.RigidBodyType.KinematicPositionBased,true);
 e.perforated(board,[[-90,-90],[90,-90],[90,90],[-90,90]],geometry.holes.map(p=>{const[x,y]=point(p);return{x,y,r:geometry.hole_radius_mm};}),3,[0,0,-1.5]);
 const floorHandles=new Set(board.colliders.map(c=>c.handle));
 for(const [a,b] of geometry.walls){const[x,y]=point(a),[xx,yy]=point(b);e.box(board,[Math.hypot(xx-x,yy-y),geometry.wall_width_mm,geometry.wall_height_mm],[(x+xx)/2,(y+yy)/2,geometry.wall_height_mm/2],q(0,0,Math.atan2(yy-y,xx-x)*180/Math.PI),'#dab077');}
 // Complete moving outer lip. It is not an invisible boundary or a route gate.
 for(const x of [-91,91])e.box(board,[2,184,8],[x,0,4]);
 for(const y of [-91,91])e.box(board,[180,2,8],[0,y,4]);
 const sideKnob=e.object('side-knob','#3b3630',[-116,40,0],q(0,0,90),true);e.cylinder(sideKnob,10,12);
 const frontKnob=e.object('front-knob','#3b3630',[0,40,114],q(90,0,0),true);e.cylinder(frontKnob,10,12);
 const start=point(geometry.start),ball=e.object('steel-ball','#abb0b5',[start[0],40+geometry.ball_radius_mm+.05,-start[1]]);e.sphere(ball,geometry.ball_radius_mm);
 ball.body.setLinearDamping(.025);ball.body.setAngularDamping(.025);ball.colliders[0].setDensity(7800/1e9);ball.colliders[0].setRestitution(.06);ball.body.recomputeMassPropertiesFromColliders();ball.material.metalness=.85;ball.material.roughness=.22;
 let side=0,front=0,targetSide=0,targetFront=0,fallen=false,selected=null;
 const oldSubmit=e.interface.submit;
 e.interface.submit=a=>{
  if(a.action==='select'){selected=a.knob;return{accepted:true,error:null};}
  if(a.action==='turn'){
   if(e.interface.busy())return{accepted:false,error:'busy'};
   const result=oldSubmit({action:'wait',duration:a.duration});
   if(result.accepted){targetSide=clamp(a.side,-10,10);targetFront=clamp(a.front,-10,10);}return result;
  }
  if(!['wait','look','front'].includes(a.action))return{accepted:false,error:'Use the two knobs; the ball cannot be held.'};
  return oldSubmit(a);
 };
 let initialKinematicAudit=true;
 e.beforeServo=dt=>{
  const moving=Math.abs(targetSide-side)>1e-10||Math.abs(targetFront-front)>1e-10;
  frame.auditStatic=board.auditStatic=!moving&&!initialKinematicAudit;initialKinematicAudit=false;
  side+=clamp(targetSide-side,-20*dt,20*dt);front+=clamp(targetFront-front,-20*dt,20*dt);
  frame.body.setNextKinematicRotation(q(side,0,0));
  board.body.setNextKinematicRotation(q(side,0,0).multiply(q(0,0,front)).multiply(q(-90,0,0)));
 };
 const localBall=()=>localOf(board,position(ball));
 e.stepHook=(dt,stage)=>{if(stage==='after'&&!fallen&&localBall().z<-geometry.ball_radius_mm-3){fallen=true;e.fail('The ball fell through a hole or off the plate.');}};
 const inFinish=()=>{const p=localBall(),[x,y]=photo([p.x,p.y]),[x0,y0,x1,y1]=geometry.finish_region;return x>=x0&&x<=x1&&y>=y0&&y<=y1;};
 function floorContact(){
  const p=localBall();if(Math.abs(p.z-geometry.ball_radius_mm)>.1)return false;
  const pairs=[];e.world.contactPairsWith(ball.colliders[0],c=>{if(floorHandles.has(c.handle))pairs.push(c);});
  const normal=vec(0,0,1).applyQuaternion(rotation(board));
  for(const c of pairs){const hit=ball.colliders[0].contactCollider(c,e.physical(.05));if(hit&&hit.distance<=e.physical(.05)&&vec().copy(hit.normal2).dot(normal)>.99)return true;}
  return false;
 }
 e.goal=()=>!fallen&&inFinish()&&e.speed(ball).linear<1&&e.speed(ball).angular<.5&&floorContact();
 e.diagnostics=()=>({boardAngles:{side,front,targetSide,targetFront},knobPixels:{side:e.pixel(sideKnob),front:e.pixel(frontKnob)},ballVelocity:vec().copy(ball.body.linvel()).toArray(),ballLocal:localBall().toArray(),ballPhoto:photo(localBall().toArray()),fallen,inFinish:inFinish(),floorContact:floorContact()});
 e.publicText=()=>`Side tilt ${side.toFixed(2)}°, front tilt ${front.toFixed(2)}°. Turn the two knobs to guide the ball to FINISH.`;
 const oldGesture=e.interface.gesture;
 e.interface.gesture=a=>{
  if(a.type==='pick'){const id=e.pickPixel(a.x,a.y,true),knob=id==='side-knob'?'side':id==='front-knob'?'front':null;return knob?{action:'select',knob}:null;}
  if(a.type==='drag'&&selected)return{action:'turn',side:(a.rotate||selected==='side')?Math.round((side+a.dy*10)*20)/20:side,front:(a.rotate||selected==='front')?Math.round((front+a.dx*10)*20)/20:front,duration:.02};
  if(a.type==='release'){selected=null;return null;}
  return ['orbit','zoom'].includes(a.type)?oldGesture(a):null;
 };
 e.interface.controls={hint:'Drag a black knob to turn it. Shift + drag either knob controls both: horizontal = front tilt, vertical = side tilt. Mouse input has 0.05° resolution. Each movement advances 0.02 s. Use the time buttons to let the ball roll. Right-drag orbits; the wheel zooms.',buttons:[
  ...[.01,.05,.1,.5,1].map(duration=>({label:`Advance ${duration} s`,action:{action:'wait',duration}})),
  {label:'Level both knobs',action:{action:'turn',side:0,front:0,duration:.02}},{label:'Initial view',action:{action:'front'}}]};
 // Printed marks are visible scene geometry, and are not queried by the rule.
 const cv=document.createElement('canvas');cv.width=cv.height=1024;const cx=cv.getContext('2d');cx.clearRect(0,0,1024,1024);const ink=await new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>resolve(im);im.onerror=reject;im.src=new URL('./official-ink.png',import.meta.url).href;});cx.drawImage(ink,-left/(right-left)*1024,-top/(bottom-top)*1024,900/(right-left)*1024,900/(bottom-top)*1024);cx.fillStyle='#26221b';cx.font='bold 26px sans-serif';cx.textAlign='center';
 const texpoint=p=>[(p[0]-left)/(right-left)*1024,(p[1]-top)/(bottom-top)*1024];
 for(const [label,p]of []){const[x,y]=texpoint(p);cx.fillText(label,x,y+16);}
 const tx=new THREE.CanvasTexture(cv),print=new THREE.Mesh(new THREE.PlaneGeometry(.18,.18),new THREE.MeshBasicMaterial({map:tx,transparent:true,depthWrite:false,side:THREE.DoubleSide}));print.position.z=.00008;board.group.add(print);
 e.simulate(.25);e.interface.render();return e.interface;
}};
