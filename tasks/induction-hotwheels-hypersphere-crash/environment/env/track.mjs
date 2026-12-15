import {CAR_TYPES,spec} from './cars.mjs';
// Shared physical/render geometry. Millimetres and seconds; dimensions are
// engineering approximations of JMG48, not measurements or a CAD reproduction.
export const TIME_SCALE=0.4;
// Uniform slow simulation: velocities and inverse-time coefficients scale by
// q; accelerations by q²; durations and numerical timestep by 1/q. The public
// clock still advances a full 0.25 simulated seconds for every action.
export const CFG={timeScale:TIME_SCALE,R:220,H:267,D:145,angle:.73,car:[58,26,35],boost:3720*TIME_SCALE,g:9810*TIME_SCALE**2,h:1/(960*TIME_SCALE),interval:.25,pushSpeed:850*TIME_SCALE,motorRate:250*TIME_SCALE,powerBrake:4*TIME_SCALE,feedBrake:300*TIME_SCALE**2,feedLength:68,drag:95*TIME_SCALE**2,roadHalf:20.5,wall:11,wheelRadius:7,wheelbase:38,wheelTrack:30};
export const V={add:(a,b)=>a.map((v,i)=>v+b[i]),sub:(a,b)=>a.map((v,i)=>v-b[i]),mul:(a,k)=>a.map(v=>v*k),dot:(a,b)=>a.reduce((n,v,i)=>n+v*b[i],0),cross:(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],norm:a=>Math.hypot(...a)};
V.unit=a=>V.mul(a,1/(V.norm(a)||1));V.lerp=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const TAU=2*Math.PI,dirs=[[Math.cos(CFG.angle),0,Math.sin(CFG.angle)],[Math.cos(CFG.angle),0,-Math.sin(CFG.angle)]],mod=(a,n)=>((a%n)+n)%n;
const angle=Math.asin(CFG.D/CFG.R);
export const ROAD_SPHERE={center:[CFG.D/Math.cos(CFG.angle),CFG.H,0],radius:Math.hypot(CFG.R,CFG.D*Math.tan(CFG.angle))};
export const JUNCTIONS=[{theta:Math.PI+angle,kind:'inverted'},{theta:TAU-angle,kind:'upright'}].map((j,id)=>{
 const center=[0,CFG.H-CFG.R*Math.cos(j.theta),0],normal=V.unit(V.sub(ROAD_SPHERE.center,center));
 return {...j,id,center,normal,sphereCenter:ROAD_SPHERE.center,radius:ROAD_SPHERE.radius,innerArc:58,branches:[]};
});
function circular(loop,tau){const sign=loop===0?1:-1,theta=sign*tau,d=dirs[loop];return{p:V.add(V.mul(d,CFG.D+CFG.R*Math.sin(theta)),[0,CFG.H-CFG.R*Math.cos(theta),0]),u:V.add(V.mul(d,-Math.sin(theta)),[0,Math.cos(theta),0])};}
for(const j of JUNCTIONS)for(const loop of[0,1]){const sign=loop===0?1:-1,tau=mod(sign*j.theta,TAU),f=V.mul(V.add(V.mul(dirs[loop],Math.cos(j.theta)),[0,Math.sin(j.theta),0]),sign);j.branches.push({loop,tau,f});}
function loopPoint(loop,tau){const raw=circular(loop,tau),sphereWeight=1;raw.u=V.unit(V.lerp(raw.u,V.unit(V.sub(ROAD_SPHERE.center,raw.p)),sphereWeight));let junction=null;
 for(const j of JUNCTIONS){const b=j.branches[loop],t=(mod(tau-b.tau+Math.PI,TAU)-Math.PI)*CFG.R;if(Math.abs(t)<=j.innerArc)junction=j.id;}
 return{...raw,loop,junction,sphereWeight};
}
export const path=[];const loopSamples=1440,linkSamples=600;
for(const loop of[0,1]){
 for(let i=0;i<loopSamples;i++)path.push(loopPoint(loop,i*TAU/loopSamples));
 const horizontalRadius=CFG.D*Math.tan(CFG.angle),a=loopPoint(loop,0).p,startAngle=Math.atan2(a[2],a[0]-ROAD_SPHERE.center[0]),sweep=loop===0?-2*startAngle:-2*Math.PI-2*startAngle;
 for(let i=0;i<linkSamples;i++){const phi=startAngle+sweep*i/linkSamples,p=[ROAD_SPHERE.center[0]+horizontalRadius*Math.cos(phi),CFG.H-CFG.R,horizontalRadius*Math.sin(phi)],u=V.unit(V.sub(ROAD_SPHERE.center,p));path.push({p,u,loop:-1,junction:null,sphereWeight:1});}

}
let length=0;for(let i=0;i<path.length;i++){path[i].s=length;length+=V.norm(V.sub(path[(i+1)%path.length].p,path[i].p));}export const LENGTH=length;
for(let i=0;i<path.length;i++){const q=path[i],prev=path[mod(i-1,path.length)],next=path[(i+1)%path.length];q.f=V.unit(V.sub(next.p,prev.p));if(q.loop===-1){const flatRight=V.unit(V.cross(q.f,[0,1,0]));q.u=V.sub([0,CFG.R/ROAD_SPHERE.radius,0],V.mul(flatRight,CFG.D*Math.tan(CFG.angle)/ROAD_SPHERE.radius));}q.u=V.unit(V.sub(q.u,V.mul(q.f,V.dot(q.u,q.f))));q.r=V.unit(V.cross(q.f,q.u));}
for(let i=0;i<path.length;i++){const q=path[i],a=path[mod(i-1,path.length)],b=path[(i+1)%path.length],ds=V.norm(V.sub(q.p,a.p))+V.norm(V.sub(b.p,q.p));q.curvature=V.mul(V.sub(b.f,a.f),1/ds);q.curve=1/ROAD_SPHERE.radius;q.lateralCurve=V.dot(q.curvature,q.r);}
for(const j of JUNCTIONS)for(const b of j.branches){const candidates=path.filter(p=>p.loop===b.loop);b.s=candidates.reduce((a,p)=>V.norm(V.sub(p.p,j.center))<V.norm(V.sub(a.p,j.center))?p:a).s;}
export function at(s){s=mod(s,LENGTH);let lo=0,hi=path.length-1;while(lo<hi){const m=Math.ceil((lo+hi)/2);if(path[m].s<=s)lo=m;else hi=m-1;}const a=path[lo],b=path[(lo+1)%path.length],ds=(lo===path.length-1?LENGTH:b.s)-a.s,t=(s-a.s)/ds;let p=V.lerp(a.p,b.p,t),f=V.unit(V.lerp(a.f,b.f,t)),u=V.unit(V.lerp(a.u,b.u,t));const junction=a.junction===b.junction?a.junction:null,sphereWeight=a.sphereWeight+(b.sphereWeight-a.sphereWeight)*t;if(sphereWeight===1){u=V.unit(V.sub(ROAD_SPHERE.center,p));p=V.sub(ROAD_SPHERE.center,V.mul(u,ROAD_SPHERE.radius));}u=V.unit(V.sub(u,V.mul(f,V.dot(u,f))));f=V.unit(V.sub(f,V.mul(u,V.dot(f,u))));return{p,f,u,r:V.unit(V.cross(f,u)),loop:a.loop,junction,sphereWeight,curve:a.curve+(b.curve-a.curve)*t,lateralCurve:a.lateralCurve+(b.lateralCurve-a.lateralCurve)*t,s};}
export function roadPoint(s,lateral=0,height=0){const p=at(s),linear=V.add(p.p,V.mul(p.r,lateral)),radial=V.unit(V.sub(linear,ROAD_SPHERE.center)),sphere=V.add(ROAD_SPHERE.center,V.mul(radial,ROAD_SPHERE.radius)),u=V.unit(V.lerp(p.u,V.mul(radial,-1),p.sphereWeight));return{p:V.add(V.lerp(linear,sphere,p.sphereWeight),V.mul(u,height)),u};}
// The separate feed tray bends outside the returning powered lane. Its final
// tangent joins the live entry; a queued car is not parked inside live traffic.
function rawFeed(distance){const start=at(0),straight=0,radius=40,turn=2*CFG.angle,phi0=Math.PI+CFG.angle,d=Math.max(0,distance-straight),a=Math.min(turn,d/radius),phi=phi0-a,back=[Math.cos(phi),0,Math.sin(phi)];let p=V.sub(start.p,V.mul(start.f,Math.min(distance,straight)));if(distance>straight){p=V.add(p,[radius*(Math.sin(phi0)-Math.sin(phi)),0,radius*(Math.cos(phi)-Math.cos(phi0))]);if(d>radius*turn)p=V.add(p,V.mul(back,d-radius*turn));}const f=distance<=straight?start.f:V.mul(back,-1),flatRight=V.unit(V.cross(f,[0,1,0])),u=V.sub([0,CFG.R/ROAD_SPHERE.radius,0],V.mul(flatRight,CFG.D*Math.tan(CFG.angle)/ROAD_SPHERE.radius));return{p,f,u,r:V.unit(V.cross(f,u))};}
function projectedFeed(raw){const q=rawFeed(raw);return V.add(ROAD_SPHERE.center,V.mul(V.unit(V.sub(q.p,ROAD_SPHERE.center)),ROAD_SPHERE.radius));}
// Parameterize the real approach by arc length. Projecting an indefinitely
// long planar tail would compress car spacing and shrink the road's width.
const feedNodes=[];let feedArc=0;for(let d=0;d<=100;d+=.5){const p=projectedFeed(d);if(feedNodes.length)feedArc+=V.norm(V.sub(p,feedNodes.at(-1).p));feedNodes.push({p,s:feedArc});}
const feedTail=feedNodes.at(-1),feedTailN=V.unit(V.sub(feedTail.p,ROAD_SPHERE.center)),feedTailT=V.unit(V.sub(projectedFeed(100.01),projectedFeed(99.99)));
function feedCenter(d){if(d<0)return at(-d).p;if(d>=feedTail.s){const a=(d-feedTail.s)/ROAD_SPHERE.radius;return V.add(ROAD_SPHERE.center,V.mul(V.add(V.mul(feedTailN,Math.cos(a)),V.mul(feedTailT,Math.sin(a))),ROAD_SPHERE.radius));}let lo=0,hi=feedNodes.length-1;while(lo<hi){const mid=Math.ceil((lo+hi)/2);if(feedNodes[mid].s<=d)lo=mid;else hi=mid-1;}const a=feedNodes[lo],b=feedNodes[lo+1],p=V.lerp(a.p,b.p,(d-a.s)/(b.s-a.s));return V.add(ROAD_SPHERE.center,V.mul(V.unit(V.sub(p,ROAD_SPHERE.center)),ROAD_SPHERE.radius));}
export function feedAt(distance){if(distance<0)return at(-distance);const p=feedCenter(distance),u=V.unit(V.sub(ROAD_SPHERE.center,p)),h=.02,f=V.unit(V.sub(feedCenter(distance-h),feedCenter(distance+h)));return{p,u,f,r:V.unit(V.cross(f,u)),s:-distance};}
export function feedPoint(distance,lateral=0,height=0){if(distance<0)return roadPoint(-distance,lateral,height);const q=feedAt(distance),n=V.unit(V.sub(V.add(q.p,V.mul(q.r,lateral)),ROAD_SPHERE.center)),u=V.mul(n,-1);return{p:V.add(ROAD_SPHERE.center,V.mul(n,ROAD_SPHERE.radius-height)),u};}
// A rigid body's origin is derived from the four tyre contacts, including both
// axles. This is also used by collision, so rendering does not invent a pose.
function solveVehiclePose(s,entryDistance=null,type='coupe'){
 const car=spec(type);
 const start=at(0);function contact(offset,side){if(entryDistance!==null&&entryDistance+offset<0){return feedPoint(-(entryDistance+offset),side*CFG.wheelTrack/2);}return roadPoint(s+offset,side*CFG.wheelTrack/2);}
 let span=CFG.wheelbase/2,front,back,points;
 for(let iteration=0;iteration<3;iteration++){points=[[-span,-1],[-span,1],[span,-1],[span,1]].map(([off,side])=>{const c=contact(off,side);return V.add(c.p,V.mul(c.u,CFG.wheelRadius));});back=V.mul(V.add(points[0],points[1]),.5);front=V.mul(V.add(points[2],points[3]),.5);span*=CFG.wheelbase/V.norm(V.sub(front,back));}
 let f=V.unit(V.sub(front,back));const left=V.mul(V.add(points[0],points[2]),.5),right=V.mul(V.add(points[1],points[3]),.5);let r=V.unit(V.sub(right,left)),u=V.unit(V.cross(r,f)),wheelCenter=V.mul(V.add(front,back),.5);
 // A rigid chassis rests on a supporting tyre plane, not an average that
 // places half its tyres inside a twisting road. Choose the lowest supporting
 // plane; a lightly unloaded fourth tyre is allowed.
 const xz=[[-19,-15],[-19,15],[19,-15],[19,15]],heights=points.map(p=>V.dot(V.sub(p,wheelCenter),u));let selected=null;
 for(let omit=0;omit<4;omit++){const ids=[0,1,2,3].filter(i=>i!==omit),[a,b,c]=ids,ax=xz[b][0]-xz[a][0],az=xz[b][1]-xz[a][1],bx=xz[c][0]-xz[a][0],bz=xz[c][1]-xz[a][1],det=ax*bz-az*bx,dh=heights[b]-heights[a],eh=heights[c]-heights[a],slopeX=(dh*bz-az*eh)/det,slopeZ=(ax*eh-dh*bx)/det,h=heights[a]-slopeX*xz[a][0]-slopeZ*xz[a][1];if(xz.every(([x,z],i)=>slopeX*x+slopeZ*z+h>=heights[i]-1e-8)&&(!selected||h<selected.h))selected={slopeX,slopeZ,h};}
 if(selected){wheelCenter=V.add(wheelCenter,V.mul(u,selected.h));f=V.unit(V.add(f,V.mul(u,selected.slopeX)));r=V.unit(V.add(r,V.mul(u,selected.slopeZ)));u=V.unit(V.cross(r,f));r=V.unit(V.cross(f,u));}
 let p=V.sub(wheelCenter,V.mul(u,CFG.wheelRadius));
 function ground(qs,l){if(entryDistance!==null&&entryDistance+qs-s<0){return feedPoint(-(entryDistance+qs-s),l);}return roadPoint(qs,l);}
 function nearest(world,qs,l){for(let n=0;n<7;n++){const q=ground(qs,l),d=V.sub(q.p,world),h=.02,ds=V.mul(V.sub(ground(qs+h,l).p,ground(qs-h,l).p),1/(2*h)),dl=V.mul(V.sub(ground(qs,l+h).p,ground(qs,l-h).p),1/(2*h)),aa=V.dot(ds,ds),ab=V.dot(ds,dl),bb=V.dot(dl,dl),a=V.dot(ds,d),b=V.dot(dl,d),det=aa*bb-ab*ab,stepS=(bb*a-ab*b)/det,stepL=(aa*b-ab*a)/det;qs-=Math.max(-5,Math.min(5,stepS));l-=Math.max(-5,Math.min(5,stepL));if(Math.abs(stepS)+Math.abs(stepL)<1e-7)break;}return ground(qs,l);}
 const tyreEdges=[-car.wheelTrack/2-car.wheelWidth/2,-car.wheelTrack/2+car.wheelWidth/2,car.wheelTrack/2-car.wheelWidth/2,car.wheelTrack/2+car.wheelWidth/2];
 const tyreBottoms=[-19,19].flatMap(x=>tyreEdges.map(z=>[x,z]));
 // Exact tyre-width support: fit the lowest plane above all eight lower rim
 // edges. This keeps the finite cylinder tyres outside the actual road, rather
 // than treating each wheel as a centre point or allowing penetration.
 for(let iteration=0;iteration<2;iteration++){
  const needs=tyreBottoms.map(([x,z])=>{const world=V.add(V.add(p,V.mul(f,x)),V.mul(r,z)),q=nearest(world,s+x,z);return -V.dot(V.sub(world,q.p),q.u)/V.dot(u,q.u);});let best=null;
  for(let a=0;a<8;a++)for(let b=a+1;b<8;b++)for(let c=b+1;c<8;c++){const ax=tyreBottoms[b][0]-tyreBottoms[a][0],az=tyreBottoms[b][1]-tyreBottoms[a][1],bx=tyreBottoms[c][0]-tyreBottoms[a][0],bz=tyreBottoms[c][1]-tyreBottoms[a][1],det=ax*bz-az*bx;if(Math.abs(det)<1e-8)continue;const dh=needs[b]-needs[a],eh=needs[c]-needs[a],aX=(dh*bz-az*eh)/det,aZ=(ax*eh-dh*bx)/det,h=needs[a]-aX*tyreBottoms[a][0]-aZ*tyreBottoms[a][1];if((!best||h<best.h)&&tyreBottoms.every(([x,z],i)=>aX*x+aZ*z+h>=needs[i]-1e-7))best={aX,aZ,h};}
  if(best){p=V.add(p,V.mul(u,best.h));f=V.unit(V.add(f,V.mul(u,best.aX)));r=V.unit(V.add(r,V.mul(u,best.aZ)));u=V.unit(V.cross(r,f));r=V.unit(V.cross(f,u));}
 }
 // Verify the bottom plus its two adjacent vertices on the same20-sided tyre
 // cylinder used by the renderer. Only a residual nonpenetration correction
 // remains after the supporting-plane solve, normally below numerical mesh error.
 let lift=0;for(const axle of[-19,19])for(const z of tyreEdges)for(const theta of[-Math.PI/10,0,Math.PI/10]){const x=axle+7*Math.sin(theta),y=7*(1-Math.cos(theta)),world=V.add(V.add(V.add(p,V.mul(f,x)),V.mul(r,z)),V.mul(u,y)),q=nearest(world,s+x,z);lift=Math.max(lift,-V.dot(V.sub(world,q.p),q.u)/V.dot(u,q.u));}if(lift>0)p=V.add(p,V.mul(u,lift+1e-5));
 return{p,f,u,r,s:mod(s,LENGTH)};
}
const vehicleSamples=Object.fromEntries(Object.keys(CAR_TYPES).map(type=>[type,path.map(p=>solveVehiclePose(p.s,null,type))])),entryPoseCache=new Map();
export function vehiclePose(s,entryDistance=null,type='coupe'){if(entryDistance!==null){const key=type+':'+s+':'+entryDistance;if(entryPoseCache.has(key))return entryPoseCache.get(key);const result=solveVehiclePose(s,entryDistance,type);for(const v of [result.p,result.f,result.u,result.r])Object.freeze(v);Object.freeze(result);if(entryPoseCache.size>20000)entryPoseCache.clear();entryPoseCache.set(key,result);return result;}s=mod(s,LENGTH);let lo=0,hi=path.length-1;while(lo<hi){const m=Math.ceil((lo+hi)/2);if(path[m].s<=s)lo=m;else hi=m-1;}const a=vehicleSamples[type][lo],b=vehicleSamples[type][(lo+1)%path.length],end=lo===path.length-1?LENGTH:path[lo+1].s,t=(s-path[lo].s)/(end-path[lo].s),f=V.unit(V.lerp(a.f,b.f,t)),u0=V.unit(V.lerp(a.u,b.u,t)),r=V.unit(V.cross(f,u0)),u=V.unit(V.cross(r,f));return{p:V.lerp(a.p,b.p,t),f,u,r,s};}
export function carPose(c){return c.free?c.pose:vehiclePose(c.s,c.newCar&&c.distance<35?c.distance:null,c.type);}
export const ENTRY=at(0);
// These are real renderer solids, also exported for complete-body clearance
// audits. Motors sit beside the open lanes; the shell floor stays below them.
export const BASE_SOLIDS=[{name:'base-floor',size:[470,20,470],pos:[108,18,0],color:'#0874bd'},...[-1,1].map(sign=>({name:'outer-motor-'+sign,size:[120,14,75],pos:[175,24,sign*110],color:'#064f99'}))];
export const FIRST_CROSSING=JUNCTIONS[0].branches[0].s;
export const GOAL_DISTANCE=LENGTH+35;

export const SUPPORTS=[0,1].map(loop=>{const node=path.filter(p=>p.loop===loop).reduce((a,b)=>b.p[1]>a.p[1]?b:a),p=at(node.s),out=V.unit([p.r[0],0,p.r[2]]),end=roadPoint(node.s,CFG.roadHalf+5,-5).p,top=V.add(end,V.mul(out,65));return{loop,s:node.s,top,end,post:{size:[17,top[1]-12,17],pos:[top[0],(top[1]+12)/2,top[2]]},foot:{size:[72,12,58],pos:[top[0],6,top[2]]}};});

export const BOOSTERS=[0,1].map(loop=>{const start=path.find(p=>p.loop===loop).s,s=start+110,pose=at(s);return{loop,s,rollers:[-1,1].map(side=>({side,radius:11,height:14,pose:{...pose,p:roadPoint(s,side*28,7).p}}))};});

// The tangential entry/return connections are single molded merge platforms.
// They share the same physical sphere instead of overlapping four road strips.
export const MERGES=[0,1].map(loop=>{const nodes=path.filter(p=>p.loop===loop),first=nodes[0],after=path[(path.indexOf(nodes.at(-1))+1)%path.length],center=first.p;return{id:'merge-'+loop,center,normal:V.unit(V.sub(ROAD_SPHERE.center,center)),branches:[{s:first.s},{s:after.s}],cutArc:100,color:'#177dd1'};});
