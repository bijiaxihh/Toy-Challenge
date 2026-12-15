import {engine,THREE,vec,q,position,rotation} from './engine.js';
import {IMAGE_WIDTH,IMAGE_HEIGHT} from './control-layout.js';
const rodSetup=await(await fetch(new URL('./rods.json',import.meta.url))).json();
const layouts=await(await fetch(new URL('./layouts.json',import.meta.url))).json();
const ID='exploration-hape-pallina';
const WOOD='#dec18b',GREEN='#287f6c';
const COLORS=['#d94a49','#edc244','#6476c7','#77a549'];

// Source-based reduced physical scene, not manufacturer CAD. No stick has a
// preassigned safe/unsafe outcome: all supports are ordinary collision solids.
export default {id:ID,canvas:[IMAGE_WIDTH,IMAGE_HEIGHT],async create({canvas,seed=1}){
 const layout=layouts[(seed-1+layouts.length)%layouts.length];
 const e=await engine(canvas,{
  physicsScale:1000,physicsStep:1/1920,solverIterations:32,contactFrequency:400,
  maxPenetrationMm:.8,auditInterval:1/30,density:650,friction:layout.friction??.35,
  translation:180,rotation:90,moveTime:.35,catchup:.08,releaseTime:.25,
  waitTime:.25,stableTime:.75,normalizedPick:true,handForce:1.5,handTorque:.025,
  tableX:620,tableZ:490,cameraTarget:[0,105,0],distance:560,elevation:23,azimuth:12
 });
 const basket=e.object('basket',GREEN,[0,0,0],q(),true);
 e.cylinder(basket,102,8,[0,4,0],q(),GREEN);
 // Keep the actual bottom collider subset: descending onto a lower stick is
 // legal. Height alone must never be treated as a dropped ball.
 const basketBottom={colliders:basket.colliders.slice()};
 for(const y of [12,228])e.ring(basket,97,104,7,[0,y,0],q(90,0,0),GREEN,48);
 // Straight woven strips form the hourglass and physically support the sticks.
 const bamboo=[];
 for(const direction of [-1,1])for(let i=0;i<16;i++){
  const a=2*Math.PI*i/16,b=a+direction*1.72;
  const start=vec(99*Math.cos(a),15,99*Math.sin(a)),end=vec(99*Math.cos(b),225,99*Math.sin(b));
  const delta=end.clone().sub(start),center=start.clone().add(end).multiplyScalar(.5);
  bamboo.push([start,end]);
  const orient=new THREE.Quaternion().setFromUnitVectors(vec(0,1,0),delta.clone().normalize());
  e.capsule(basket,2.1,delta.length(),center.toArray(),orient,i%2?WOOD:'#e9d0a1');
 }
 const sticks=[],tipAssets=[];
 // Ten ordinary rods enter different physical weave openings. The saved
 // geometry is sampled independently of ball positions and success outcomes.
 for(const {id,center,direction,color} of (layout.geometry??rodSetup).filter(r=>layout.rods.includes(r.id))){
  const orient=new THREE.Quaternion().setFromUnitVectors(vec(0,1,0),vec(...direction));
  const o=e.object(id,WOOD,center,orient);e.cylinder(o,3.3,250);
  for(const sign of [-1,1]){
   const g=new THREE.CylinderGeometry(.00336,.00336,.0331,24),m=new THREE.MeshStandardMaterial({color:COLORS[color],roughness:.7});
   tipAssets.push(g,m);const mesh=new THREE.Mesh(g,m);mesh.position.y=sign*.10855;mesh.userData.piece=id;mesh.castShadow=true;o.group.add(mesh);
  }
  o.body.setLinearDamping(.4);o.body.setAngularDamping(.6);sticks.push(o);
 }
 // Physical setup only. Game predicates are installed after settling.
 e.simulate(2.5);
 const balls=[],ballStarts=layout.balls;
 for(let i=0;i<ballStarts.length;i++){
  const o=e.object('ball-'+(i+1),COLORS[i%COLORS.length],ballStarts[i]);e.sphere(o,layout.radius??14);
  o.body.setLinearDamping(.08);o.body.setAngularDamping(.12);balls.push(o);
 }
 e.simulate(layout.settleSeconds??5);
 // Additional source balls can be loaded through the open top after settling.
 for(const start of layout.addBalls??[]){
  const o=e.object('ball-'+(balls.length+1),COLORS[balls.length%COLORS.length],start);e.sphere(o,layout.radius??14);
  o.body.setLinearDamping(.08);o.body.setAngularDamping(.12);balls.push(o);e.simulate(2);
 }
 const construction=[];
 if(layout.remove){
  const perform=a=>{const result=e.interface.submit(a);if(!result.accepted)throw Error('Setup action rejected: '+JSON.stringify(result));while(e.interface.busy())e.interface.advance(.25);construction.push({action:a,time:e.elapsed,balls:balls.map(b=>({id:b.id,position:position(b).toArray()}))});};
  perform({action:'look',horizontal:55,vertical:30});
  for(const removal of layout.remove){
   const id=removal.replace(/^-/,'');
   const pixel=e.interface.snapshot().objects[id].pixel;
   perform({action:'pick',x:pixel.x/IMAGE_WIDTH,y:pixel.y/IMAGE_HEIGHT,hand:'right'});
   if(e.hands.right?.id!==id)throw Error('Setup pick mismatch '+id);
   const o=e.objects.get(id),v=vec(0,1,0).applyQuaternion(rotation(o)),sign=(v.y>=0?1:-1)*(removal.startsWith('-')?-1:1);
   perform({action:'move',right:v.x*280*sign,lift:v.y*280*sign,away:-v.z*280*sign,duration:1.5});
   if(!outside(o))throw Error('Setup extraction incomplete: '+id);
   perform({action:'release',hand:'right'});perform({action:'wait',duration:.75});
   if(!outside(o))throw Error('Setup rod returned into basket: '+id);
   // Removed pieces have been carried away from this late-game scene, only
   // after the complete collision-resolved extraction above.
   e.world.removeRigidBody(o.body);e.scene.remove(o.group);e.objects.delete(id);sticks.splice(sticks.indexOf(o),1);
  }
  perform({action:'front'});
 }

 // A later, physically reached middle: replay public preparation actions
 // before starting the new task. Keep every ball and guard all balls
 // that were supported before this preparation; never redefine a lost ball away.
 const beforeLate=o=>e.touching(basketBottom,o,.15)||e.touching(e.table,o,.15)||e.touching(e.floor,o,.15);
 const lateProtected=balls.filter(o=>!beforeLate(o));
 const beforeLatePositions=balls.map(o=>({id:o.id,position:position(o).toArray()}));
 if(layout.prepareActions){
  e.stepHook=(_dt,when)=>{if(when==='after')for(const o of lateProtected)if(beforeLate(o))throw Error('Late-middle preparation lost '+o.id);};
  for(const a of layout.prepareActions){
   const result=e.interface.submit(a);if(!result.accepted)throw Error('Late-middle action rejected: '+JSON.stringify(result));
   while(e.interface.busy())e.interface.advance(.02);
   construction.push({action:a,time:e.elapsed,balls:balls.map(b=>({id:b.id,position:position(b).toArray()}))});
  }
  if(!e.empty())throw Error('Late-middle preparation must release both hands');
  for(const id of layout.carryAway??[]){
   const o=e.objects.get(id);if(!o||!outside(o))throw Error('Prepared stick has not fully cleared the basket: '+id);
   e.world.removeRigidBody(o.body);e.scene.remove(o.group);e.objects.delete(id);sticks.splice(sticks.indexOf(o),1);
  }
  e.simulate(1);e.stepHook=null;e.interface.submit({action:'front'});
 }
 const initializedAt=e.elapsed,starts=new Map(sticks.map(o=>[o.id,position(o).toArray()]));
 const originalBalls=balls.map(o=>({id:o.id,position:position(o).toArray()}));
 const onBottom=o=>e.touching(basketBottom,o,.15)||e.touching(e.table,o,.15)||e.touching(e.floor,o,.15);
 const protectedBalls=layout.prepareActions?lateProtected:balls.filter(o=>!onBottom(o));
 let lost=null,extracted=[],checks=0;
 e.canPick=id=>sticks.some(o=>o.id===id)?null:{accepted:false,error:'Handle the sticks; balls and basket are not picked up in this game.'};
 function endpoints(o){const axis=vec(0,1,0).applyQuaternion(rotation(o));return [-125,125].map(n=>position(o).clone().addScaledVector(axis,n));}
 function outside(o){
  const [a,b]=endpoints(o),d=b.clone().sub(a);
  const t=Math.max(0,Math.min(1,-(a.x*d.x+a.z*d.z)/(d.x*d.x+d.z*d.z||1)));
  return Math.hypot(a.x+t*d.x,a.z+t*d.z)>108||Math.min(a.y,b.y)>237||Math.max(a.y,b.y)<0;
 }
 e.stepHook=(dt,when)=>{
  if(when!=='after'||lost)return;checks++;
  for(const o of protectedBalls){
   const surface=e.touching(basketBottom,o,.15)?'basket bottom':e.touching(e.table,o,.15)?'table':e.touching(e.floor,o,.15)?'floor':null;
   if(surface){lost={ball:o.id,time:e.elapsed-initializedAt,surface,reason:'A supported ball landed on the '+surface+'.'};e.fail(lost.reason);break;}
  }
  extracted=sticks.filter(outside).map(o=>o.id);
 };
 e.goal=()=>!lost&&protectedBalls.length>0&&extracted.length>=2&&e.empty()&&e.quiet(protectedBalls,6,.5);
 e.diagnostics=()=>({seed,prototype:'Hape Pallina E5522',experimental:true,
  setup:{construction,layout:layout.name,seconds:initializedAt,ballStarts,beforeLatePositions,settledBalls:originalBalls,stickStarts:Object.fromEntries(starts)},
  protectedBalls:protectedBalls.map(o=>o.id),extracted,lost,checks,
  rodContacts:sticks.map(o=>({rod:o.id,balls:protectedBalls.filter(b=>e.touching(o,b,.2)).map(b=>b.id),supports:protectedBalls.filter(b=>e.supports(o,b,.2)).map(b=>b.id),sticks:sticks.filter(b=>b!==o&&e.touching(o,b,.2)).map(b=>b.id)})),
  contacts:protectedBalls.map(o=>({ball:o.id,sticks:sticks.filter(s=>e.touching(s,o,.2)).map(s=>s.id)})),
  sticks:sticks.map(o=>({id:o.id,endpoints:endpoints(o).map(p=>p.toArray()),outside:outside(o)}))
 });
 const raw=e.interface.snapshot;e.interface.snapshot=()=>({...raw(),time:e.elapsed-initializedAt,sceneTime:e.elapsed-initializedAt});
 e.interface.time=()=>e.elapsed-initializedAt;
 e.publicText=()=> 'Remove two complete sticks without dropping a supported ball. Release and let the balls settle.';
 e.interface.controls.buttons=e.interface.controls.buttons.map(b=>b.action.action==='wait'?{...b,label:'等待 0.25 秒',action:{action:'wait',duration:.25}}:b);
 e.interface.controls.buttons.push({label:'继续当前动作 · N',key:'n',repeat:true,action:{noop:true}});
 const destroy=e.interface.destroy;e.interface.destroy=()=>{tipAssets.forEach(a=>a.dispose());destroy();};
 globalThis.pallina={e,sticks,balls,basket};return e.interface;
}};
