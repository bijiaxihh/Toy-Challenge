import {vec,position,rotation,axis,localOf} from './engine.js';
// The two terminal regions are the settled initial upper and lower sections.
// Tracks remain movable and interchangeable, but moving a track cannot move
// the task's destination upstream and bypass the missing middle connection.
export function route(e,rails,wood,ball,{launch,outlet,radius,balls=[ball]}){
 const R=radius,roles={launch:{id:launch.id,site:null},outlet:{id:outlet.id,site:null}};
 const obj=id=>rails.find(p=>p.id===id),held=id=>Object.values(e.hands).some(h=>h?.id===id);
 const geometry=o=>({id:o.id,length:o.length,position:position(o).toArray(),quaternion:rotation(o).toArray()});
 function equivalentAt(o,g){
  if(o.length!==g.length)return false;
  const frame=rotation(obj(g.id)??o);frame.set(...g.quaternion);
  const d=position(o).sub(vec(...g.position)).applyQuaternion(frame.clone().invert());
  const oldLong=vec(1,0,0).applyQuaternion(frame),long=axis(o,vec(1,0,0));
  return Math.abs(d.x)<o.length*.3&&Math.abs(d.y)<R&&Math.abs(d.z)<R&&Math.abs(long.dot(oldLong))>.9;
 }
 function refresh(bearing=[]){for(const role of Object.values(roles)){
  if(!role.site)continue;
  const candidates=rails.filter(o=>!held(o.id)&&equivalentAt(o,role.site));
  // A valid replacement actually carrying the ball takes precedence over
  // another nearby piece. Retain the current member between contacts.
  candidates.sort((a,b)=>Number(bearing.includes(b))-Number(bearing.includes(a))||
   Number(b.id===role.id)-Number(a.id===role.id)||
   position(a).distanceToSquared(vec(...role.site.position))-position(b).distanceToSquared(vec(...role.site.position)));
  role.id=candidates[0]?.id??null;
 }}
 let pending=null,launchState=null,outletState=null,previous=position(ball),unsupported=0,ready=false;
 let test={active:false,stage:0,reason:'Connect the upper section to the lower section, then release the ball at the high open end.',contacts:[],handoffs:[]};
 function cancel(){if(test.active)test={...test,active:false,reason:'Test interrupted. Repair the track and release the ball again.'};pending=null;}
 const oldCanPick=e.canPick;
 e.canPick=(id,hand)=>{cancel();return oldCanPick?.(id,hand)??null;};
 const submit=e.interface.submit;
 e.interface.submit=a=>{if(a.action==='release'){const selected=balls.find(o=>o.id===e.hands[a.hand??e.interface.observe().feedback.activeHand]?.id);if(selected){ball=selected;previous=position(ball);pending={position:position(ball),time:e.interface.time()};}}return submit(a);};
 function downhill(o){const d=axis(o,vec(1,0,0));if(d.y>0)d.negate();return d;}
 function port(o,d){return position(o).addScaledVector(d,o.length/2);}
 function launchOkay(o,p){
  const d=downhill(o),c=position(o),local=localOf(o,p),along=p.clone().sub(c).dot(d);
  if(along>0||along<-o.length/2-R||Math.abs(local.z)>R+25||local.y<0||local.y>70)return null;
  const entrance=port(o,d.clone().negate());
  // Starting in the middle of an already connected upper section is not its
  // open high end, even after same-shape role substitution.
  for(const other of rails){if(other===o||held(other.id))continue;const od=downhill(other);if(od.dot(d)<.8)continue;const end=port(other,od),delta=end.sub(entrance);if(Math.abs(delta.dot(d))<R&&delta.clone().addScaledVector(d,-delta.dot(d)).length()<25&&position(other).sub(entrance).dot(d)<-R)return null;}
  return {id:o.id,position:p.toArray(),forward:d.toArray()};
 }
 const before=e.stepHook;
 e.stepHook=(dt,phase)=>{before?.(dt,phase);if(!ready||phase!=='after')return;
  const p=position(ball),travel=p.clone().sub(previous);previous.copy(p);
  const touched=wood.filter(o=>e.touching(ball,o,.1));
  const bearing=touched.filter(o=>e.supports(o,ball,.15));
  refresh(bearing);
  if(pending&&e.empty()){
   const member=obj(roles.launch.id),eligible=member&&launchOkay(member,pending.position);
   if(!eligible){pending=null;test={...test,active:false,stage:0,reason:'Start at the open high end of the upper target section.'};}
   else if(bearing.some(o=>o===member)){
    launchState=eligible;outletState=null;unsupported=0;pending=null;
    test={active:true,stage:1,reason:'Ball test in progress. Keep both hands off the track.',contacts:[],handoffs:[]};
   }else if(e.interface.time()-pending.time>1){pending=null;test={...test,active:false,stage:0,reason:'The released ball did not enter the upper launch track. Retrieve it and try again.'};}
  }
  if(!test.active)return;if(!e.empty()){cancel();return;}
  for(const o of touched)if(!test.contacts.includes(o.id))test.contacts.push(o.id);
  unsupported=bearing.length?0:unsupported+travel.length();
  const target=obj(roles.outlet.id);
  if(outletState&&outletState.id!==target?.id){outletState=null;test.stage=1;}
  if(bearing.includes(target)){
   if(!outletState){const direction=axis(target,vec(1,0,0));if(direction.dot(travel)<0)direction.negate();outletState={id:target.id,forward:direction.toArray(),entry:p.toArray(),sideExited:false,landedAtEnd:false};test.stage=2;test.handoffs.push({time:e.interface.time(),ball:p.toArray(),outlet:target.id});}
   outletState.geometry=geometry(target);outletState.lastSupport=e.interface.time();
  }
  let whole=false,endTransition=false;
  if(outletState){
   const g=outletState.geometry,d=vec(...outletState.forward),center=vec(...g.position),edge=center.dot(d)+g.length/2;
   const q=rotation(target);q.set(...g.quaternion);const side=vec(0,0,1).applyQuaternion(q),lat=Math.abs(p.clone().sub(center).dot(side));
   const along=p.dot(d)-edge;whole=along>R;
   endTransition=along>=-R&&lat<25/Math.sqrt(2)+R;
   if(lat>25/Math.sqrt(2)+R&&!bearing.includes(target))outletState.sideExited=true;
   outletState.clearance=along-R;outletState.lateral=lat;
  }
  if(whole&&outletState&&!outletState.sideExited&&unsupported<=2*R){test.active=false;test.stage=3;test.reason='The whole ball completed the connection and left the low outlet.';return;}
  const table=e.touching(ball,e.table,.1),floor=e.touching(ball,e.floor,.1);
  // Low native outlets meet the table: landing while a sphere still straddles
  // the actual end is normal. Landing at a missing span or side is not.
  if(table&&endTransition&&outletState&&!outletState.sideExited){outletState.landedAtEnd=true;unsupported=0;}
  else if(table||floor||unsupported>2*R||p.y<-30){test.active=false;test.reason='The ball left the supported route before completing the target outlet. Retrieve it, repair and retry.';}
 };
 e.goal=()=>ready&&test.stage===3;
 e.publicText=()=>test.reason;
 return {start(){roles.launch.site=geometry(launch);roles.outlet.site=geometry(outlet);ready=true;previous=position(ball);},snapshot(){return {ball:ball.id,roles:JSON.parse(JSON.stringify(roles)),test:JSON.parse(JSON.stringify(test)),launchState,outletState,unsupported};}};
}
