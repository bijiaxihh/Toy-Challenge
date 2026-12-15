import {GUIDES} from './solid.js';
import {createCarMaterial} from './car-material.js';
import {createContactSolver} from './contact-solver.js';
import {roadWheelSupport} from './road-support.js';
import {advanceEntry,ENTRY_INERTIA,entryInverseInertia,orientEntry} from './entry-contact.js';
// Millimetre-scale guided-track engineering model. Dimensions and rates are
// approximations, not manufacturer measurements. Incoming vehicles are free
// moving; entry depends on real wheel contacts with the moving deck.
// Explicit uniform half-speed research adaptation. Units remain mm and
// simulation seconds; the public fixed interval is still 0.25 seconds.
// Every velocity scales by S, acceleration/stiffness by S², and damping/rate
// by S. The integration substep grows by 1/S so the same dimensionless
// trajectory and material-contact sequence are retained. This is not a
// measured manufacturer speed or Earth-gravity physical reconstruction.
export const MOTION_SCALE=.5;
const S=MOTION_SCALE,S2=S*S;
export const G={motionScale:S,dt:1/1200/S,deck:48,baseRadius:260,entryHalfWidth:40,innerRadius:105,
 carLength:58,carWidth:28,carHeight:17,launchX:710,rotorRate:100*Math.PI/180*S,
 rotorAcceleration:8*S2,launchSpeeds:[2850*S,3250*S],boostSpeed:3100*S,boostAcceleration:80000*S2,
 gravity:9810*S2,rollingDrag:95*S2,tireFriction:.2,initialAngle:-24*Math.PI/180,startFraction:.375,interval:.25};
export const V=(x=0,y=0,z=0)=>[x,y,z],add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),mul=(a,s)=>a.map(x=>x*s),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),len=a=>Math.hypot(...a),norm=a=>mul(a,1/(len(a)||1)),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const rotate=(p,a)=>[Math.cos(a)*p[0]+Math.sin(a)*p[2],p[1],-Math.sin(a)*p[0]+Math.cos(a)*p[2]];
// Yaw is a relative heading, not an accumulated rotor turn count. Equivalent
// representations must produce the same guide torque and alignment response.
export const wrapYaw=a=>((a+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI;
// Unmeasured, disclosed Coulomb approximation for tyre/road lateral slip.
// Components are in the guided route frame. This never targets a lane offset.
export function wheelFriction({v,latV,sideAlong,sideAcross,normalAcceleration,dt,supported,mu=G.tireFriction}){
 const norm2=sideAlong*sideAlong+sideAcross*sideAcross,slip=sideAlong*v+sideAcross*latV;
 if(!supported||normalAcceleration<=0||norm2<1e-12||mu<=0)return{v,latV,slip,impulse:0,energyChange:0};
 const bound=mu*normalAcceleration*dt,impulse=clamp(-slip/norm2,-bound,bound);
 return{v:v+impulse*sideAlong,latV:latV+impulse*sideAcross,slip,impulse,energyChange:impulse*slip+.5*impulse*impulse*norm2};
}
function builder(p,t){const points=[p],tangents=[norm(t)],sides=[norm([-t[2],0,t[0]])],segments=[],kinds=[],cumulative=[0];let kind='floor';
 function node(p,t,tag,side=null){t=norm(t);side=side??norm([-t[2],0,t[0]]);segments.push(tag);kinds.push(kind);cumulative.push(cumulative.at(-1)+len(sub(p,points.at(-1))));points.push(p);tangents.push(t);sides.push(side);}
 function straight(p,tag='grey'){const a=points.at(-1),d=sub(p,a),n=Math.ceil(len(d)/2);for(let i=1;i<=n;i++)node(add(a,mul(d,i/n)),d,tag);}
 function turn(r,angle,tag='grey'){const p=points.at(-1),t=tangents.at(-1),sign=Math.sign(angle),center=add(p,mul([-t[2],0,t[0]],r*sign)),a=sub(p,center),count=Math.ceil(Math.abs(angle)*r/2);for(let i=1;i<=count;i++){const u=angle*i/count,c=Math.cos(u),sn=Math.sin(u),rot=v=>[v[0]*c-v[2]*sn,v[1],v[0]*sn+v[2]*c];node(add(center,rot(a)),rot(t),tag);}}
 function bezier(a,b,c,d,n,tag,side){for(let i=1;i<=n;i++){const u=i/n,v=1-u;node(a.map((x,j)=>v*v*v*x+3*v*v*u*b[j]+3*v*u*u*c[j]+u*u*u*d[j]),a.map((x,j)=>3*v*v*(b[j]-x)+6*v*u*(c[j]-b[j])+3*u*u*(d[j]-c[j])),tag,side);}}
 function loop(center,axis,r,tag){kind='loop';const side=[-axis[2],0,axis[0]],at=(x,y)=>add(center,add(mul(axis,x),[0,y,0]));
  // A continuously curved open C. Its separated feet meet the deck with
  // horizontal tangents; the 100 mm opening is spread across the whole
  // molded strip, rather than made by a short, unphysical ramp knee.
  for(let i=1;i<=600;i++){const u=i/600,a=2*Math.PI*u,h=3*u*u-2*u*u*u,x=r*Math.sin(a)+50-100*h,y=r*(1-Math.cos(a)),dx=r*Math.cos(a)-100*(6*u-6*u*u)/(2*Math.PI),dy=r*Math.sin(a);node(at(x,y),add(mul(axis,dx),[0,dy,0]),tag,side);}kind='floor';
 }

 return{points,tangents,sides,segments,kinds,cumulative,straight,turn,loop,get length(){return cumulative.at(-1);}};
}
// Three open C strips, separated in space as in the original assembly. All
// ground junctions remain at deck height. Explicit R>=50 mm floor turns avoid
// the old nearly-zero-radius Bezier hairpins.
const path=builder([-108,G.deck,50],[0,0,1]);
path.loop([-108,G.deck,0],[0,0,1],154,'orange');const firstLoopEnd=path.length;
path.turn(50,-Math.PI/2);path.turn(50,Math.PI/2);path.straight([-8,G.deck,150]);path.turn(50,-Math.PI/2);
const firstJunctionEnd=path.length;path.loop([-8,G.deck,200],[1,0,0],177,'grey');
path.turn(50,-Math.PI/2);path.straight([-8,G.deck,66]);path.turn(50,Math.PI/2);path.turn(66,-Math.PI/2);
const rightEntry=path.length;
path.loop([108,G.deck,0],[0,0,-1],146,'lime');const secondLoopEnd=path.length-rightEntry;
path.turn(108,-Math.PI);
export const TRACK={points:path.points,segments:path.segments,kinds:path.kinds,sides:path.sides,tangents:path.tangents,ups:path.sides.map((v,i)=>norm(cross(v,path.tangents[i]))),length:path.length,entries:[0,rightEntry],clearDistances:[60,60],cumulative:path.cumulative};
const f0=builder([-158,G.deck,0],[1,0,0]);f0.turn(50,Math.PI/2,'orange');const f1=builder([158,G.deck,0],[-1,0,0]);f1.turn(50,Math.PI/2,'lime');
export const FEEDS=[f0,f1].map(f=>({points:f.points,segments:f.segments,kinds:f.kinds,sides:f.sides,tangents:f.tangents,length:f.length,cumulative:f.cumulative}));
export function samplePath(path,s,closed=false){s=closed?((s%path.length)+path.length)%path.length:clamp(s,0,path.length);const d=path.cumulative;let low=0,high=d.length-1;while(high-low>1){const m=(low+high)>>1;if(d[m]<=s)low=m;else high=m;}const u=(s-d[low])/(d[high]-d[low]),t=norm(add(mul(path.tangents[low],1-u),mul(path.tangents[high],u))),side=norm(add(mul(path.sides[low],1-u),mul(path.sides[high],u)));return{p:add(path.points[low],mul(sub(path.points[high],path.points[low]),u)),t,side,tag:path.segments[low],kind:path.kinds[low]};}
export const sample=s=>samplePath(TRACK,s,true);
// Shared rendered shapes: centers are relative to worldCar's body center.
export const CAR_PARTS=[
 {kind:'box',size:[58,8,28],p:[0,-2.5,0],color:'body'},
 {kind:'box',size:[28,6,20],p:[-2,4.5,0],color:'body'},
 {kind:'box',size:[15,1,18],p:[2,8,0],color:'#234659'},
 {kind:'box',size:[2,3,20],p:[28,-1.5,0],color:'#ebeee9'},
 {kind:'box',size:[2,3,18],p:[-28,-1.5,0],color:'#3b3b37'},
 ...[-18,18].flatMap(x=>[-11.5,11.5].map(z=>({kind:'cylinder',radius:5,height:5,p:[x,-3.5,z],color:'#242929'})))];
// Soft outer rollers: nominal centered squeeze is 1 mm. Curved approaches
// can compress the foam by about 3 mm; the separately tested r2 hub is rigid.
export const BOOSTERS=[[[-108,G.deck,50],[0,0,1]],[[42,G.deck,200],[1,0,0]],[[108,G.deck,-50],[0,0,-1]]].flatMap(([p,t])=>[-1,1].map(sign=>({p:add(add(p,mul(t,8)),mul([-t[2],0,t[0]],sign*21)).map((v,i)=>v+(i===1?6:0)),radius:8,height:10,coreRadius:2,coreHeight:10.6})));
function bodyAxes(p){return[p.t,norm(cross(p.side,p.t)),p.side];}
export function bodyEnvelopeContact(a,b){const A=bodyAxes(a),B=bodyAxes(b),h=[G.carLength/2,G.carHeight/2,G.carWidth/2],delta=sub(a.p,b.p),axes=[...A,...B,...A.flatMap(x=>B.map(y=>cross(x,y)))];let depth=Infinity,normal;
 for(let axis of axes){const length=len(axis);if(length<1e-8)continue;axis=mul(axis,1/length);const radius=axes=>h.reduce((sum,v,i)=>sum+v*Math.abs(dot(axes[i],axis)),0),overlap=radius(A)+radius(B)-Math.abs(dot(delta,axis));if(overlap<=0)return null;if(overlap<depth){depth=overlap;normal=mul(axis,dot(delta,axis)<0?-1:1);}}
 return{normal,depth};
}
// The envelope is broad phase only: impulses and terminal separation require
// contact between the same chassis, cabin, bumpers or tyres drawn on screen.
export function carShapes(pose){const axes=bodyAxes(pose),transform=p=>add(pose.p,axes.reduce((v,a,i)=>add(v,mul(a,p[i])),[0,0,0]));return CAR_PARTS.map(part=>part.kind==='box'?{kind:'box',p:transform(part.p),axes,half:part.size.map(v=>v/2)}:{kind:'cylinder',p:transform(part.p),axis:axes[2],radius:part.radius,height:part.height});}
export const carMaterial=createCarMaterial(CAR_PARTS);
export function bodyContact(a,b,options){if(!bodyEnvelopeContact(a,b))return null;return carMaterial.contact(a,b,options);}
function shapeSupport(shape,d){if(shape.kind==='hull'){let best=shape.vertices[0],score=dot(best,d);for(const v of shape.vertices){const a=dot(v,d);if(a>score){score=a;best=v;}}return best;}if(shape.kind==='box')return shape.axes.reduce((p,a,i)=>add(p,mul(a,shape.half[i]*(dot(a,d)>=0?1:-1))),shape.p);const along=dot(shape.axis,d),radial=sub(d,mul(shape.axis,along));return add(add(shape.p,mul(shape.axis,shape.height/2*(along>=0?1:-1))),mul(norm(radial),shape.radius));}
// GJK against exact convex boxes and finite analytic cylinders. This tests
// the same tyre/chassis and roller parts drawn by the renderer.
export function convexOverlap(a,b){const support=d=>sub(shapeSupport(a,d),shapeSupport(b,mul(d,-1)));let direction=sub(b.p,a.p);if(len(direction)<1e-8)direction=[1,0,0];let simplex=[support(direction)];direction=mul(simplex[0],-1);
 function line(){const [A,B]=simplex,AB=sub(B,A),AO=mul(A,-1);if(dot(AB,AO)>0)direction=cross(cross(AB,AO),AB);else{simplex=[A];direction=AO;}}
 function triangle(){const [A,B,C]=simplex,AB=sub(B,A),AC=sub(C,A),AO=mul(A,-1),ABC=cross(AB,AC);if(dot(cross(ABC,AC),AO)>0){if(dot(AC,AO)>0){simplex=[A,C];direction=cross(cross(AC,AO),AC);}else{simplex=[A,B];line();}}else if(dot(cross(AB,ABC),AO)>0){simplex=[A,B];line();}else if(dot(ABC,AO)>0)direction=ABC;else{simplex=[A,C,B];direction=mul(ABC,-1);}}
 for(let iteration=0;iteration<40;iteration++){if(len(direction)<1e-8)return true;const point=support(direction);if(dot(point,direction)<0)return false;if(simplex.some(p=>len(sub(p,point))<1e-10))return false;simplex.unshift(point);if(simplex.length===2)line();else if(simplex.length===3)triangle();else{const [A,B,C,D]=simplex,AO=mul(A,-1);let outside=false;for(let [x,y,opposite]of[[B,C,D],[C,D,B],[D,B,C]]){let n=cross(sub(x,A),sub(y,A));if(dot(n,sub(opposite,A))>0){[x,y]=[y,x];n=mul(n,-1);}if(dot(n,AO)>0){simplex=[A,x,y];triangle();outside=true;break;}}if(!outside)return true;}}
 return false;
}
function closestPoint(shape,p){if(shape.kind==='box')return shape.axes.reduce((q,a,i)=>add(q,mul(a,clamp(dot(sub(p,shape.p),a),-shape.half[i],shape.half[i]))),shape.p);const d=sub(p,shape.p),along=dot(d,shape.axis),radial=sub(d,mul(shape.axis,along));return add(add(shape.p,mul(shape.axis,clamp(along,-shape.height/2,shape.height/2))),mul(norm(radial),Math.min(shape.radius,len(radial))));}
export function boosterTouches(pose,angle){const axes=bodyAxes(pose),transform=p=>add(pose.p,axes.reduce((v,a,i)=>add(v,mul(a,p[i])),[0,0,0])),contacts=[];for(const roller of BOOSTERS){const p=rotate(roller.p,angle);if(len(sub(p,pose.p))>45)continue;const wheel={kind:'cylinder',p,axis:[0,1,0],radius:roller.radius,height:roller.height};let best=null,hardContact=false;for(const part of CAR_PARTS){const shape=part.kind==='box'?{kind:'box',p:transform(part.p),axes,half:part.size.map(v=>v/2)}:{kind:'cylinder',p:transform(part.p),axis:axes[2],radius:part.radius,height:part.height};if(!convexOverlap(shape,wheel))continue;hardContact ||= convexOverlap(shape,{...wheel,radius:roller.coreRadius,height:roller.coreHeight});const q=closestPoint(shape,p),radial=[q[0]-p[0],0,q[2]-p[2]],distance=len(radial),normal=distance>1e-8?mul(radial,1/distance):norm([pose.p[0]-p[0],0,pose.p[2]-p[2]]),depth=Math.max(0,roller.radius-distance);if(!best||depth>best.depth)best={point:q,normal,depth};}if(best)contacts.push({...best,hardContact});}return contacts;}
export const boosterContact=(pose,angle)=>boosterTouches(pose,angle).length>0;
const guideGrid=new Map(),guardParts=GUIDES.map(vertices=>{const low=[0,1,2].map(i=>Math.min(...vertices.map(v=>v[i]))),high=[0,1,2].map(i=>Math.max(...vertices.map(v=>v[i])));return{kind:'hull',vertices,low,high,p:mul(add(low,high),.5)};});
for(let i=0;i<guardParts.length;i++){const g=guardParts[i];for(let x=Math.floor(g.low[0]/48);x<=Math.floor(g.high[0]/48);x++)for(let y=Math.floor(g.low[1]/48);y<=Math.floor(g.high[1]/48);y++)for(let z=Math.floor(g.low[2]/48);z<=Math.floor(g.high[2]/48);z++){const key=[x,y,z].join(',');if(!guideGrid.has(key))guideGrid.set(key,[]);guideGrid.get(key).push(i);}}
export function guideContact(pose,angle){const local={p:rotate(pose.p,-angle),t:rotate(pose.t,-angle),side:rotate(pose.side,-angle)},axes=bodyAxes(local),extent=[0,1,2].map(i=>29*Math.abs(axes[0][i])+8.5*Math.abs(axes[1][i])+14*Math.abs(axes[2][i])),low=sub(local.p,extent),high=add(local.p,extent),indices=new Set();for(let x=Math.floor(low[0]/48);x<=Math.floor(high[0]/48);x++)for(let y=Math.floor(low[1]/48);y<=Math.floor(high[1]/48);y++)for(let z=Math.floor(low[2]/48);z<=Math.floor(high[2]/48);z++)for(const i of guideGrid.get([x,y,z].join(','))??[])indices.add(i);
 const transform=p=>add(local.p,axes.reduce((v,a,i)=>add(v,mul(a,p[i])),[0,0,0]));let parts=null;for(const index of indices){const guard=guardParts[index];if(low.some((v,i)=>v>guard.high[i])||high.some((v,i)=>v<guard.low[i]))continue;parts??=CAR_PARTS.map(part=>part.kind==='box'?{kind:'box',p:transform(part.p),axes,half:part.size.map(v=>v/2)}:{kind:'cylinder',p:transform(part.p),axis:axes[2],radius:part.radius,height:part.height});for(const part of parts)if(convexOverlap(part,guard))return true;}return false;}
// Fixed launcher rails are also visible rigid material. They become relevant
// if an inlet collision gives a previously straight incoming car lateral motion.
const fixedEntryRails=[-1,1].flatMap(sign=>[-27,27].map(z=>({kind:'box',p:[sign*485,51.5,z],axes:[[1,0,0],[0,1,0],[0,0,1]],half:[225,3.5,1.2]})));
export function entryGuardContact(pose,angle){if(guideContact(pose,angle))return true;if(Math.abs(pose.p[0])<225||Math.abs(pose.p[0])>750||Math.abs(pose.p[2])>65)return false;const shapes=carShapes(pose);return fixedEntryRails.some(rail=>shapes.some(shape=>convexOverlap(shape,rail)));}
// The finish is the inlet cross-section after a full route traversal. Test all
// rendered material against that plane, not only the car centre's arclength.
export function wholeCarCircuitClearance(pose,entry,angle){
 const gate=sample(TRACK.entries[entry]),origin=rotate(gate.p,angle),normal=rotate(gate.t,angle);
 return Math.min(...carShapes(pose).map(shape=>dot(sub(shapeSupport(shape,mul(normal,-1)),origin),normal)));
}
export function createSimulation(seed=1,blueSide="right"){
 let time=0,advanceRemainder=0,power=true,brake=false,angle=G.initialAngle,omega=G.rotorRate,phase='active',reason=null,events=[],loaded={left:true,right:true},settings={left:1,right:1};
 // Start empty; normal controls generate the two-car middle game.
 let cars=[];
 const reserved={left:{id:'red',color:'#ef4c37'},right:{id:'yellow',color:'#f1c42d'}};reserved[blueSide]={id:'blue',color:'#267ed2'};
 const event=(type,extra={})=>events.push({time,type,...extra});
 function supportSample(c,s){if(c.mode==='feed'||c.mode==='tongue'){const f=FEEDS[c.entry];if(s<0){const q=samplePath(f,0);return{...q,p:add(q.p,mul(q.t,s))};}if(s>f.length)return sample(TRACK.entries[c.entry]+s-f.length);return samplePath(f,s);}if(c.entered&&c.distance<32&&s<TRACK.entries[c.entry])return samplePath(FEEDS[c.entry],FEEDS[c.entry].length+s-TRACK.entries[c.entry]);return sample(s);}
 function wheelPose(c){const yaw=wrapYaw(c.yaw??0),s=c.mode==='tongue'?(c.entry===0?c.local[0]+158:158-c.local[0]):c.mode==='feed'?c.feedS:c.s,at=x=>{const q=supportSample(c,x),up=norm(cross(q.side,q.t)),lane=(c.lat??0)+Math.sign(x-s)*18*Math.sin(yaw);return{q,p:add(add(q.p,mul(q.side,lane)),mul(up,5))};};let lo=10,hi=30;
  for(let i=0;i<11;i++){const d=(lo+hi)/2;if(len(sub(at(s+d).p,at(s-d).p))<36)lo=d;else hi=d;}
  const d=(lo+hi)/2,f=at(s+d),r=at(s-d),t=norm(sub(f.p,r.p)),raw=add(f.q.side,r.q.side),side=norm(sub(raw,mul(t,dot(raw,t)))),up=norm(cross(side,t));return{p:add(mul(add(f.p,r.p),.5),mul(up,3.5)),t,side,wheelFront:f.p,wheelRear:r.p};
 }
 function wheelFootprintSupported(c){const yaw=wrapYaw(c.yaw??0),lat=c.lat??0,halfWidth=G.carWidth/2*Math.abs(Math.cos(yaw)),front=lat+18*Math.sin(yaw),rear=lat-18*Math.sin(yaw);let widths;
  if(c.mode==='tongue')widths=[40,40];else if(c.mode==='feed'){const f=FEEDS[c.entry],widthAt=s=>(80-28*clamp((s-55)/(f.length-55),0,1))/2;widths=[widthAt(c.feedS+18*Math.cos(yaw)),widthAt(c.feedS-18*Math.cos(yaw))];}else widths=[26,26];
  const inLane=Math.abs(front)+halfWidth<=widths[0]&&Math.abs(rear)+halfWidth<=widths[1];return inLane||roadWheelSupport(worldCar(c),angle).all;
 }
 function worldCar(c){if(c.mode==='track'||c.mode==='feed'||c.mode==='tongue'){const pose=wheelPose(c);return{p:rotate(pose.p,angle),t:rotate(pose.t,angle),side:rotate(pose.side,angle),wheelFront:rotate(pose.wheelFront,angle),wheelRear:rotate(pose.wheelRear,angle)};}const t=c.t??[c.side==='left'?1:-1,0,0];return{p:c.p,t,side:c.bodySide??norm([-t[2],0,t[0]])};}
 function routeFrame(c){const s=c.mode==='tongue'?(c.entry===0?c.local[0]+158:158-c.local[0]):c.mode==='feed'?c.feedS:c.s,q=supportSample(c,s),up=norm(cross(q.side,q.t)),curvature=mul(sub(supportSample(c,s+8).t,supportSample(c,s-8).t),1/16);return{t:rotate(q.t,angle),side:rotate(q.side,angle),up:rotate(up,angle),normalAcceleration:G.gravity*up[1]+c.v*c.v*dot(curvature,up),supported:wheelFootprintSupported(c)};}
 const rotorVelocity=p=>mul([p[2],0,-p[0]],omega);
 const relativeVelocity=(c,f)=>add(mul(f.t,c.v??0),mul(f.side,c.latV??0));
 function worldVelocity(c,w=worldCar(c),f=null){if(c.mode==='approach'||c.mode==='entry-flight'||c.mode==='fallen')return c.velocity;f??=routeFrame(c);return add(relativeVelocity(c,f),rotorVelocity(w.p));}
 function derail(c,why){const w=worldCar(c),velocity=worldVelocity(c,w);
  if(!freeContact(c)){const axes=bodyAxes(w);let angular=[0,omega,0];for(const q of contactDescription(c).coords){const plus=bodyAxes(q.trial(q.eps)),minus=bodyAxes(q.trial(-q.eps)),rate=axes.reduce((v,a,i)=>add(v,mul(cross(a,sub(plus[i],minus[i])),1/(4*q.eps))),[0,0,0]);angular=add(angular,mul(rate,q.get()));}c.entryAngularMomentum=axes.reduce((L,a,i)=>add(L,mul(a,ENTRY_INERTIA[i]*dot(angular,a))),[0,0,0]);}
  c.p=w.p;c.t=w.t;c.bodySide=w.side;c.velocity=velocity;c.mode='fallen';c.entryAngularVelocity=entryInverseInertia(c,c.entryAngularMomentum??[0,0,0]);c.why=why;event('derailed',{car:c.id,why,position:c.p.slice()});}
 function lateralStep(c,dt,width){c.lat??=0;c.latV??=0;c.yaw=wrapYaw(c.yaw??0);c.yawV??=0;const w=worldCar(c),frame=routeFrame(c),up=norm(cross(w.side,w.t));let force=0,contactTorques=[];
  for(const contact of boosterTouches(w,angle)){if(contact.hardContact){derail(c,'A car hit a rigid booster axle.');return false;}const arm=sub(contact.point,w.p),velocity=add(relativeVelocity(c,frame),mul(cross(up,arm),-c.yawV)),magnitude=Math.max(0,8000*S2*contact.depth-5*S*dot(velocity,contact.normal)),f=mul(contact.normal,magnitude);force+=dot(f,frame.side);contactTorques.push(-dot(cross(arm,f),up));}
  if((Math.abs(c.lat)+Math.abs(c.latV)/S>.001)&&guideContact(w,angle)){const sign=Math.sign(c.lat)||Math.sign(c.latV),penetration=Math.max(0,Math.abs(c.lat)-(width/2-G.carWidth/2-1.2)),normalForce=Math.max(0,80000*S2*penetration+500*S*sign*c.latV);force-=sign*normalForce;const arm=18*Math.sign(c.yaw*sign);contactTorques.push(arm*(-sign*normalForce));}
  // The route supplies nominal constrained turning. Do not integrate that
  // full turning torque again as a free heading change. Tyre friction below
  // acts only on the actual wheel-side component of route-relative motion.
  c.latV+=force*dt;
  const tyre=wheelFriction({v:c.v,latV:c.latV,sideAlong:dot(w.side,frame.t),sideAcross:dot(w.side,frame.side),normalAcceleration:frame.normalAcceleration,dt,supported:frame.supported});
  c.v=tyre.v;c.latV=tyre.latV;c.lat+=c.latV*dt;
  // Reduced entry-heading error, not a free rigid-body angular momentum.
  // Actual contacts must provide a torque in the required correcting sense;
  // both correction rate and acceleration are finite. Wheel-road friction
  // damps relative yaw RATE only; it never pulls a free heading error to zero.
  const requested=clamp(-4000*S2*c.yaw-120*S*c.yawV,-200*S2,200*S2),aligning=contactTorques.some(t=>t*requested>1e-6*S2*S2);
  if(aligning)c.yawV+=requested*dt;
  c.yawV=clamp(c.yawV,-12*S,12*S);if(frame.supported&&frame.normalAcceleration>0)c.yawV*=Math.exp(-25*S*dt);c.yaw=wrapYaw(c.yaw+c.yawV*dt);return true;

 }

 function submit(a){if(phase!=='active')return{accepted:false,error:'The episode has ended; reset to try again.'};
  if(a.noop||a.action==='wait')return{accepted:true,error:null};
  if(a.action==='power'){power=a.on;event('power',{on:power});return{accepted:true,error:null};}
  if(a.action==='brake'){brake=a.on;event('rotation-brake',{on:brake});return{accepted:true,error:null};}
  if(a.action==='setting'){settings[a.side]=a.level;return{accepted:true,error:null};}
  if(a.action==='load'){if(loaded[a.side])return{accepted:false,error:'This launcher is already loaded.'};if(cars.some(c=>c.id===reserved[a.side].id))return{accepted:false,error:'That car is already in play.'};loaded[a.side]=true;return{accepted:true,error:null};}
  if(a.action==='launch'){
   const side=a.side;if(!loaded[side])return{accepted:false,error:'The launcher has no car.'};loaded[side]=false;
   const sign=side==='left'?1:-1,v=G.launchSpeeds[settings[side]-1];cars.push({...reserved[side],side,mode:'approach',p:[-sign*G.launchX,G.deck+G.carHeight/2,0],t:[sign,0,0],v,velocity:[sign*v,0,0],entered:false});event('launch',{side,level:settings[side],car:reserved[side].id});if(reserved[side].id==='blue')reserved[side]=side==='left'?{id:'red',color:'#ef4c37'}:{id:'yellow',color:'#f1c42d'};else if(reserved[side].id==='red')reserved[side]={id:'green',color:'#2ea96b'};return{accepted:true,error:null};}
  return{accepted:false,error:'Unknown control.'};
 }
 const freeEntry=c=>c.mode==='approach'||c.mode==='entry-flight',freeContact=c=>freeEntry(c)||c.mode==='fallen';
 function contactSave(c){if(freeContact(c))return{free:true,p:c.p.slice(),t:c.t.slice(),side:(c.bodySide??norm([-c.t[2],0,c.t[0]])).slice()};return{s:c.s,distance:c.distance,feedS:c.feedS,local:c.local?.slice(),lat:c.lat??0,yaw:c.yaw??0};}
 function contactRestore(c,q){if(q.free){c.p=q.p.slice();c.t=q.t.slice();c.bodySide=q.side.slice();return;}c.s=q.s;c.distance=q.distance;c.feedS=q.feedS;if(q.local)c.local=q.local.slice();c.lat=q.lat;c.yaw=q.yaw;}
 function contactMove(c,d){if(freeContact(c)){c.p=add(c.p,d.slice(0,3));const axes=[c.t,norm(cross(c.bodySide,c.t)),c.bodySide],rotation=axes.reduce((r,a,i)=>add(r,mul(a,d[i+3])),[0,0,0]);orientEntry(c,rotation,1);return;}if(c.mode==='track'){c.s+=d[0];c.distance+=d[0];}else if(c.mode==='feed')c.feedS+=d[0];else{c.local[0]+=(c.entry===0?1:-1)*d[0];}c.lat=(c.lat??0)+d[1];c.yaw=wrapYaw((c.yaw??0)+d[2]);if(c.mode==='tongue')c.local[2]=(c.entry===0?1:-1)*c.lat;}
 function contactDescription(c){const trial=(axis,delta)=>{const saved=contactSave(c);try{const d=Array(freeContact(c)?6:3).fill(0);d[axis]=delta;contactMove(c,d);return worldCar(c);}finally{contactRestore(c,saved);}};
  if(freeContact(c)){
   c.bodySide??=norm([-c.t[2],0,c.t[0]]);c.entryAngularMomentum??=[0,0,0];
   const axes=[c.t.slice(),norm(cross(c.bodySide,c.t)),c.bodySide.slice()];
   // All contacts use the current rotor frame. Subtract its rigid velocity
   // field at the free COM AND its angular velocity; together these remove
   // the same field at every material contact point. Impulse increments are
   // written to world linear velocity and world angular momentum.
   return{coords:[...axes.map((_,i)=>({eps:.001,inv:1,get:()=>c.velocity[i]-rotorVelocity(c.p)[i],set:v=>{c.velocity[i]+=v-(c.velocity[i]-rotorVelocity(c.p)[i]);},trial:d=>trial(i,d)})),...axes.map((axis,i)=>({eps:1e-6,inv:1/ENTRY_INERTIA[i],get:()=>dot(sub(entryInverseInertia(c,c.entryAngularMomentum),[0,omega,0]),axis),set:v=>{const old=dot(sub(entryInverseInertia(c,c.entryAngularMomentum),[0,omega,0]),axis);c.entryAngularMomentum=add(c.entryAngularMomentum,mul(axis,(v-old)*ENTRY_INERTIA[i]));},trial:d=>trial(i+3,d)}))]};
  }
  const inertia=(G.carLength*G.carLength+G.carWidth*G.carWidth)/12;
  return{coords:['v','latV','yawV'].map((key,i)=>{const eps=i===2?1e-6:.001,metric=i===2?1:len(sub(trial(i,eps).p,trial(i,-eps).p))/(2*eps);return{eps,inv:i===2?1/inertia:1/Math.max(1e-9,metric*metric),get:()=>c[key]??0,set:v=>c[key]=v,trial:d=>trial(i,d)};})};
 }
 const resolveCarContacts=createContactSolver({pose:worldCar,contact:bodyContact,parts:carMaterial.parts,describe:contactDescription,move:contactMove,save:contactSave,restore:contactRestore,event,rateScale:S});
 function step(dt){if(phase!=='active')return;time+=dt;
  omega+=clamp((power&&!brake?G.rotorRate:0)-omega,-G.rotorAcceleration*dt,G.rotorAcceleration*dt);angle+=omega*dt;
  for(const c of cars){
   if(c.mode==='approach'||c.mode==='entry-flight'){
    const entryContact=advanceEntry(c,dt,angle,G.gravity,S),supported=roadWheelSupport(worldCar(c),angle,{minGap:-1e-4,maxGap:1e-4,horizontalOnly:true});
    c.entryContact=entryContact;
    if(entryContact.energyChange>1e-4*S2)throw Error('Entry normal contact gained kinetic energy: '+entryContact.energyChange);
    if(entryContact.correctionMm>1)throw Error('Entry road projection exceeded 1 mm: '+entryContact.correctionMm);
    if(!supported.all&&c.mode==='approach'){c.mode='entry-flight';event('partial-entry-support',{car:c.id,position:c.p.slice(),velocity:c.velocity.slice(),supportedWheels:supported.wheels.map(w=>w.supported)});}
    if(supported.all&&c.mode==='entry-flight'){c.mode='approach';event('entry-support-restored',{car:c.id,position:c.p.slice(),velocity:c.velocity.slice(),correctionMm:entryContact.correctionMm});}
    const pose=worldCar(c);
    if(entryGuardContact(pose,angle)){derail(c,'The vehicle hit an actual inlet or launcher guard.');continue;}
    const base={kind:'cylinder',p:[0,33,0],axis:[0,1,0],radius:G.baseRadius,height:22};
    if(carShapes(pose).some(shape=>convexOverlap(shape,base))){derail(c,'The vehicle missed the raised entry road and struck the lower rotating base.');continue;}
    if(carShapes(pose).some(shape=>shapeSupport(shape,[0,-1,0])[1]<0)){derail(c,'The vehicle fell from the entry road onto the table.');continue;}
    const entryCorners=[-G.carLength/2,G.carLength/2].flatMap(x=>[-G.carWidth/2,G.carWidth/2].map(z=>add(c.p,add(mul(pose.t,x),mul(pose.side,z))))),entryX=entryCorners.map(p=>Math.abs(p[0])),rear=Math.max(...entryX),front=Math.min(...entryX);
    if(front<G.baseRadius){
     let good=true,inside=0;
     for(const world of entryCorners){
      const r=Math.hypot(world[0],world[2]);if(r>G.baseRadius)continue;inside++;
      const local=rotate(world,-angle);
      if(Math.abs(local[2])>G.entryHalfWidth||Math.abs(local[0])<G.innerRadius-35)good=false;
     }
     if(good&&rear<G.baseRadius-50&&inside===4&&supported.all){
      const local=rotate([c.p[0],G.deck,c.p[2]],-angle),entry=local[0]<0?0:1,offset=Math.abs(local[0])-112;
      // On the molded straight approach tongue, guide-wheel normal forces
      // constrain lateral drift before it joins the first loop tangent.
      // Preserve the actual incoming world heading in this inlet's frame.
      // Either launcher can meet either inlet after a half turn; using the
      // raw rotor angle gives the wrong relative heading in that case.
      const incoming=rotate(c.t,-angle),frame=samplePath(FEEDS[entry],0),relative=rotate(sub(c.velocity,rotorVelocity(c.p)),-angle);
      c.mode='tongue';c.entry=entry;c.local=local;c.lat=(entry===0?1:-1)*local[2];c.latV=dot(relative,frame.side);c.v=dot(relative,frame.t);c.yaw=wrapYaw(Math.atan2(dot(incoming,frame.side),dot(incoming,frame.t)));c.yawV=omega;c.localVelocity=entry===0?c.v:-c.v;c.entryAt=time;c.entered=true;
      event('whole-car-in-inlet',{car:c.id,position:c.p});
     }
    }
   }else if(c.mode==='tongue'){
    if(!lateralStep(c,dt,80))continue;c.localVelocity=c.entry===0?c.v:-c.v;c.local[0]+=c.localVelocity*dt;c.local[2]=(c.entry===0?1:-1)*c.lat;
    if(!wheelFootprintSupported(c)){derail(c,'The rear wheels left the inlet guide.');continue;}
    if((c.entry===0&&c.local[0]>=-158)||(c.entry===1&&c.local[0]<=158)){c.feedS=Math.abs(c.local[0]-(c.entry===0?-158:158));c.mode='feed';event('entered-feed',{car:c.id,position:worldCar(c).p});}
   }else if(c.mode==='feed'){
    const feed=FEEDS[c.entry],s=samplePath(feed,c.feedS),a=samplePath(feed,c.feedS-2).t,b=samplePath(feed,c.feedS+2).t,k=Math.abs(cross(a,b)[1])/4;
    const traction=power&&boosterContact(worldCar(c),angle)?clamp((G.boostSpeed-c.v)/dt,-G.boostAcceleration,G.boostAcceleration):0;c.v=Math.max(0,c.v+(-G.rollingDrag-.22*c.v*c.v*k+traction)*dt);c.feedS+=c.v*dt;
    const width=80-28*clamp((c.feedS-55)/(feed.length-55),0,1),frontWidth=80-28*clamp((c.feedS+G.carLength/2-55)/(feed.length-55),0,1);if(!lateralStep(c,dt,frontWidth))continue;
    if(!wheelFootprintSupported(c)){derail(c,'The wheels ran outside the tapered inlet guide.');continue;}
    if(c.feedS>=feed.length){c.s=TRACK.entries[c.entry]+c.feedS-feed.length;c.distance=c.feedS-feed.length;c.clearDistance=TRACK.clearDistances[c.entry];c.mode='track';event('joined-circuit',{car:c.id,position:worldCar(c).p});}
   }else if(c.mode==='track'){
    const s=sample(c.s);let acceleration=-G.gravity*s.t[1]-G.rollingDrag*Math.sign(c.v);
    const floorCurvature=s.kind==='floor'?Math.abs(cross(sample(c.s-2).t,sample(c.s+2).t)[1])/4:0;acceleration-=.22*c.v*Math.abs(c.v)*floorCurvature;
    if(power&&boosterContact(worldCar(c),angle))acceleration+=clamp((G.boostSpeed-c.v)/dt,-G.boostAcceleration,G.boostAcceleration);
    c.v+=acceleration*dt;const travel=c.v*dt;c.s+=travel;c.distance+=travel;
    if(!lateralStep(c,dt,52))continue;if(!wheelFootprintSupported(c)){derail(c,'The collision moved the wheel footprint beyond the track guide.');continue;}
    const up=norm(cross(s.side,s.t)),nextT=sample(c.s+8).t,previousT=sample(c.s-8).t,curvature=len(sub(nextT,previousT))/16;
    if(up[1]<-.05&&c.v*c.v*curvature+G.gravity*up[1]<-100*S2){derail(c,'The car lost normal contact with the upper loop.');continue;}
   }else if(c.mode==='fallen'){
    c.velocity[1]-=G.gravity*dt;c.p=add(c.p,mul(c.velocity,dt));if(c.p[1]<G.carHeight/2){c.p[1]=G.carHeight/2;c.velocity=mul(c.velocity,Math.exp(-12*S*dt));c.velocity[1]=0;}
   }
  }
  // Finish material separation for every car, including one that just lost
  // support this substep. Failure does not leave intersecting terminal meshes.
  const live=cars;
  resolveCarContacts(live);
  for(const c of live){if(freeContact(c))c.entryAngularVelocity=entryInverseInertia(c,c.entryAngularMomentum);if(freeEntry(c)){const pose=worldCar(c);if(entryGuardContact(pose,angle))derail(c,'A collision moved the incoming car into an actual inlet or launcher guard.');else if(carShapes(pose).some(shape=>convexOverlap(shape,{kind:'cylinder',p:[0,33,0],axis:[0,1,0],radius:G.baseRadius,height:22})))derail(c,'A collision moved the incoming car into the lower rotating base.');}else if(c.mode!=='fallen'&&!wheelFootprintSupported(c))derail(c,'Actual wheel support was lost following the contact.');}
  if(cars.some(c=>c.mode==='fallen')){phase='failed';reason='A car has crashed or left the track.';}
  const stablySupported=c=>c.mode==='track'&&wheelFootprintSupported(c)&&Math.pow(c.latV??0,2)+Math.pow(29*(c.yawV??0),2)<=80000*S2*1.2*1.2;
  for(const c of cars){
   if(c.completedCircuit||!c.entered||c.mode!=='track'||c.distance<TRACK.length)continue;
   const clearance=wholeCarCircuitClearance(worldCar(c),c.entry,angle);
   if(clearance>=-1e-7){c.completedCircuit=true;event('whole-car-completed-circuit',{car:c.id,distance:c.distance,clearance});}
  }
  if(cars.length===4&&cars.every(stablySupported)&&cars.every((c,i)=>cars.slice(i+1).every(d=>!bodyContact(worldCar(c),worldCar(d))))&&cars.filter(c=>c.id==='green'||c.id==='yellow').every(c=>c.completedCircuit)){
   phase='success';reason='Both newcomers completed a circuit while all four remain on the track.';event('complete');
  }
 }
 // Retry only a contact projection that otherwise throws. Roll back the
 // entire attempted substep, including contact events, then split its time.
 // Collision geometry and penetration tolerances are never relaxed. Normal
 // converged steps follow the original integration path exactly.
 function integrate(h,depth=0){if(phase!=='active')return;
  const saved={time,angle,omega,phase,reason,eventCount:events.length,cars:cars.map(c=>Object.fromEntries(Object.entries(c).map(([k,v])=>[k,Array.isArray(v)?v.slice():v])))};
  try{step(h);}catch(error){
   if(!String(error.message).startsWith('Unresolved actual car material overlap:'))throw error;
   ({time,angle,omega,phase,reason,cars}=saved);events.length=saved.eventCount;
   if(depth>=8)throw error;
   event('contact-integration-refined',{substep:h,depth:depth+1});
   integrate(h/2,depth+1);integrate(h/2,depth+1);
  }
 }
 function advance(dt){
  if(!Number.isFinite(dt)||dt<0)throw Error('Nonnegative finite dt required');
  if(phase!=='active')return;
  advanceRemainder+=dt;
  const count=Math.floor((advanceRemainder+1e-12)/G.dt);
  advanceRemainder-=count*G.dt;
  if(Math.abs(advanceRemainder)<1e-12)advanceRemainder=0;
  for(let i=0;i<count&&phase==='active';i++)integrate(G.dt);
 }
 return{submit,advance,worldCar,state:()=>({seed,time,advanceRemainder,power,brake,angle,omega,phase,reason,loaded:{...loaded},settings:{...settings},cars:cars.map(c=>({...c,world:worldCar(c)})),events:[...events]}),status:()=>({phase,termination:phase==='active'?null:phase})};
}
