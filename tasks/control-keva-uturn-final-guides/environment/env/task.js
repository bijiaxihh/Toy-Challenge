import {engine,vec,q,position,rotation,localOf,axis,THREE} from './engine.js';
const L=114.3,W=19.05,T=6.35,R=9;
export default {id:'spatial-path-keva-uturn-final-guides',canvas:[960,720],async create({canvas,seed}){
 const e=await engine(canvas,{physicsScale:1000,physicsStep:1/960,solverIterations:32,contactFrequency:240,softCcdPrediction:1,maxPenetrationMm:.7,auditInterval:1/60,translation:80,rotation:60,moveTime:1,catchup:.25,releaseTime:.25,waitTime:1,stableTime:.05,normalizedPick:true,handForce:8,handTorque:.15,handFrequency:60,density:650,friction:.45,tableX:800,tableZ:600,cameraTarget:[0,18,0],distance:720,elevation:54,azimuth:0});
 const planks=[],role={},initial={};
 function plank(id,pos,quat=q(),size=[L,T,W]){const o=e.object(id,'#d8b47b',pos,quat);e.box(o,size);o.size=size;planks.push(o);initial[id]={position:pos,quaternion:quat.toArray(),size};return o;}
 function stack(id,x,z,n,yaw=90){for(let i=0;i<n;i++)plank(id+'-'+i,[x,(i+.5)*T,z],q(0,yaw,0));}
 // Ordinary independent plank stacks, no joints or fixed wooden bodies.
 for(let k=0;k<3;k++)stack('incoming-foot-'+k,k===2?47:-171.45+k*L,-42,4-k);
 const slope=-Math.atan(T/L)*180/Math.PI;
 role.start=plank('incoming-upper',[-115.8,4*T+1,-42],q(0,0,slope));
 // The final floor is loose; its two side rails rest on the crosswise feet.
 role.missing=plank('loose-floor',[-170,T/2,160]);
 for(let k=0;k<2;k++)for(const side of [-1,1])plank('incoming-rail-'+k+'-'+side,[-114.3+k*L-(k===0?1.5:0),(5-k)*T+1,-42+side*((W+T)/2+4)],q(0,0,slope),[L,W,T]);
 // Turn platform: six adjacent whole planks, inclined across the return.
 for(const side of [-1,1])stack('turn-foot-'+side,114.3+W/2,side*44,side<0?2:1,0);
 const platformPitch=Math.atan(T/88)*180/Math.PI;
 for(let k=0;k<6;k++)plank('platform-'+k,[69.675+k*W,2*T+1,0],q(platformPitch).multiply(q(0,90,0)));
 // Return: a gentle descending plank and a final plank resting on the table.
 stack('return-high-foot',57.15,85,1);
 role.returnNear=plank('return-upper',[0,T+1,42],q(0,0,-slope));
 role.exit=plank('return-exit',[-115.8,T/2,42]);
 for(let k=0;k<2;k++)for(const side of [-1,1])plank('return-rail-'+k+'-'+side,[-114.3+k*L-(k===0?1.5:0),(k?T+1:T/2)+(W-T)/2,42+side*((W+T)/2+4)],q(0,0,k?-slope:0),[L,W,T]);
 role.guideA=plank('loose-guide-a',[-30,T/2,160]);role.guideB=plank('loose-guide-b',[110,T/2,160]);
 const ball=e.object('blue-ball','#2477d5',[-225,R,80]);e.sphere(ball,R);ball.body.setLinearDamping(0);ball.body.setAngularDamping(0);ball.colliders[0].setDensity(850/1000**3);ball.colliders[0].setFriction(.35);ball.colliders[0].setRestitution(.12);ball.body.recomputeMassPropertiesFromColliders();
 let ready=false,test={active:false,stage:0,reason:'Set the course and release the ball at the high incoming end.',contacts:[],maxAirTime:0},pending=false,lastContact=0,ballMinGap=Infinity,maxPenetration=0;
 function woodContacts(){return planks.filter(p=>e.touching(ball,p,.15)).map(p=>p.id);}
 function gapToBox(p){const v=localOf(p,position(ball)),s=p.size,delta=vec(Math.max(0,Math.abs(v.x)-s[0]/2),Math.max(0,Math.abs(v.y)-s[1]/2),Math.max(0,Math.abs(v.z)-s[2]/2));return delta.length()-R;}
 function cancel(){if(test.active){test.active=false;test.reason='Test interrupted by a hand. Place and release the ball again.';}pending=false;}
 e.canPick=()=>{cancel();return null;};
 const submit=e.interface.submit;
 e.interface.submit=a=>{if(a.action==='release'&&e.hands[a.hand??e.interface.observe().feedback.activeHand]?.id==='blue-ball')pending=true;return submit(a);};
 // Discover functional segments from shape, contacts and motion. Uniform wood
 // has no permanent start/floor/return/exit identity and no marked forward face.
 const unit=[vec(1,0,0),vec(0,1,0),vec(0,0,1)];
 function shape(o){
  const axes=unit.map(v=>axis(o,v)),half=o.size.map(v=>v/2),center=position(o);
  let vertical=0;for(let i=1;i<3;i++)if(Math.abs(axes[i].y)>Math.abs(axes[vertical].y))vertical=i;
  const up=axes[vertical].clone();if(up.y<0)up.negate();
  const long=axes[0].clone(),side=vec().crossVectors(long,up).normalize();
  const width=half.reduce((v,h,i)=>v+h*Math.abs(axes[i].dot(side)),0);
  return {o,axes,half,center,up,long,side,height:half[vertical],width};
 }
 function extent(g,dir){return g.half.reduce((v,h,i)=>v+h*Math.abs(g.axes[i].dot(dir)),0);}
 function pointOn(g,p){const d=p.clone().sub(g.center);return {along:d.dot(g.long),up:d.dot(g.up),side:d.dot(g.side)};}
 function releaseSegment(p,geometries){
  const choices=[];
  for(const g of geometries){if(g.up.y<.5||Math.abs(g.long.y)>.7)continue;const v=pointOn(g,p);
   if(Math.abs(v.along)>g.half[0]+R||Math.abs(v.side)>g.width+R||v.up<g.height||v.up>g.height+R+15)continue;
   choices.push({g,gap:Math.abs(v.up-g.height-R)});
  }
  choices.sort((a,b)=>a.gap-b.gap);
  for(const {g}of choices){
   const downhill=vec(0,-1,0).addScaledVector(g.up,g.up.y),forward=g.long.clone(),delta=p.clone().sub(g.center);
   if(Math.abs(forward.dot(downhill))>1e-4){if(forward.dot(downhill)<0)forward.negate();}
   else if(delta.dot(forward)>0)forward.negate();
   if(delta.dot(forward)>0)continue;
   return {id:g.o.id,origin:p.clone(),center:g.center.clone(),forward,side:vec().crossVectors(forward,g.up).normalize(),up:g.up.clone()};
  }return null;
 }
 let previousBall=position(ball),launch=null,outlet=null,incomingContact=false,unsupportedTravel=0;
 function discoverOutlet(g,p,travel){
  const forward=g.long.clone();if(forward.dot(travel)<0)forward.negate();
  if(forward.dot(launch.forward)>=0)return null;
  return {forward,side:vec().crossVectors(forward,g.up).normalize(),line:p.clone(),members:[],terminal:[],handoffs:[],lastSupportAt:null,wholeBallBeyond:false};
 }
 function outletEdge(){return Math.max(...outlet.terminal.map(g=>g.edge));}
 e.stepHook=(_dt,stage)=>{if(stage!=='after'||!ready)return;const now=e.interface.time(),p=position(ball),cs=woodContacts(),gs=planks.map(shape);
  const travel=p.clone().sub(previousBall);previousBall.copy(p);
  const gap=Math.min(...planks.map(gapToBox));ballMinGap=Math.min(ballMinGap,gap);maxPenetration=Math.max(maxPenetration,-gap);
  if(pending&&e.empty()){
   pending=false;incomingContact=false;unsupportedTravel=0;outlet=null;launch=releaseSegment(p,gs);
   if(launch){test={active:true,stage:1,reason:'The ball is rolling. Keep the course free-standing.',contacts:[],maxAirTime:0};lastContact=now;}
   else test={active:false,stage:0,reason:'Release the ball at the open high end of the incoming channel.',contacts:[],maxAirTime:0};
  }
  if(!test.active)return;if(!e.empty()){cancel();return;}
  for(const id of cs)if(!test.contacts.includes(id))test.contacts.push(id);
  if(cs.length)lastContact=now;test.maxAirTime=Math.max(test.maxAirTime,now-lastContact);
  const supported=gs.filter(g=>cs.includes(g.o.id)&&pointOn(g,p).up>=g.height-.2&&e.supports(g.o,ball,.2));
  if(supported.length&&p.clone().sub(launch.origin).dot(launch.forward)>=-R)incomingContact=true;
  if(incomingContact&&!outlet&&travel.dot(launch.forward)<0&&Math.abs(p.clone().sub(launch.origin).dot(launch.side))>=2*R){
   for(const g of supported){if(Math.abs(g.long.dot(launch.forward))<.7||Math.abs(pointOn(g,p).side)>g.width)continue;outlet=discoverOutlet(g,p,travel);if(outlet){test.stage=3;break;}}
  }
  if(outlet){
   // Only surfaces which really carried the returning ball participate.
   // Side contacts, neighbouring branches and unused wood do not extend it.
   // A new bearing surface must actually receive the ball over its top-face
   // width. A slanted side/corner brush can have an upward contact normal while
   // the ball remains outside that face; it is not a new path segment. Keep the
   // edge contacts of an already established segment while the ball rolls off.
   const carried=supported.filter(g=>Math.abs(g.long.dot(outlet.forward))>=.7&&(outlet.members.includes(g.o.id)||Math.abs(pointOn(g,p).side)<=g.width));
   if(carried.length){
    for(const g of carried)if(!outlet.members.includes(g.o.id))outlet.members.push(g.o.id);
    const changed=carried.map(g=>g.o.id).join('|')!==outlet.terminal.map(g=>g.id).join('|');
    // Retain the last actual support geometry at departure, not the later
    // motion of wood the ball has already passed. Real support handoffs replace it.
    outlet.terminal=carried.map(g=>({id:g.o.id,edge:g.center.dot(outlet.forward)+extent(g,outlet.forward),position:g.center.toArray(),quaternion:rotation(g.o).toArray(),size:[...g.o.size]}));
    outlet.lastSupportAt=now;
    if(changed)outlet.handoffs.push({time:now,ball:p.toArray(),supports:carried.map(g=>g.o.id),edge:outletEdge()});
   }
   outlet.wholeBallBeyond=p.dot(outlet.forward)-R>outletEdge();
  }
  // A finite ball may bridge a small seam or hop over wood. Traversing an
  // unsupported span longer than its diameter is not this supported ball run.
  const overWood=gs.some(g=>{const v=pointOn(g,p);return v.up>=g.height-R&&v.up<=g.height+R+15&&Math.abs(v.along)<=g.half[0]+R&&Math.abs(v.side)<=g.width+R;});
  unsupportedTravel=overWood?0:unsupportedTravel+travel.length();
  if(unsupportedTravel>2*R||e.touching(ball,e.table,.1)||e.touching(ball,e.floor,.1)||p.y<-30){
   // Do not score a normal seam while the next support is still being reached.
   // Confirm departure only once the ball lands or leaves the allowed seam span;
   // a real handoff before that updates the terminal face above.
   test.active=false;
   if(outlet?.wholeBallBeyond){test.stage=4;test.reason='The whole ball completed the incoming channel, turn and return exit.';}
   else test.reason='The ball left the supported course before the return exit. Retrieve it, repair and try again.';
  }
 };
 e.goal=()=>ready&&test.stage===4;
 e.diagnostics=()=>({seed,discoveredRoute:{launch:launch?{...launch,origin:launch.origin.toArray(),center:launch.center.toArray(),forward:launch.forward.toArray(),side:launch.side.toArray(),up:launch.up.toArray()}:null,outlet:outlet?{...outlet,forward:outlet.forward.toArray(),side:outlet.side.toArray(),line:outlet.line.toArray(),edge:outletEdge()}:null,incomingContact,unsupportedTravel},test:{...test,contacts:[...test.contacts]},initial,geometry:{L,W,T,R},ballMinGap,maxPenetration,role:Object.fromEntries(Object.entries(role).map(([k,o])=>[k,o.id]))});
 e.publicText=()=>test.reason;
 e.simulate(2);ready=true;
 return e.interface;
}};
