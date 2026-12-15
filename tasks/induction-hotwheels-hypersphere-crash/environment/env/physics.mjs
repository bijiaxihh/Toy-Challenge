import {DEFAULT_TYPES,spec} from './cars.mjs';
import {CFG,V,LENGTH,path,at,vehiclePose,carPose,JUNCTIONS,roadPoint,BASE_SOLIDS,FIRST_CROSSING,GOAL_DISTANCE,feedAt,BOOSTERS} from './track.mjs';
import {SETUP_ACTIONS} from './setup.mjs';
import {LOAD_ROUTES,LOAD_DURATION,LOAD_DISTANCES,RESERVE_IDS,reserveState} from './loading.mjs';
export {CFG,V,LENGTH,path,at,vehiclePose,carPose,JUNCTIONS,roadPoint,BASE_SOLIDS,FIRST_CROSSING,GOAL_DISTANCE,feedAt,BOOSTERS};
export function body(c){let pose=carPose(c),car=spec(c.type);return{...pose,p:V.add(pose.p,V.mul(pose.u,car.bodyCenter)),axes:[pose.f,pose.u,pose.r],half:car.bodyHalf};}
export function overlap(a,b){const d=V.sub(b.p,a.p);if(V.norm(d)>Math.hypot(...a.half)+Math.hypot(...b.half))return null;const axes=[...a.axes,...b.axes];for(const x of a.axes)for(const y of b.axes){let ax=V.cross(x,y);if(V.norm(ax)>1e-6)axes.push(V.unit(ax));}let depth=Infinity,normal=null;for(const ax of axes){let ra=a.half.reduce((n,h,i)=>n+h*Math.abs(V.dot(a.axes[i],ax)),0),rb=b.half.reduce((n,h,i)=>n+h*Math.abs(V.dot(b.axes[i],ax)),0),sep=V.dot(d,ax),over=ra+rb-Math.abs(sep);if(over<=0)return null;if(over<depth){depth=over;normal=V.mul(ax,sep<0?-1:1);}}return{depth,normal};}
export function feedBody(distance,type='coupe'){const p=vehiclePose(-distance,-distance,type),car=spec(type);return{...p,p:V.add(p.p,V.mul(p.u,car.bodyCenter)),axes:[p.f,p.u,p.r],half:car.bodyHalf};}

// A finite-speed kinematic hand grips the cabin above the track rails. Its
// fingers' inner faces touch the actual23mm-wide window sides. Holding between
// partial pushes is explicit and remains visible until the car enters.
export function pusherPose(distance){const p=vehiclePose(-distance,-distance);return{...p,p:V.add(V.add(p.p,V.mul(p.f,2)),V.mul(p.u,30))};}

// Exact separating axes for the same regular-cylinder convex solids drawn by
// Three.js:20 sides on each tyre,24 on each rubber roller. Broad OBB contact
// alone never enables the motor. Opposite prism axes are duplicates and omitted.
function prism(p,a,b,axis,radius,halfLength,n){const step=2*Math.PI/n,radial=Array.from({length:n/2},(_,i)=>{const t=(i+.5)*step;return V.add(V.mul(a,Math.sin(t)),V.mul(b,Math.cos(t)));}),edges=[axis,...Array.from({length:n/2},(_,i)=>{const t=(i+.5)*step;return V.sub(V.mul(a,Math.cos(t)),V.mul(b,Math.sin(t)));})];return{p,a,b,axis,radius,halfLength,n,step,faces:[axis,...radial],edges};}
function extent(p,axis){const a=V.dot(axis,p.a),b=V.dot(axis,p.b),angle=Math.atan2(a,b),nearest=Math.round(angle/p.step)*p.step;return p.halfLength*Math.abs(V.dot(axis,p.axis))+p.radius*Math.hypot(a,b)*Math.cos(angle-nearest);}
function shapeExtent(p,axis){return p.half?p.half.reduce((sum,h,i)=>sum+h*Math.abs(V.dot(p.axes[i],axis)),0):extent(p,axis);}
export function convexContact(a,b){const d=V.sub(b.p,a.p),axes=[...(a.faces??a.axes),...(b.faces??b.axes)];for(const ea of(a.edges??a.axes))for(const eb of(b.edges??b.axes)){const axis=V.cross(ea,eb);if(V.norm(axis)>1e-8)axes.push(V.unit(axis));}let depth=Infinity,normal=null;for(const raw of axes){const axis=V.unit(raw),sep=V.dot(d,axis),over=shapeExtent(a,axis)+shapeExtent(b,axis)-Math.abs(sep);if(over<=0)return null;if(over<depth){depth=over;normal=V.mul(axis,sep<0?-1:1);}}return{depth,normal};}
function prismContact(a,b){const d=V.sub(b.p,a.p);if(V.norm(d)>Math.hypot(a.radius,a.halfLength)+Math.hypot(b.radius,b.halfLength))return false;return !!convexContact(a,b);}
export const CAR_BOXES=spec('coupe').boxes;
export function carParts(pose,type='coupe'){const car=spec(type);function world(pos){return V.add(pose.p,V.add(V.mul(pose.f,pos[0]),V.add(V.mul(pose.u,pos[1]),V.mul(pose.r,pos[2]))));}const parts=car.boxes.map(b=>({p:world(b.pos),axes:[pose.f,pose.u,pose.r],half:b.size.map(v=>v/2)}));for(const x of[-19,19])for(const z of[-15,15]){const center=world([x,7,z]);parts.push(prism(center,pose.f,pose.u,pose.r,7,car.wheelWidth/2,20),prism(center,pose.f,pose.u,pose.r,3,car.wheelWidth/2+.15,12));}return parts;}
export function carContact(poseA,poseB,typeA='coupe',typeB='coupe'){const a=carParts(poseA,typeA),b=carParts(poseB,typeB);let deepest=null;for(let i=0;i<a.length;i++)for(let j=0;j<b.length;j++){const pa=a[i],pb=b[j],ra=pa.half?Math.hypot(...pa.half):Math.hypot(pa.radius,pa.halfLength),rb=pb.half?Math.hypot(...pb.half):Math.hypot(pb.radius,pb.halfLength);if(V.norm(V.sub(pa.p,pb.p))>ra+rb)continue;const contact=convexContact(pa,pb);if(contact&&(!deepest||contact.depth>deepest.depth))deepest={...contact,parts:[i,j]};}return deepest;}
function rollerPrism(roller){const n=roller.pose.u,raw=[n[2],0,-n[0],1+n[1]],norm=Math.hypot(...raw),q=raw.map(v=>v/norm);function rotate(a){const v=q.slice(0,3),t=V.mul(V.cross(v,a),2);return V.add(a,V.add(V.mul(t,q[3]),V.cross(v,t)));}return prism(roller.pose.p,rotate([1,0,0]),rotate([0,0,1]),n,roller.radius,roller.height/2,24);}
const motorSolids=BOOSTERS.map(b=>({...b,solids:b.rollers.map(rollerPrism)}));
export function motorContact(c){for(const booster of motorSolids){const d=Math.abs(((c.s-booster.s+LENGTH/2)%LENGTH+LENGTH)%LENGTH-LENGTH/2);if(d>70)continue;const p=carPose(c);for(const x of[-19,19])for(const z of[-15,15]){const center=V.add(V.add(V.add(p.p,V.mul(p.f,x)),V.mul(p.u,7)),V.mul(p.r,z)),wheel=prism(center,p.f,p.u,p.r,7,spec(c.type).wheelWidth/2,20);for(const roller of booster.solids)if(prismContact(wheel,roller))return true;}}return false;}

export class Sim{
 constructor({seed=1,initial=[],warmup=0,midgame=true,setupActions=SETUP_ACTIONS,types=DEFAULT_TYPES,strict=true}={}){
  this.types=[...types];this.enforceNoContact=false;this.strict=strict;
  this.t=0;this.elapsed=0;this.accum=0;this.power=true;this.phase='active';this.error=null;this.push=null;this.holding=true;
  this.feed=[190,266];this.feedV=[0,0];this.feedIDs=[0,1];this.feedReady=[true,true];this.feedCursor=0;
  this.added=0;this.loadElapsed=null;this.loading=false;this.goalAdded=2+RESERVE_IDS.length;this.loadCursor=0;this.loadBatchStart=0;this.loadDuration=0;this.cars=[];this.events=[];this.seed=seed;this.initial=initial;
  for(const [i,s]of initial.entries())this.cars.push(this.makeCar(i,s,false));
  this.last='Introduce the waiting cars into live traffic.';
  this.warmup=warmup;
  if(warmup>0){this.advance(warmup);this.t=0;this.elapsed=0;this.accum=0;this.events=[];for(const c of this.cars){c.distance=0;c.laps=0;}}
  if(midgame){
   // The setup begins with an empty circuit and five physical cars. All four
   // circulating cars are introduced by ordinary full pushes and load controls;
   // the final car is carried into the queue but has not been pushed.
   const actions=[];
   for(const action of setupActions){const result=action.noop?null:this.submit(action);if(result&&!result.accepted)throw Error('Illegal preparation action');this.advance(CFG.interval);actions.push({step:actions.length+1,action,result});}
   if(this.phase!=='active'||this.added!==4||this.cars.length!==4||this.cars.some(c=>c.free)||!this.feedReady.every(Boolean)||this.feedIDs[0]!==4)throw Error('The public four-car prefix did not reach a supported, loaded state.');
   this.publicPrefix={actions,time:this.elapsed,physicsTime:this.t,events:this.events.map(e=>({...e})),cars:this.cars.map(c=>({id:c.id,s:c.s,v:c.v,distance:c.distance}))};
   this.t=0;this.elapsed=0;this.events=[];this.enforceNoContact=strict;
   for(const c of this.cars)c.newCar=false;
   this.last='Four cars are circulating. Introduce the waiting car and let it complete the circuit while all five stay on the track.';
  }
 }
 waiting(){return this.feedIDs.slice(this.feedCursor).map((id,j)=>{const index=this.feedCursor+j;return{id,index,distance:this.feed[index],type:this.types[id],ready:this.feedReady[index]};});}
 reserves(){return RESERVE_IDS.flatMap((id,index)=>{
  if(this.cars.some(c=>c.id===id)||this.feedIDs.includes(id)&&this.feedReady[this.feedIDs.indexOf(id)])return[];
  const inBatch=index>=this.loadBatchStart&&index<this.loadCursor;return[{id,index,type:this.types[id],...reserveState(index,inBatch?this.loadElapsed:null,this.loadBatchStart)}];
 });}

 makeCar(id,s,newCar){let p=at(s),v=Math.sqrt(Math.max(0,CFG.boost**2-2*CFG.g*(p.p[1]-(CFG.H-CFG.R))));return{id,type:this.types[id],s,v,newCar,distance:0,laps:0,free:false,pose:null,vel:null};}
 submit(a){if(this.phase!=='active')return{accepted:false,error:'The run has ended; reset to try again.'};if(a.action==='push'){
  if(this.push)return{accepted:false,error:'The current car is still being pushed.'};if(this.feedCursor>=this.feedIDs.length)return{accepted:false,error:'There are no cars in the feed. Load the remaining cars from the table.'};if(!this.feedReady[this.feedCursor])return{accepted:false,error:'The next car is still being carried to the feed.'};
  const distance=Math.min(this.feed[this.feedCursor],a.distance??this.feed[this.feedCursor]);if(!Number.isFinite(distance)||distance<=0)return{accepted:false,error:'Push distance must be positive.'};this.push={id:this.feedIDs[this.feedCursor],remaining:distance};this.holding=true;this.last='Pushing the next car along the entry toward the live booster.';return{accepted:true,error:null};
 }if(a.action==='load'){if(this.loadCursor>=RESERVE_IDS.length)return{accepted:false,error:'All reserve cars have already been loaded.'};if(this.feedCursor<this.feedIDs.length)return{accepted:false,error:'The feed still contains the original waiting cars.'};this.loadBatchStart=this.loadCursor;this.feedIDs=RESERVE_IDS.slice(this.loadCursor,this.loadCursor+2);this.loadCursor+=this.feedIDs.length;this.feed=LOAD_DISTANCES.slice(0,this.feedIDs.length);this.feedV=this.feedIDs.map(()=>0);this.loadDuration=LOAD_ROUTES.slice(this.loadBatchStart,this.loadCursor).reduce((n,r)=>n+r.duration,0);this.feedReady=this.feedIDs.map(()=>false);this.feedCursor=0;this.holding=true;this.loadElapsed=0;this.loading=true;this.last='The hands are carrying the visible table cars to the feed. A car can be pushed as soon as it reaches the tray.';this.events.push({t:this.t,type:'load-start'});return{accepted:true,error:null};}if(a.action==='power'){this.power=!!a.on;this.last=this.power?'Booster switched on.':'Booster switched off. Cars retain momentum and gravity continues.';return{accepted:true,error:null};}return{accepted:false,error:'Use load, push, power, or wait.'};}
 eject(c,velocity,reason){if(c.free)return;const pose=carPose(c);c.pose={...pose,p:[...pose.p],f:[...pose.f],u:[...pose.u],r:[...pose.r]};c.free=true;c.vel=[...velocity];c.detachReason=reason;this.events.push({t:this.t,type:'detached',id:c.id,velocity:[...velocity]});this.last=reason;}
 fail(reason,cars){if(this.phase!=='active')return;this.phase='failed';this.error=reason;this.last=reason;this.events.push({t:this.t,type:'failure',reason,ids:cars.map(c=>c.id)});}

 step(dt){if(this.phase!=='active')return;this.t+=dt;
  if(this.loading&&this.phase==='active'){
   this.loadElapsed=Math.min(this.loadDuration,this.loadElapsed+dt);
   for(let i=0;i<this.feedIDs.length;i++)if(!this.feedReady[i]&&this.loadElapsed>=LOAD_ROUTES[this.loadBatchStart+i].duration+(i?LOAD_ROUTES[this.loadBatchStart].duration:0)){
    this.feedReady[i]=true;this.events.push({t:this.t,type:'loaded',id:this.feedIDs[i],distance:this.feed[i]});
    this.last='A car has reached the feed. It can now be prepared or pushed while the other hand continues loading.';
   }
   if(this.loadElapsed>=this.loadDuration){this.loading=false;this.last='The loaded cars have reached the feed.';}
  }
  if(this.feedCursor<this.feedIDs.length&&this.feedReady[this.feedCursor]&&this.phase==='active'){
   if(this.push){const moved=Math.min(this.push.remaining,CFG.pushSpeed*dt);this.push.remaining-=moved;this.feed[this.feedCursor]-=moved;this.feedV[this.feedCursor]=CFG.pushSpeed;if(this.push.remaining<=1e-6&&this.feed[this.feedCursor]>1e-6){this.push=null;this.feedV[this.feedCursor]=0;this.last='The hand is gripping the car in its prepared position near the booster.';}}
   else if(this.feedV[this.feedCursor]>0){this.feedV[this.feedCursor]=Math.max(0,this.feedV[this.feedCursor]-CFG.feedBrake*dt);this.feed[this.feedCursor]-=this.feedV[this.feedCursor]*dt;}
   if(this.feed[this.feedCursor]<=1e-6){let c=this.makeCar(this.feedIDs[this.feedCursor],0,true);c.v=this.feedV[this.feedCursor];this.cars.push(c);this.added++;this.feedCursor++;this.events.push({t:this.t,type:'entry',id:c.id});this.push=null;this.holding=this.feedCursor<this.feedIDs.length;this.last='The car has reached the booster. Watch the crossings before adding the next car.';}
  }

  for(const c of this.cars){
   if(c.free){const prior=at(c.s);c.s=(c.s+V.dot(c.vel,prior.f)*dt+LENGTH)%LENGTH;c.vel[1]-=CFG.g*dt;c.pose.p=V.add(c.pose.p,V.mul(c.vel,dt));const guide=vehiclePose(c.s),delta=V.sub(c.pose.p,guide.p);if((Math.abs(V.dot(delta,guide.r))>36||Math.abs(V.dot(delta,guide.u))>28)&&this.phase==='active')this.fail(c.detachReason+' The car has physically cleared its guide track.',[c]);if(c.pose.p[1]<7){c.pose.p[1]=7;c.vel=V.mul(c.vel,.985);c.vel[1]=Math.abs(c.vel[1])*.18;}continue;}
   const p=at(c.s),car=spec(c.type),inertiaRatio=car.massKg/car.effectiveMassKg;
   const normalAcceleration=Math.max(0,c.v*c.v*p.curve+CFG.g*p.u[1]);
   let accel=inertiaRatio*(-CFG.g*p.f[1]-car.rollingCoeff*normalAcceleration*Math.sign(c.v));
   const inBooster=motorContact(c);
   if(inBooster){if(this.power){const maxAcceleration=6*CFG.timeScale**2/car.effectiveMassKg*1000,requested=CFG.motorRate*(CFG.boost-c.v)*(.034/car.effectiveMassKg);accel+=Math.max(-maxAcceleration,Math.min(maxAcceleration,requested));}else accel-=c.v*CFG.powerBrake;}
   c.v+=accel*dt;const dx=c.v*dt;c.s=((c.s+dx)%LENGTH+LENGTH)%LENGTH;c.distance+=dx;c.laps=Math.floor(Math.max(0,c.distance)/LENGTH);
   const next=at(c.s),needed=c.v*c.v*next.curve-CFG.g*(-next.u[1]);
   if(needed<0&&this.phase==='active')this.eject(c,V.mul(next.f,c.v),'A car lost normal support on the inverted track.');
  }
  if(this.phase==='active'){
   for(let i=0;i<this.cars.length&&this.phase==='active';i++)for(let j=i+1;j<this.cars.length&&this.phase==='active';j++){
    const a=this.cars[i],b=this.cars[j];if(a.free||b.free)continue;const pa=at(a.s),pb=at(b.s),broad=overlap(body(a),body(b));if(!broad)continue;const contact=carContact(carPose(a),carPose(b),a.type,b.type);if(!contact)continue;
    const va=V.mul(pa.f,a.v),vb=V.mul(pb.f,b.v),closing=V.dot(V.sub(vb,va),contact.normal);if(closing>=0){if(this.enforceNoContact){this.events.push({t:this.t,type:'contact',ids:[a.id,b.id],parts:contact.parts,depth:contact.depth});this.fail('Two cars touched.',[a,b]);}continue;}
    const ma=spec(a.type).massKg,mb=spec(b.type).massKg,impulse=-(1.1)*closing/(1/ma+1/mb),an=V.sub(va,V.mul(contact.normal,impulse/ma)),bn=V.add(vb,V.mul(contact.normal,impulse/mb));
    const av=V.dot(an,pa.f),bv=V.dot(bn,pb.f),alat=V.norm(V.sub(an,V.mul(pa.f,av))),blat=V.norm(V.sub(bn,V.mul(pb.f,bv)));
    this.events.push({t:this.t,type:'contact',ids:[a.id,b.id],impulse,lateral:[alat,blat],parts:contact.parts,depth:contact.depth});a.v=av;b.v=bv;
    // Transverse kinetic energy can climb the 11 mm side wall; mild contact
    // instead exchanges along-track momentum and the cars remain racing.
    if(Math.max(alat,blat)>Math.sqrt(2*CFG.g*11)){if(alat>Math.sqrt(2*CFG.g*11))this.eject(a,an,'A crossing impact lifted a car over the side wall.');if(blat>Math.sqrt(2*CFG.g*11))this.eject(b,bn,'A crossing impact lifted a car over the side wall.');if(this.enforceNoContact)this.fail('Two cars touched.',[a,b]);continue;}
    const alongA=V.dot(contact.normal,pa.f),alongB=V.dot(contact.normal,pb.f);a.s=(a.s-contact.depth*.51*alongA+LENGTH)%LENGTH;b.s=(b.s+contact.depth*.51*alongB+LENGTH)%LENGTH;if(this.enforceNoContact)this.fail('Two cars touched.',[a,b]);
   }
   if(this.phase==='active'&&this.feedCursor<this.feedIDs.length&&this.feedReady[this.feedCursor]){const fb=feedBody(this.feed[this.feedCursor],this.types[this.feedIDs[this.feedCursor]]);for(const c of this.cars){if(c.free)continue;const cb=body(c),broad=overlap(cb,fb);if(!broad)continue;const contact=carContact(carPose(c),vehiclePose(-this.feed[this.feedCursor],-this.feed[this.feedCursor],this.types[this.feedIDs[this.feedCursor]]),c.type,this.types[this.feedIDs[this.feedCursor]]);if(!contact)continue;const va=V.mul(cb.f,c.v),vb=V.mul(fb.f,this.feedV[this.feedCursor]),closing=V.dot(V.sub(vb,va),contact.normal);if(closing>=0){if(this.enforceNoContact){this.events.push({t:this.t,type:'entry-contact',ids:[c.id,this.feedIDs[this.feedCursor]],parts:contact.parts,depth:contact.depth});this.fail('A waiting car and a circulating car touched.',[c]);break;}continue;}const held=!!this.push||this.holding,impulse=-1.1*closing/(held?1:2),an=V.sub(va,V.mul(contact.normal,impulse)),bn=V.add(vb,V.mul(contact.normal,impulse)),av=V.dot(an,cb.f),bv=V.dot(bn,fb.f),alat=V.norm(V.sub(an,V.mul(cb.f,av))),blat=V.norm(V.sub(bn,V.mul(fb.f,bv)));c.v=av;this.feedV[this.feedCursor]=held?(this.push?CFG.pushSpeed:0):Math.max(0,bv);this.events.push({t:this.t,type:'entry-contact',ids:[c.id,this.feedIDs[this.feedCursor]],impulse,lateral:[alat,blat],parts:contact.parts,depth:contact.depth});if(alat>Math.sqrt(2*CFG.g*11)){this.eject(c,an,'An entry impact lifted a car over the guide wall.');if(this.enforceNoContact)this.fail('A waiting car and a circulating car touched.',[c]);break;}if(!held)this.feed[this.feedCursor]-=contact.depth*.51*V.dot(contact.normal,fb.f);c.s=(c.s-contact.depth*(held?1.01:.51)*V.dot(contact.normal,cb.f)+LENGTH)%LENGTH;if(this.enforceNoContact){this.fail('A waiting car and a circulating car touched.',[c]);break;}}}


   // Completion belongs to the physical event, not the next observation tick.
   // Contacts above still take precedence on this same integration step.
   if(this.phase==='active'&&this.added===this.goalAdded&&this.cars.filter(c=>c.newCar).every(c=>c.distance>=GOAL_DISTANCE)&&!this.cars.some(c=>c.free)){this.phase='success';this.last='The added car completed the two-loop circuit with its whole body, without car contact; all five remain on the track.';this.events.push({t:this.t,type:'success'});}
  }
 }
 advance(dt){this.elapsed+=dt;this.accum+=dt;while(this.accum>=CFG.h-1e-10){this.step(CFG.h);this.accum-=CFG.h;}}
 snapshot(){return{time:this.elapsed,physicsTime:this.t,phase:this.phase,error:this.error,power:this.power,added:this.added,feed:[...this.feed],feedIDs:[...this.feedIDs],feedReady:[...this.feedReady],feedCursor:this.feedCursor,loading:this.loading,loadElapsed:this.loadElapsed,loadCursor:this.loadCursor,loadBatchStart:this.loadBatchStart,loadDuration:this.loadDuration,reserves:this.reserves(),waiting:this.waiting(),publicPrefix:this.publicPrefix,push:this.push?{...this.push}:null,holding:this.holding,cars:this.cars.map(c=>({...c,pose:body(c)})),events:this.events.map(e=>({...e})),length:LENGTH,initial:this.initial};}
}
