import {vec,position,rotation,localPoint,axis,localOf} from './engine.js';
import {G} from './geometry.js';
import {grooveTriangles,treadTriangles,relativeTriangles,finiteSurfaceGap} from './wheel-groove.js';

// All checks use the current finite parts and actual per-wheel contacts.
// Targets from reset are intentionally absent: rebuilding and equivalent parts
// remain legal. This observer never changes poses, velocities or constraints.
export function evaluateRailway(e,{tracks,supports,vehicle}){
 const owners=new Map();for(const o of [...tracks,...supports,e.table,e.floor,...vehicle.wheels,vehicle.body])for(const c of o.colliders)owners.set(c.handle,o);
 const material=[...tracks,...supports],wheels=vehicle.wheels;
 const floors=new Map(tracks.map(t=>[t.id,grooveTriangles(t,G.depth-G.grooveDepth)])),treads=new Map(wheels.map(w=>[w.id,treadTriangles(w)]));
 const pose=o=>({position:position(o).toArray(),quaternion:rotation(o).toArray()});
 let latest={},route=null,completed=null,lastTime=0,initialPairs=null,observedSubsteps=0,events=[];
 function wheelGeometry(w,railway){
  const wp=pose(w),relations=[];
  for(const t of railway){
   // Broad rejection only; the exact finite triangle overlap below handles
   // endpoints, seams, curved segments and the actual rounded wheel shape.
   const local=localOf(t,position(w)),p=t.path.P(t.path.along(local.x,local.z));
   if(Math.hypot(local.x-p[0],local.z-p[1])>G.width/2+G.wheelRadius+G.wheelWidth)continue;
   const gap=finiteSurfaceGap(relativeTriangles(treads.get(w.id),wp,pose(t)),floors.get(t.id),G.grooveDepth);
   if(gap)relations.push({id:t.id,...gap});
  }
  return relations;
 }
 const inChannel=relations=>relations.some(r=>r.lipClearance>=-.05&&r.distance>=-e.config.maxPenetrationMm);

 const pairKey=(a,b)=>[`${a.id}:${a.end}`,`${b.id}:${b.end}`].sort().join('|');
 const end=(o,i)=>{const d=o.ends[i];return {object:o,index:i,kind:d.kind,point:localPoint(o,vec(...d.point)),out:axis(o,vec(...d.out)),normal:axis(o,vec(...d.normal)),up:axis(o,vec(0,1,0))};};
 function connection(a,b){
  const male=a.kind==='male'?a:b,female=a.kind==='female'?a:b;
  if(male.kind===female.kind)return null;
  const center=male.point.clone().addScaledVector(male.out,G.headOffset),socket=female.point.clone().addScaledVector(female.out,-G.headOffset);
  let maxRadius=0,lowest=Infinity,highest=-Infinity,voidViolation=-Infinity,insideMin=Infinity,insideMax=-Infinity;
  for(let i=0;i<48;i++)for(const y of [0,G.depth]){
   const angle=i*Math.PI*2/48,p=center.clone().addScaledVector(male.out,G.headRadius*Math.cos(angle)).addScaledVector(male.normal,G.headRadius*Math.sin(angle)).addScaledVector(male.up,y),d=p.sub(socket);
   const du=d.dot(female.out),v=d.dot(female.normal),u=du-G.headOffset,radius=Math.hypot(du,v);
   maxRadius=Math.max(maxRadius,radius);
   // The female opening is its circular socket plus the native mouth. The
   // exterior beyond the end plane is open too; legitimate longitudinal play
   // need not keep an imaginary complete circle inside the round hole.
   if(u<-.05){
    voidViolation=Math.max(voidViolation,Math.min(radius-G.socketRadius,u>=-G.headOffset?Math.abs(v)-G.mouth/2:Infinity));
    insideMin=Math.min(insideMin,v);insideMax=Math.max(insideMax,v);
   }
   const h=d.dot(female.up);lowest=Math.min(lowest,h);highest=Math.max(highest,h);
  }
  const overlap=Math.min(G.depth,highest)-Math.max(0,lowest),clearance=G.socketRadius-maxRadius;
  // 0.05 mm covers the finite polygon/contact representation, not an author
  // target box. Material must really overlap in depth inside the native socket.
  if(voidViolation>.05||overlap<=.05||insideMin>=-G.mouth/2||insideMax<=G.mouth/2)return null;
  return {a:{id:a.object.id,end:a.index},b:{id:b.object.id,end:b.index},radialClearance:clearance,voidViolation,depthOverlap:overlap};
 }
 function graph(){
  const ends=tracks.flatMap(o=>[end(o,0),end(o,1)]),links=new Map(),joints=[];
  for(let i=0;i<ends.length;i++)for(let j=i+1;j<ends.length;j++){
   const a=ends[i],b=ends[j];if(a.object===b.object||a.kind===b.kind||a.point.distanceTo(b.point)>35)continue;
   const joint=connection(a,b);if(!joint)continue;joints.push(joint);
   const ka=`${a.object.id}:${a.index}`,kb=`${b.object.id}:${b.index}`;
   if(links.has(ka)||links.has(kb))return {closed:false,joints,links:new Map()};
   links.set(ka,b);links.set(kb,a);
  }
  const reached=new Set(),todo=[tracks[0]];while(todo.length){const o=todo.pop();if(reached.has(o.id))continue;reached.add(o.id);for(let i=0;i<2;i++){const next=links.get(`${o.id}:${i}`);if(next)todo.push(next.object);}}
  return {closed:joints.length===tracks.length&&reached.size===tracks.length&&links.size===2*tracks.length,joints,links};
 }
 // Only wheel rolling requires a below-axle point. Chassis bearing may act
 // above the wagon origin (which is on the axle plane), so include every
 // genuine upward chassis support impulse. Internal wheel/body contacts skip.
 function contacts(w){
  const found=[],manifolds=[];
  for(const c of w.colliders){const others=[];e.world.contactPairsWith(c,b=>others.push(b));
   for(const b of others){const other=owners.get(b.handle);if(!other||other===vehicle.body||other.kind==='wheel')continue;
    e.world.contactPair(c,b,(m,flipped)=>{
     const normal=m.normal(),up=normal.y*(flipped?1:-1),impulse=Array.from({length:m.numContacts()},(_,i)=>m.contactImpulse(i)).reduce((a,b)=>a+b,0);
     const manifoldId=manifolds.length;manifolds.push({id:other.id,wheelCollider:c.handle,otherCollider:b.handle,normal:[normal.x,normal.y,normal.z],flipped,up,impulse:impulse/1000,solverCount:m.numSolverContacts(),points:Array.from({length:m.numContacts()},(_,i)=>({distance:m.contactDist(i)/e.physical(1),impulse:m.contactImpulse(i)/1000,local1:Object.values(m.localContactPoint1(i)).map(v=>v/e.physical(1)),local2:Object.values(m.localContactPoint2(i)).map(v=>v/e.physical(1))}))});
     for(let i=0;i<m.numSolverContacts();i++){
      const p=m.solverContactPoint(i),distance=m.solverContactDist(i)/e.physical(1);
      found.push({id:other.id,kind:other.kind??(other.fixed?'ground':'part'),distance,up,impulse:impulse/1000,positive:distance<=.05&&up>.05&&(w.kind!=='wheel'||p.y<w.body.translation().y)&&impulse>0,point:[p.x,p.y,p.z].map(v=>v/e.physical(1)),wheelCollider:c.handle,otherCollider:b.handle,solverPoint:i,manifoldId});
     }
    });
   }
  }return {found,manifolds};
 }
 function loadBearing(){
  const objects=[e.table,e.floor,...material],edges=new Map(),ground=[e.table.id,e.floor.id];
  for(const a of objects)for(const ca of a.colliders){const others=[];e.world.contactPairsWith(ca,cb=>{if(ca.handle<cb.handle)others.push(cb);});
   for(const cb of others){const b=owners.get(cb.handle);if(!b||b===a||!objects.includes(b))continue;
    e.world.contactPair(ca,cb,(m,flipped)=>{
     const up=m.normal().y*(flipped?-1:1),impulse=Array.from({length:m.numContacts()},(_,i)=>m.contactImpulse(i)).reduce((x,y)=>x+y,0);
     if(Math.abs(up)<.05||impulse<=0)return;
     if(!Array.from({length:m.numSolverContacts()},(_,i)=>m.solverContactDist(i)/e.physical(1)).some(d=>d<=.05))return;
     const lower=up>0?a:b,upper=up>0?b:a;if(!edges.has(lower.id))edges.set(lower.id,new Set());edges.get(lower.id).add(upper.id);
    });
   }
  }
  const reached=new Set(ground),todo=[...ground];while(todo.length)for(const id of edges.get(todo.pop())??[])if(!reached.has(id)){reached.add(id);todo.push(id);}
  return {allTracks:tracks.every(t=>reached.has(t.id)),reached:[...reached]};
 }
 function choose(g,wc){
  for(const incline of tracks.filter(t=>!t.native.arc))for(let high=0;high<2;high++){
   const red=g.links.get(`${incline.id}:${high}`),low=g.links.get(`${incline.id}:${1-high}`);
   if(!red?.object.native.plastic||!low?.object.native.arc||low.object.native.plastic)continue;
   // A preassembled incline on the other side is not a demonstration of the
   // repaired joints. Swapping equivalent parts or rebuilding is still legal:
   // both demonstrated connections must be new relative to the public reset.
   if(initialPairs.has(pairKey({id:incline.id,end:high},{id:red.object.id,end:red.index}))||initialPairs.has(pairKey({id:incline.id,end:1-high},{id:low.object.id,end:low.index})))continue;
   const gate=end(red.object,red.index);
   if(wc.filter(c=>c.contacts.some(x=>x.id===red.object.id)).length<2||!wheels.every(w=>inChannel(wheelGeometry(w,[red.object]))&&clearance(w,gate)+2*wheelExtent(w,gate)<0)||wc.some(w=>w.contacts.some(c=>c.id!==red.object.id)))continue;
   if(end(incline,high).point.y<=end(incline,1-high).point.y)return null;
   return {incline,red:red.object,low:low.object,highEnd:high,redEnd:red.index,lowEnd:1-high,started:e.elapsed,
    pending:[],unloadedIntervals:[],unloaded:null,lastSupport:null,
    audit:{substeps:0,firstTime:e.elapsed,lastTime:e.elapsed,maximumWheelFloorGap:0,heldSingleBearingSubsteps:0,heldWheelAboveLipSubsteps:0,unheldWheelAboveLipSubsteps:0},
    wheelStates:Object.fromEntries(wheels.map(w=>[w.id,{highCleared:false,lowCleared:false,inclineSeen:false,lowSeen:false,rotation:0,previous:position(w).toArray()}]))};
  }return null;
 }
 function wheelExtent(w,gate){const a=axis(w,vec(0,0,1)),n=Math.max(-1,Math.min(1,a.dot(gate.out)));return G.wheelWidth/2*Math.abs(n)+G.wheelRadius*Math.sqrt(Math.max(0,1-n*n));}
 function clearance(w,gate){return position(w).sub(gate.point).dot(gate.out)-wheelExtent(w,gate);}
 function motionState(wc,held){
  const objects=[vehicle.body,...wheels],mass=objects.reduce((m,o)=>m+o.body.mass(),0),com=vec(),velocity=vec();
  for(const o of objects){com.addScaledVector(vec().copy(o.body.worldCom()).multiplyScalar(1/e.physical(1)),o.body.mass()/mass);velocity.addScaledVector(vec().copy(o.body.linvel()).multiplyScalar(1/e.physical(1)),o.body.mass()/mass);}
  return {time:e.elapsed,held,com:com.toArray(),velocity:velocity.toArray(),body:pose(vehicle.body),wheels:wc.map(w=>({id:w.id,position:w.position,quaternion:w.quaternion,linearVelocity:w.linearVelocity,angularVelocity:w.angularVelocity,geometry:w.geometry,contacts:w.contacts,manifolds:w.manifolds.filter(m=>m.points.length||m.solverCount)}))};
 }
 function update(){
  const now=e.elapsed,dt=Math.max(0,now-lastTime);lastTime=now;observedSubsteps++;
  const g=graph(),trackHands=Object.values(e.hands).filter(Boolean).filter(h=>h.id!==vehicle.body.id).map(h=>h.id),wagonHeld=Object.values(e.hands).some(h=>h?.id===vehicle.body.id),wc=wheels.map(w=>{
   const {found:rawContacts,manifolds}=contacts(w);return {id:w.id,...pose(w),velocity:e.speed(w),linearVelocity:vec().copy(w.body.linvel()).multiplyScalar(1/e.physical(1)).toArray(),angularVelocity:vec().copy(w.body.angvel()).toArray(),contacts:rawContacts.filter(c=>c.positive),rawContacts,manifolds};
  });
  const chassis=contacts(vehicle.body),chassisContacts=chassis.found.filter(c=>c.positive);
  if(initialPairs===null)initialPairs=new Set(g.joints.map(j=>pairKey(j.a,j.b)));
  // Completion is one simultaneous whole-vehicle arrival event. Normal
  // onward rolling cannot revoke that already demonstrated traversal.
  let invalidation=null,bearing=null;
  if(!completed&&(!g.closed||trackHands.length)){invalidation=!g.closed?'native loop not connected':'a track or support is held';if(route)events.push({kind:'route-invalidated',time:now,reason:invalidation,started:route.started,motion:motionState(wc,wagonHeld),chassisContacts,joints:g.joints,trackHands});route=null;}
  else if(!completed){
   if(!route){route=choose(g,wc);if(route)events.push({kind:'route-start',time:now,red:route.red.id,incline:route.incline.id,low:route.low.id});}
   if(route){
    const railway=[route.red,route.incline,route.low],permitted=railway.map(t=>t.id),supportCount=wc.filter(w=>w.contacts.some(c=>permitted.includes(c.id))).length;
    const highGate=end(route.red,route.redEnd),lowGate=end(route.incline,route.lowEnd);
    const currentHigh=g.links.get(`${route.incline.id}:${route.highEnd}`),currentLow=g.links.get(`${route.incline.id}:${route.lowEnd}`);
    if(currentHigh?.object!==route.red||currentHigh.index!==route.redEnd||currentLow?.object!==route.low)invalidation='the demonstrated native joint chain changed';
    const external=[...wc.flatMap(w=>w.contacts.map(c=>({part:w.id,...c}))),...chassisContacts.map(c=>({part:vehicle.body.id,...c}))].filter(c=>!permitted.includes(c.id));
    if(external.length)invalidation='the wagon acquired outside bearing support';
    for(const w of wheels){
     const c=wc.find(c=>c.id===w.id);c.geometry=wheelGeometry(w,railway);c.channelRetained=inChannel(c.geometry);
     // Projection is onto the actual finite oriented tread/floor triangles.
     // There is no height/time allowance for an unheld native seam hop.
     if(!c.geometry.some(r=>r.distance>=-e.config.maxPenetrationMm)){invalidation=`${w.id} left the finite track corridor or passed below its material`;break;}
    }
    const geometricTouch=wc.some(w=>w.geometry?.some(r=>r.distance<=.05&&r.distance>=-e.config.maxPenetrationMm));
    if(!invalidation&&wagonHeld&&!supportCount&&!geometricTouch)invalidation='held whole vehicle is geometrically separated from every finite rail floor';
    if(!invalidation){
     const retained=wc.every(w=>w.channelRetained),a=route.audit;a.substeps++;a.lastTime=now;
     a.maximumWheelFloorGap=Math.max(a.maximumWheelFloorGap,...wc.map(w=>Math.min(...w.geometry.filter(r=>r.distance>=-e.config.maxPenetrationMm).map(r=>r.distance))));
     if(wagonHeld&&supportCount===1)a.heldSingleBearingSubsteps++;
     if(!retained)a[wagonHeld?'heldWheelAboveLipSubsteps':'unheldWheelAboveLipSubsteps']++;
     if(!supportCount){
      if(!route.unloaded)route.unloaded={start:now,previousSupport:route.lastSupport,begin:motionState(wc,wagonHeld),substeps:0,allUnheld:true,heldTouchSubsteps:0,allFinite:true,maximumWheelFloorGap:0};
      const u=route.unloaded;u.substeps++;u.allUnheld&&=!wagonHeld;if(wagonHeld)u.heldTouchSubsteps++;
      u.maximumWheelFloorGap=Math.max(u.maximumWheelFloorGap,...wc.map(w=>Math.min(...w.geometry.filter(r=>r.distance>=-e.config.maxPenetrationMm).map(r=>r.distance))));
      route.pending=[{kind:wagonHeld?'held-zero-impulse-native-touch':'unheld-native-support-gap',time:u.start}];
     }else{
      if(route.unloaded){route.unloadedIntervals.push({...route.unloaded,recontact:now,end:motionState(wc,wagonHeld)});route.unloaded=null;}
      route.pending=[];route.lastSupport={time:now,wheels:wc.filter(w=>w.contacts.some(c=>permitted.includes(c.id))).map(w=>w.id),held:wagonHeld};
     }
     for(const w of wheels){
      const s=route.wheelStates[w.id],c=wc.find(c=>c.id===w.id),p=position(w);
      s.rotation+=Math.abs(vec().copy(w.body.angvel()).dot(axis(w,vec(0,0,1))))*dt;
      s.previous=p.toArray();s.geometry=c.geometry;s.channelRetained=c.channelRetained;
      if(c.contacts.some(c=>c.id===route.incline.id))s.inclineSeen=true;
      s.highClearance=clearance(w,highGate);if(s.inclineSeen&&s.highClearance>0)s.highCleared=true;
      if(s.highCleared&&c.contacts.some(c=>c.id===route.low.id))s.lowSeen=true;
      s.lowClearance=clearance(w,lowGate);if(s.lowSeen&&s.lowClearance>0)s.lowCleared=true;
      s.currentLowChannel=inChannel(c.geometry.filter(r=>r.id===route.low.id));
     }
     // Current whole-wheel arrival is required, not historical flags accrued
     // by backing different axles over a seam at different times.
     if(!route.pending.length&&!route.unloaded&&supportCount>=2&&Object.values(route.wheelStates).every(s=>s.highCleared&&s.lowCleared&&s.highClearance>0&&s.lowClearance>0&&s.currentLowChannel&&s.rotation>0)){
      bearing=loadBearing();if(bearing.allTracks){
       // Preserve the exact successful physics substep, including support and
       // native takeoff/recontact evidence. This is not per-wheel flag latching.
       completed=structuredClone({time:now,physicsStateTime:now+e.config.physicsStep,observedSubsteps,started:route.started,incline:route.incline.id,red:route.red.id,low:route.low.id,wheels:route.wheelStates,unloadedIntervals:route.unloadedIntervals,audit:route.audit,bearing,supportCount,closedLoop:g.closed,joints:g.joints,trackHands,wagonHeld,trackPoses:tracks.map(t=>({id:t.id,...pose(t)})),motion:motionState(wc,wagonHeld),chassisContacts,chassisManifolds:chassis.manifolds});
       events.push({kind:'route-completed',time:now,observedSubsteps});
      }
     }
    }
    if(invalidation){events.push({kind:'route-invalidated',time:now,reason:invalidation,started:route.started,motion:motionState(wc,wagonHeld),chassisContacts,joints:g.joints});route=null;}
   }
  }
  latest={closedLoop:g.closed,initialPairs:[...initialPairs],joints:g.joints,trackHands,wagonHeld,observedSubsteps,events,trackPoses:tracks.map(t=>({id:t.id,...pose(t)})),wheelContacts:wc,chassisContacts,chassisManifolds:chassis.manifolds,route:route?{incline:route.incline.id,red:route.red.id,low:route.low.id,started:route.started,pending:route.pending,unloaded:route.unloaded,unloadedIntervals:route.unloadedIntervals,audit:route.audit,wheels:route.wheelStates}:null,invalidation,completed};
 }

 return {update,active:()=>Boolean(route)&&!completed,complete:()=>Boolean(completed),snapshot:()=>structuredClone(latest),sample:()=>({time:e.elapsed,closedLoop:latest.closedLoop,trackHands:latest.trackHands,wagonHeld:latest.wagonHeld,observedSubsteps,eventCount:events.length,invalidation:latest.invalidation,completed:Boolean(completed),route:route?{incline:route.incline.id,red:route.red.id,low:route.low.id,started:route.started,pending:structuredClone(route.pending),audit:structuredClone(route.audit),openInterval:route.unloaded?{start:route.unloaded.start,substeps:route.unloaded.substeps}:null,closedIntervals:route.unloadedIntervals.length,wheels:structuredClone(route.wheelStates)}:null,wheelContacts:latest.wheelContacts.map(({rawContacts,manifolds,...w})=>w),chassisContacts:latest.chassisContacts,trackPoses:latest.trackPoses})};
}
