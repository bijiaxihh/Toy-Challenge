import {engine,vec,q,position,rotation,localOf,THREE,RAPIER} from './engine.js';
import {receivingCourse} from './yoshi-course.js';
import {finiteButtonDrive} from './finite-drive.js';
export default {id:'spatial-trajectory-epoch-adventure-wall-wheels',canvas:[960,720],async create({canvas,seed}){
 const e=await engine(canvas,{physicsScale:1000,physicsStep:1/1920,surfaceSweepMm:.5,softCcdPrediction:3,contactFrequency:800,solverIterations:48,maxPenetrationMm:.7,density:1050,friction:.24,translation:100,rotation:120,moveTime:.5,waitTime:1,stableTime:.08,pickable:[],tableX:380,tableZ:200,cameraTarget:[110,70,0],distance:460,elevation:24,azimuth:9});
 const base=e.object('green-base','#28a85b',[115,1,-3],q(),true);e.box(base,[320,2,120]);
 const wall=e.object('brown-wall','#653924',[11,65,-12],q(),true);e.box(wall,[82,130,3]);
 const trim=e.object('wall-top','#965033',[11,133,-7],q(),true);e.box(trim,[82,5,12]);
 const cradles=[],floors=[];
 const floorLinkage=e.object('blue-launch-floor-linkage','#267bc5');
 const locations=[[26.6,16],[6,37],[26.6,60.8],[4.6,86]];
 const guideSource=[[[40.52,18.939005341074818],[40.800000000000004,31.25900534107482],[38.84,37.69900534107482],[34.92,43.85900534107482],[28.76,49.17900534107482],[22.880000000000003,52.53900534107483]],[[-10.160000000000004,43.29900534107482],[-10.440000000000005,53.93900534107482],[-8.760000000000005,60.09900534107482],[-4.560000000000002,66.81900534107481],[1.879999999999999,72.41900534107482],[7.759999999999998,75.49900534107482]],[[40.800000000000004,69.05900534107482],[40.52,79.69900534107482],[38.0,85.85900534107483],[33.24,92.57900534107482],[27.36,97.89900534107483],[20.64,101.25900534107483]],[[-10.440000000000005,90.89900534107483],[-10.440000000000005,101.81900534107483],[-8.480000000000004,108.25900534107483],[-4.280000000000001,115.53900534107483],[1.5999999999999979,121.13900534107482],[8.599999999999998,126.17900534107483]]];
 function segment(o,a,b,width=2.5,depth=22,color){
  const dx=b[0]-a[0],dy=b[1]-a[1];e.box(o,[Math.hypot(dx,dy)+.25,width,depth],[(a[0]+b[0])/2,(a[1]+b[1])/2,0],q(0,0,Math.atan2(dy,dx)*180/Math.PI),color);
 }
 for(let i=0;i<4;i++){
  const [x,y]=locations[i],right=i%2===0,tilt=right?-10:10;
  const cradle=e.object('cradle-'+i,'#925135',[x,y,0],q(),true);
  e.box(cradle,[22,8,2],[0,-3,11.5]);
  e.box(cradle,[2,4,21],[right?10:-10,1,0]);
  // The blue launch surfaces share the physical button linkage.
  const floor=floorLinkage,theta=tilt*Math.PI/180;
  e.box(floor,[17,2,18],[x+Math.sin(theta),y-Math.cos(theta),0],q(0,0,tilt));
  floors.push({floor,collider:floor.colliders.at(-1),index:i,x,y,tilt});cradles.push(cradle);
  // Source curved outer guides; open upper end, finite depth. Their bends guide by contact.
  const curve=e.object('wall-guide-'+i,'#8b4b2e',[0,0,0],q(),true);
  // Traced same-view source outline; concealed lower continuation is vertical.
  const traced=guideSource[i],pts=[[traced[0][0],y-6],...traced];
  const curvePath=new THREE.CatmullRomCurve3(pts.map(p=>vec(p[0],p[1],0)),false,'centripetal');
  const sampled=curvePath.getPoints(40).map(v=>[v.x,v.y]);
  for(let k=0;k<sampled.length-1;k++)segment(curve,sampled[k],sampled[k+1],2.3,23);
 }
 // A genuine open red pipe; the lower outlet and source brown continuation lead to wheel entrance.
 const pipe=e.object('red-through-pipe','#df3434',[43.6,101.82,0],q(),true);
 e.ring(pipe,10,12,13,[0,0,0],q(90,0,0));
 // Source brown extension continues the OUTSIDE of the existing curved guide.
 // The unobserved extra pipe-mouth floor from v017 was an assembly obstruction.
 const chute=e.object('brown-wheel-entrance','#925332',[0,0,0],q(),true);
 const outletA=[40.8,69.06],outletB=[74.4,62.34];
 segment(chute,outletA,outletB,2,18);
 const dx=outletB[0]-outletA[0],dy=outletB[1]-outletA[1],outletRotation=q(0,0,Math.atan2(dy,dx)*180/Math.PI);
 for(const z of [-10.5,10.5])e.box(chute,[Math.hypot(dx,dy)+.25,7,2],[(outletA[0]+outletB[0])/2,(outletA[1]+outletB[1])/2+4,z],outletRotation);
 // Independent paired disc bodies with one shared knob and fixed relative phase.
 const wheels=[];
 for(const [index,x,y]of [[0,106.6,74.66],[1,175.2,86.98]]){
  const wheel=e.object(index?'upper-blue-wheel':'lower-blue-wheel','#247ec7',[x,y,0]);wheel.body.setBodyType(RAPIER.RigidBodyType.KinematicPositionBased,true);
  e.cylinder(wheel,30.8,2,[0,0,-10],q(90,0,0));e.cylinder(wheel,30.8,2,[0,0,10],q(90,0,0));
  e.cylinder(wheel,8,18,[0,0,0],q(90,0,0));
  // Official unlabelled assembly/contents views show six finite bent divider walls.
  // One source-fixed profile for both rotors; hidden thickness/depth remain approximate.
  // Source spec v019: R/angle [[8,0],[22.2,-4],[29.8,-16]], reset phase12, sixfold60.
  for(let k=0;k<6;k++){
   const points=[[8,0],[22.2,-4],[29.8,-16]].map(([r,offset])=>{
    const a=(12+k*60+offset)*Math.PI/180;return[r*Math.cos(a),r*Math.sin(a)];
   });
   for(let j=0;j<points.length-1;j++)segment(wheel,points[j],points[j+1],2,18);
  }
  // Decorative original coin markings give visible rotation cues without answer information.
  for(let k=-2;k<=2;k++)e.sphere(wheel,1.5,[0,k*10,12],'#f2c44f');
  const axle=e.object('wheel-axle-'+index,'#788894',[x,y,-15],q(),true);e.cylinder(axle,2,8,[0,0,0],q(90,0,0));
  wheels.push(wheel);
 }
 const out=e.object('green-wheel-outlet','#1a9852',[222,76.98,0],q(),true);
 e.box(out,[30,2,19],[0,-1,0]);e.box(out,[30,10,2],[0,5,-10.5]);e.box(out,[30,10,2],[0,5,10.5]);
 // Fixed source-registered local Yoshi courses; upstream outlet remains unchanged.
 const {yoshi,branches,supportsBranch,updateReceivingSupport,courses}=receivingCourse(e);
 const button=e.object('brown-button','#804225',[18,7,40]);e.box(button,[14,8,14]);
 // Source-visible interwheel control: thin finite rear shaft and front-only handgrip.
 // Fixed v020 source scope: axis near lower-wheel height; hidden bearing depth approximate.
 const wheelKnob=e.object('wheel-knob','#2584c9',[140.9,74.66,0]);wheelKnob.body.setBodyType(RAPIER.RigidBodyType.KinematicPositionBased,true);
 e.cylinder(wheelKnob,2.5,25,[0,0,.5],q(90,0,0)); // z=-12..13, radial clearance from both rotors
 e.cylinder(wheelKnob,5,23,[0,0,23.5],q(90,0,0)); // z=12..35, entirely before front disc
 const yoshiKnob=e.object('yoshi-knob','#2584c9',[230,17,36]);yoshiKnob.body.setBodyType(RAPIER.RigidBodyType.KinematicPositionBased,true);e.cylinder(yoshiKnob,6,13,[0,0,0],q(90,0,0));
 const ball=e.object('red-ball','#e63337',[29.6,16-3*Math.tan(Math.PI/18)+7/Math.cos(Math.PI/18)+.06,0]);e.sphere(ball,7);ball.colliders[0].setRestitution(.12);ball.body.setLinearDamping(.015);ball.body.setAngularDamping(.025);
 const buttonDrive=finiteButtonDrive(e,floorLinkage,button,ball);
 let depth=0,wheelAngle=0,yoshiAngle=0,move=null,fallen=false,initialAudit=true,selected=null,controlDuration=1;
 // Whole-interval smoothstep maximum speed. Enclosing radii come from the
 // actual finite meshes, including off-axis details, rather than knob angles.
 e.kinematicSpeedBound=()=>{
  if(!move)return 0;
  const rate=1.5/move.duration;
  if(move.type==='button')return 0; // Actual dynamic velocity supplies its sweep bound.
  const index=move.type==='wheels'?1:2;
  const affected=move.type==='wheels'?[...wheels,wheelKnob]:[yoshi,yoshiKnob];
  return rate*Math.abs(move.to[index]-move.from[index])*Math.PI/180*Math.max(...affected.map(o=>o.sweepRadiusMm));
 };
 const oldSubmit=e.interface.submit;
 e.interface.submit=a=>{
  if(a.action==='select_control'){if(e.interface.busy())return{accepted:false,error:'busy'};selected=a.control==='none'?null:a.control;return{accepted:true,error:null};}
  if(a.action==='movement_duration'){if(e.interface.busy())return{accepted:false,error:'busy'};controlDuration=a.duration;return{accepted:true,error:null};}
  if(['button','wheels','yoshi'].includes(a.action)){
   if(e.interface.busy())return{accepted:false,error:'busy'};
   const duration=a.duration??controlDuration;
   const result=oldSubmit({action:'wait',duration});
   if(result.accepted)move={type:a.action,time:0,duration,from:[depth,wheelAngle,yoshiAngle],to:a.action==='button'?[a.depth,wheelAngle,yoshiAngle]:a.action==='wheels'?[depth,a.angle,yoshiAngle]:[depth,wheelAngle,a.angle]};
   return result;
  }
  if(!['wait','look','front'].includes(a.action))return{accepted:false,error:'Use the native button and two knobs; the ball cannot be held.'};
  return oldSubmit(a);
 };
 e.beforeServo=dt=>{
  const kind=move?.type;
  floorLinkage.auditStatic=false;button.auditStatic=false;
  for(const w of wheels)w.auditStatic=kind!=='wheels'&&!initialAudit;
  yoshi.auditStatic=kind!=='yoshi'&&!initialAudit;
  for(const o of[wheelKnob,yoshiKnob])o.auditStatic=!initialAudit;
  initialAudit=false;
  let depthVelocity=0;
  if(move){move.time+=dt;const t=Math.min(1,move.time/move.duration),s=t*t*(3-2*t);depthVelocity=(move.to[0]-move.from[0])*6*t*(1-t)/move.duration;[depth,wheelAngle,yoshiAngle]=move.from.map((v,i)=>v+(move.to[i]-v)*s);if(t===1)move=null;}
  buttonDrive.apply(depth,depthVelocity);
  for(const w of wheels)w.body.setNextKinematicRotation(q(0,0,-wheelAngle));
  yoshi.body.setNextKinematicRotation(q(0,yoshiAngle,0));
  wheelKnob.body.setNextKinematicRotation(q(0,0,-wheelAngle));yoshiKnob.body.setNextKinematicRotation(q(0,0,-yoshiAngle));
 };
 e.stepHook=(dt,stage)=>{if(stage!=='after'||fallen)return;updateReceivingSupport(ball);const p=position(ball);if(p.y<9||Math.abs(p.z)>80){fallen=true;e.fail('The ball fell off the playable course.');}};
 e.goal=()=>!fallen&&branches.some(o=>supportsBranch(o,ball));
 e.diagnostics=()=>({heldControls:{depth,wheelAngle,yoshiAngle},buttonDrive:buttonDrive.snapshot(),ballPosition:position(ball).toArray(),ballVelocity:vec().copy(ball.body.linvel()).toArray(),fallen,controlDuration,selectedControl:selected,supportedRoutes:branches.map(o=>supportsBranch(o,ball))});
 e.publicText=()=>`Brown button requested depth: ${depth.toFixed(2)} mm; actual depth: ${buttonDrive.actual().toFixed(2)} mm (finite force, may lag or stall). Wheel knob: ${wheelAngle.toFixed(1)} degrees. Yoshi knob: ${yoshiAngle.toFixed(1)} degrees. Requested move duration: ${controlDuration} s. Selected control: ${selected??'none'}.`;
 const oldGesture=e.interface.gesture;
 e.interface.gesture=a=>{
  if(a.type==='pick'){const hit=e.pickPixel(a.x,a.y,true);return['brown-button','wheel-knob','yoshi-knob'].includes(hit)?{action:'select_control',control:hit}:null;}
  if(a.type==='release')return selected?{action:'select_control',control:'none'}:null;
  if(a.type==='drag'&&selected==='brown-button')return{action:'button',depth:Math.max(0,Math.min(4,depth+a.dy*20)),duration:controlDuration};
  if(a.type==='drag'&&selected==='wheel-knob')return{action:'wheels',angle:wheelAngle+a.dx*360,duration:controlDuration};
  if(a.type==='drag'&&selected==='yoshi-knob')return{action:'yoshi',angle:yoshiAngle+a.dx*360,duration:controlDuration};
  return ['orbit','zoom'].includes(a.type)?oldGesture(a):null;
 };
 e.interface.controls={hint:'Press and return are separate moves. Set the visible move duration before dragging a handle or adjusting an angle slider. Controls stay held. Right-drag orbits; wheel zooms.',buttons:[
  {label:'Press brown button',action:{action:'button',depth:4,duration:.005}},
  {label:'Return brown button',action:{action:'button',depth:0,duration:.02}},
  ...[.1,.5,1,3].map(duration=>({label:`Wait ${duration} s`,action:{action:'wait',duration}})),
  {label:'Initial view',action:{action:'front'}}],sliders:[
  {label:'Controller move duration',unit:' s',min:.001,max:5,step:.001,value:1,action:'movement_duration',field:'duration'},
  {label:'Brown button target',unit:' mm',min:0,max:4,step:.1,value:0,action:'button',field:'depth'},
  {label:'Wheel knob target',unit:'°',min:-720,max:720,step:1,value:0,action:'wheels',field:'angle'},
  {label:'Yoshi knob target',unit:'°',min:-720,max:720,step:1,value:0,action:'yoshi',field:'angle'}]};
 globalThis.epochAdventure={e,ball,floors,floorLinkage,button,buttonDrive,wheels,yoshi,branches,courses};
 e.simulate(.2);e.interface.render();return e.interface;
}};
