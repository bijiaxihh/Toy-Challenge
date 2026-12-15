import {IMAGE_WIDTH,IMAGE_HEIGHT} from './control-layout.js';
import {engine,THREE,RAPIER,vec,q,position,rotation,axis,localOf,localPoint,clamp} from './engine.js';

const ID='exploration-pneumatic-routing';
export default {id:ID,canvas:[IMAGE_WIDTH,IMAGE_HEIGHT],async create({canvas,seed=1}){
 const sign=seed%2?1:-1,initialPitch=sign*23;
 const baseZ=-65-sign*15,baseY=140-Math.sqrt(115*115-15*15);
 const e=await engine(canvas,{physicsScale:1000,contactFrequency:800,solverIterations:64,
  translation:150,rotation:240,moveTime:.65,catchup:.35,releaseTime:.45,waitTime:1,
  handForce:35,handTorque:1.2,handAngularFrequency:180,stableTime:.7,density:650,friction:.55,
  physicsStep:1/1200,softCcdPrediction:3,auditSnapshots:true,maxPenetrationMm:1,
  normalizedPick:true,distance:650,elevation:18,azimuth:12,cameraTarget:[0,115,-15],
  tableX:580,tableZ:480,pickable:['pin','barrel','rod','load','tray']});
 const S=e.physical(1);
 e.world.integrationParameters.numInternalPgsIterations=4;
 const base=e.object('base','#5c6470',[0,0,0],q(),true);
 e.box(base,[230,12,230],[0,6,-20]);
 // The broad cross-member supports the two guide rails. It is part of the
 // lift mast, not a task-added visibility screen.
 for(const x of [-75,75])e.box(base,[18,250,22],[x,137,-8]);
 e.box(base,[168,60,14],[0,112,-8]);
 e.box(base,[168,15,35],[0,250,-8]);
 for(const x of [-55,55]){
  e.box(base,[18,13,18],[x,18.5,-100]);
  e.cylinder(base,5,225,[x,137.5,-100]);
  e.box(base,[14,10,110],[x,243,-55]);
 }
 // Physical lower and upper stop surfaces for the sliding carriage.
 for(const x of [-55,55]){
  e.box(base,[22,10,22],[x,130,-100]);
  e.box(base,[22,10,22],[x,217,-100]);
 }
 const tray=e.object('tray','#378cab',[0,140,-65]);
 for(const x of [-55,55]){
  e.ring(tray,5.6,10,24,[x,7,-35],q(90,0,0),undefined,16);
  e.box(tray,[12,12,130],[x,18,40]);
 }
 e.box(tray,[125,6,80],[0,18,90]);
 // Fork cheeks have open bores all the way through; the pin has no hidden
 // attachment joint. Rod-eye forces can reach the tray only through contact.
 for(const x of [-14,14]){
  e.ring(tray,6,12,6,[x,0,0],q(0,90,0),undefined,24);
  e.box(tray,[6,12,26],[x,12,7]);
 }
 e.box(tray,[34,8,18],[0,21,15]);
 const guide=e.world.createImpulseJoint(RAPIER.JointData.prismatic(vec(0,140,-65).multiplyScalar(S),vec(),vec(0,1,0)),base.body,tray.body,true);
 guide.setContactsEnabled(true);guide.setLimits(0,48*S);

 const barrel=e.object('barrel','#d1b13f',[0,baseY,baseZ],q(initialPitch,0,0));
 // Hollow cylinder body, bottom bearing and rod gland. The hollow bore is
 // represented by the same finite annular geometry that is rendered.
 e.ring(barrel,8,14,70,[0,48,0],q(90,0,0),undefined,24);
 e.cylinder(barrel,14,8,[0,9,0]);
 e.ring(barrel,4.8,14,8,[0,87,0],q(90,0,0),'#a9adb1',24);
 e.ring(barrel,4.5,10,22,[0,0,0],q(0,90,0),'#a9adb1',16);
 e.cylinder(base,4,42,[0,baseY,baseZ],q(0,0,90),'#d7dadd');
 for(const x of [-19,19])e.box(base,[6,25,24],[x,baseY,baseZ]);
 const pivot=e.world.createImpulseJoint(RAPIER.JointData.revolute(vec(0,baseY,baseZ).multiplyScalar(S),vec(),vec(1,0,0)),base.body,barrel.body,true);
 pivot.setContactsEnabled(false);pivot.setLimits(-.55,.55);
 pivot.configureMotorModel(RAPIER.MotorModel.ForceBased);
 pivot.configureMotorVelocity(0,.02*1000*1000);

 const rodPoint=localPoint(barrel,vec(0,115,0));
 const rod=e.object('rod','#c3c8ce',rodPoint.toArray(),rotation(barrel));
 e.cylinder(rod,4,84,[0,-48,0]);
 e.cylinder(rod,7.5,5,[0,-89,0]);
 e.ring(rod,6,11,9,[0,0,0],q(0,90,0),'#e1c34d',24);
 const piston=e.world.createImpulseJoint(RAPIER.JointData.prismatic(vec(0,115,0).multiplyScalar(S),vec(),vec(0,1,0)),barrel.body,rod.body,true);
 piston.setContactsEnabled(false);piston.setLimits(0,52*S);

 const pin=e.object('pin','#df6654',[0,140,-65],q(0,0,sign*90));
 e.cylinder(pin,4,54);
 e.cylinder(pin,9,5,[0,29.5,0]);
 // Head side reverses in the paired instance; the head physically cannot
 // pass through either fork bore.
 const load=e.object('load','#e38130',[-155,16,85]);
 e.box(load,[30,30,30]);
 for(const z of [-15.3,15.3])e.box(load,[24,8,.6],[0,0,z],q(),'#f3bb54');

 const pump=e.object('pump','#be4738',[145,0,30],q(),true);
 e.box(pump,[48,12,65],[0,8,0]);
 e.ring(pump,5,12,55,[0,42,0],q(90,0,0),undefined,24);
 const plunger=e.object('plunger','#b6bcc2',[145,0,30]);
 plunger.body.setBodyType(RAPIER.RigidBodyType.KinematicPositionBased,true);
 e.cylinder(plunger,4,35,[0,78,0]);
 e.box(plunger,[45,7,12],[0,98,0],q(),'#323f4c');
 const valve=e.object('valve','#ad4436',[118,30,-22],q(),true);
 e.cylinder(valve,8,15);e.box(valve,[27,5,8],[0,10,0],q(),'#343c45');
 const tubeMat=new THREE.MeshStandardMaterial({color:'#3e83a0',roughness:.75});
 let hose;
 function updateHose(){
  if(hose){e.scene.remove(hose);hose.geometry.dispose();}
  const end=localPoint(barrel,vec(10,15,0)).multiplyScalar(.001);
  const points=[vec(.145,.033,.03),vec(.138,.035,-.022),vec(.108,.03,-.05),vec(.04,.035,-.10),end];
  hose=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),32,.0026,8,false),tubeMat);e.scene.add(hose);
 }
 let gas=1.6,exhaust=false,pumpMotion=0,pumpedVolume=0,pumpStroke=null;
 const deadVolume=1.6,areaMm2=50,strokeVolume=2.5;
 function extension(){return Math.max(0,localOf(barrel,position(rod)).y-115);}
 function pressure(){return exhaust?0:Math.max(0,101325*(gas/(deadVolume+areaMm2*extension()/1000)-1));}
 e.stepHook=(dt,when)=>{
  if(when!=='before')return;
  if(pumpStroke){
   pumpStroke.elapsed+=dt;
   const t=pumpStroke.elapsed,smooth=x=>{const u=clamp(x,0,1);return u*u*(3-2*u);};
   const depth=25*pumpStroke.stroke*(t<.35?smooth(t/.35):1-smooth((t-.35)/.3));
   const volume=strokeVolume*Math.max(0,depth-pumpStroke.depth)/25;
   gas+=volume;pumpedVolume+=volume;pumpStroke.depth=depth;
   plunger.body.setNextKinematicTranslation(vec(145,-depth,30).multiplyScalar(S));
   if(t>=.65)pumpStroke=null;
  }
  if(exhaust)gas+=(deadVolume+areaMm2*extension()/1000-gas)*Math.min(1,dt*20);
  const force=axis(barrel,vec(0,1,0)).multiplyScalar(Math.min(pressure(),300000)*areaMm2/1e6*1000);
  rod.body.addForce(force,true);barrel.body.addForce(force.clone().negate(),true);
  pumpMotion=Math.max(0,pumpMotion-dt);
 };
 e.customSubmit=a=>{
  if(a.action==='pump'){
   const stroke=a.stroke??1;pumpStroke={stroke,elapsed:0,depth:0};pumpMotion=.65;
   return e.interface.submit({action:'wait',duration:1.4});
  }
  if(a.action==='valve'){
   exhaust=Boolean(a.open);valve.body.setRotation(q(0,exhaust?90:0,0),true);
   return e.interface.submit({action:'wait',duration:.4});
  }
  return {accepted:false,error:'Unknown action'};
 };
 function bearingFit(){
  const p=position(pin),d=axis(pin,vec(0,1,0)).normalize();
  if(![...p.toArray(),...d.toArray()].every(Number.isFinite))return false;
  if(Math.abs(d.x)<.985)return false;
  for(const [object,center,half] of [[tray,vec(-14,0,0),3],[tray,vec(14,0,0),3],[rod,vec(),4.5]]){
   const c=localPoint(object,center),normal=axis(object,vec(1,0,0)).normalize(),parallel=clamp(Math.abs(normal.dot(d)),0,1);
   if(!Number.isFinite(parallel)||parallel<.985)return false;
   // Test the actual 24 aperture half-planes at both finite bore faces.
   // The shaft/plane intersection is an ellipse for an oblique shaft.
   // 0.08 mm is a numerical contact allowance from an independent fixture
   // calibrated up to the declared 15 N pneumatic ceiling (not this task).
   for(const side of [-1,1]){
    const face=c.clone().addScaledVector(normal,side*half);
    const axial=face.clone().sub(p).dot(normal)/normal.dot(d);
    if(!Number.isFinite(axial)||Math.abs(axial)+4*Math.sqrt(Math.max(0,1-parallel*parallel))/parallel>27)return false;
    const offset=p.clone().addScaledVector(d,axial).sub(face);
    for(let i=0;i<24;i++){
     const a=(i+.5)*2*Math.PI/24,m=axis(object,vec(0,Math.sin(a),-Math.cos(a))).normalize();
     const ellipse=4*Math.sqrt(1+(m.dot(d)/parallel)**2);
     const extent=offset.dot(m)+ellipse;
     if(!Number.isFinite(extent)||extent>6*Math.cos(Math.PI/24)+.08)return false;
    }
   }
  }
  return true;
 }
 e.goal=()=>e.empty()&&bearingFit()&&position(tray).y>187&&position(load).y>220&&
  e.supports(tray,load,.12)&&e.quiet([tray,rod,pin,load],4,.2)&&pressure()>1000;
 e.diagnostics=()=>({seed,initialPitch,baseAnchor:[0,baseY,baseZ],gas,pressure:pressure(),exhaust,extension:extension(),pumpedVolume,bearingFit:bearingFit(),
  eye:position(rod).toArray(),fork:position(tray).toArray(),pinHead:localPoint(pin,vec(0,29.5,0)).toArray(),
  supported:e.supports(tray,load,.12),pumpMotion});
 const render=e.interface.render;
 e.interface.render=()=>{updateHose();render();};
 const destroy=e.interface.destroy;
 e.interface.destroy=()=>{hose?.geometry.dispose();tubeMat.dispose();destroy();};
 e.interface.controls.buttons.push({label:'压泵一行程',action:{action:'pump',stroke:1}},
  {label:'打开排气阀',action:{action:'valve',open:true}},{label:'关闭排气阀',action:{action:'valve',open:false}},
  {label:'前后微调 +1°',action:{action:'rotate',pitch:1}},{label:'前后微调 −1°',action:{action:'rotate',pitch:-1}},
  {label:'向左 10 mm',action:{action:'move',right:-10}},{label:'向右 10 mm',action:{action:'move',right:10}},
  {label:'查看背侧',action:{action:'look',horizontal:110,vertical:12}});
 const gesture=e.interface.gesture;
 e.interface.gesture=a=>{
  if(a.type==='pick'){
   const id=e.pickPixel(a.x,a.y,true);
   if(id==='pump'||id==='plunger')return {action:'pump',stroke:1};
   if(id==='valve')return {action:'valve',open:!exhaust};
  }
  return gesture(a);
 };
 e.simulate(.6);return e.interface;
}};
