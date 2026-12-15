import RAPIER from './vendor/rapier.mjs';
import {C,COLORS,RELEASE,VELOCITY,Q,basePoints,wallSegment,initial} from './geometry.js';
import {supportedInside} from './retention.js';
let ready;
export async function createSimulation(seed=1,options={}){
 ready??=RAPIER.init();await ready;
 const world=new RAPIER.World({x:0,y:-C.g,z:0});world.timestep=C.dt;
 Object.assign(world.integrationParameters,{numSolverIterations:16,normalizedAllowedLinearError:.0001,normalizedPredictionDistance:.001,maxCcdSubsteps:4});
 const ground=world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
 const table=world.createCollider(RAPIER.ColliderDesc.cuboid(4,.08,4.5).setTranslation(0,-.08,1).setFriction(.28).setRestitution(.99),ground);
 const start=initial(seed);
 const tower=world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(start.position.x,start.position.y,start.position.z).setRotation(start.rotation).setAngvel(start.angular).setAngularDamping(.12).setLinearDamping(.06).setCanSleep(false).setCcdEnabled(true));
 const colliders=[];
 function collider(desc,mass){desc.setMass(mass).setFriction(.35).setRestitution(.06).setRestitutionCombineRule(RAPIER.CoefficientCombineRule.Min);const c=world.createCollider(desc,tower);colliders.push(c);return c;}
 collider(RAPIER.ColliderDesc.convexHull(new Float32Array(basePoints())),.45);
 const floor=collider(RAPIER.ColliderDesc.cylinder(.025,C.tubeRadius).setTranslation(0,C.tubeBottom,0),.035);
 for(let i=0;i<24;i++){
  collider(RAPIER.ColliderDesc.convexHull(new Float32Array(wallSegment(C.tubeRadius,C.tubeBottom,C.tubeRadius,C.tubeTop,i,24))),.14/24);
  collider(RAPIER.ColliderDesc.convexHull(new Float32Array(wallSegment(C.tubeRadius,C.tubeTop,C.rimRadius,C.rimY,i,24))),.23/24);
 }
 let tick=0,time=0,remainder=0,elapsed=0,next=0,readyAt=0,statePhase='active',reason=null,successStable=0,stillTime=0;
 const balls=COLORS.map((c,i)=>({id:c.id,body:null,collider:null,shotAt:null,released:false,stable:0,caught:false,bounced:false,entryTime:null,start:{x:(i-1)*.34,y:C.ballRadius,z:3.55}}));
 const events=[];
 function reachable(ball){if(!ball.body)return true;const p=ball.body.translation(),v=ball.body.linvel();return !ball.caught&&ball.released&&p.y<C.ballRadius+.07&&p.y>C.ballRadius-.03&&Math.hypot(v.x,v.y,v.z)<2.5&&Math.hypot(p.x,p.z)<4;}
 function fire(index){
  if(time+1e-9<readyAt)return;
  const ball=index===undefined?(balls.find(b=>!b.body)??balls.find(reachable)):balls[index-1];
  if(!ball||!reachable(ball))return;
  if(ball.body){ball.start={...ball.body.translation()};world.removeRigidBody(ball.body);}else next++;
  ball.body=world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(ball.start.x,ball.start.y,ball.start.z).setCcdEnabled(true));
  ball.collider=world.createCollider(RAPIER.ColliderDesc.ball(C.ballRadius).setMass(C.ballMass).setFriction(.12).setRestitution(.67),ball.body);
  ball.shotAt=time;ball.released=false;ball.bounced=false;ball.caught=false;ball.stable=0;ball.entryTime=null;readyAt=time+C.reload;events.push({kind:'bounce',ball:ball.id,t:time});
 }
 function transform(p){const o=tower.translation(),q=Q.inverse(tower.rotation());return Q.rotate(q,{x:p.x-o.x,y:p.y-o.y,z:p.z-o.z});}
 function step(){
  tick++;time=tick*C.dt;
  for(const ball of balls){if(!ball.body||ball.released)continue;const p=Math.min(1,(time-ball.shotAt)/C.lift),s=p*p*(3-2*p);ball.body.setNextKinematicTranslation({x:ball.start.x*(1-s)+RELEASE.x*s,y:ball.start.y*(1-s)+RELEASE.y*s,z:ball.start.z*(1-s)+RELEASE.z*s});if(p>=1){ball.body.setTranslation(RELEASE,true);ball.body.setBodyType(RAPIER.RigidBodyType.Dynamic,true);ball.body.setLinvel(options.velocity??VELOCITY,true);ball.body.setAngvel({x:(options.velocity??VELOCITY).z/C.ballRadius,y:0,z:0},true);ball.released=true;events.push({kind:'release',ball:ball.id,t:time});}}
  world.step();
  const supported=supportedInside(world,balls,colliders,b=>{const local=transform(b.body.translation());return local.y>C.tubeBottom+C.ballRadius-.03&&local.y<C.tubeTop-.12&&Math.hypot(local.x,local.z)<C.tubeRadius-C.ballRadius+.022;});
  for(const ball of balls){if(!ball.body||!ball.released)continue;const p=ball.body.translation(),v=ball.body.linvel();
   world.contactPair(ball.collider,table,m=>{if(m.numSolverContacts()>0&&v.y>0){if(!ball.bounced)events.push({kind:'table-bounce',ball:ball.id,t:time,position:{...p}});ball.bounced=true;}});
   if(supported.has(ball)&&ball.bounced){ball.stable+=C.dt;if(ball.entryTime===null)ball.entryTime=time;}else ball.stable=0;
   ball.caught=ball.stable>=C.stable;
   if(p.y<-.7||Math.abs(p.x)>4.3||p.z>5.6||p.z<-3.6){statePhase='failed';reason='A ball left the tabletop.';}
  }
  const w=tower.angvel(),u=tower.linvel(),motion=Math.hypot(w.x,w.y,w.z)+Math.hypot(u.x,u.y,u.z);
  stillTime=motion<.075?stillTime+C.dt:0;
  const matched=balls.every(b=>b.caught);successStable=matched?successStable+C.dt:0;
  if(statePhase==='active'&&successStable>=.08&&motion>.075){statePhase='success';reason='All three bounced balls are retained inside the moving tower.';}
  if(statePhase==='active'&&stillTime>.5){statePhase='failed';reason='The tower came to rest before all three balls were caught.';}
 }
 function ballSnapshot(ball){return{id:ball.id,position:ball.body?{...ball.body.translation()}:ball.start,rotation:ball.body?{...ball.body.rotation()}:{x:0,y:0,z:0,w:1},velocity:ball.body?{...ball.body.linvel()}:null,shotAt:ball.shotAt,stable:ball.stable,caught:ball.caught,bounced:ball.bounced,entryTime:ball.entryTime,local:ball.body?transform(ball.body.translation()):null};}
 return{
  submit(a){if(statePhase!=='active')return{accepted:false,error:'Reset to start another attempt'};if(!a||!['bounce','wait'].includes(a.action)||Object.keys(a).some(k=>!['action','ball'].includes(k))||(a.ball!==undefined&&(!Number.isInteger(a.ball)||a.ball<1||a.ball>3||a.action!=='bounce')))return{accepted:false,error:'Use bounce with an optional ball from 1 to 3, or wait'};if(a.action==='bounce')fire(a.ball);return{accepted:true};},
  advance(dt){if(!Number.isFinite(dt)||dt<0)throw Error('Nonnegative finite dt required');if(statePhase!=='active')return;elapsed+=dt;remainder+=dt;const count=Math.floor((remainder+1e-12)/C.dt);remainder-=count*C.dt;if(Math.abs(remainder)<1e-12)remainder=0;for(let i=0;i<count&&statePhase==='active';i++)step();},
  snapshot(){return{seed,tick,t:time,time:elapsed,next,ready:balls.some(reachable)&&time+1e-9>=readyAt,phase:statePhase,reason,tower:{position:{...tower.translation()},rotation:{...tower.rotation()},velocity:{...tower.linvel()},angular:{...tower.angvel()},rim:Q.rotate(tower.rotation(),{x:0,y:C.rimY,z:0})},balls:balls.map(ballSnapshot),events:events.map(e=>({...e}))};},
  observe(){return{feedback:{},text:null};},status(){return{phase:statePhase,termination:statePhase==='active'?null:reason};},time(){return elapsed;},busy(){return false;},destroy(){world.free();}
 };
}
