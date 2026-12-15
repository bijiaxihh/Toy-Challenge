import {DEFAULT_TYPES,spec} from './cars.mjs';
import {CFG,V,vehiclePose} from './track.mjs';

// The two additional die-cast cars are visible on the same tabletop throughout
// the public two-to-four-car prefix. Their loading route is a finite-speed
// hand movement through the open side of the toy, followed by normal placement
// onto the existing feed. Track geometry and motor parameters are unchanged.
export const RESERVE_IDS=[2,3,4];
export const LOAD_DISTANCES=[190,266];
export const SOURCE_POSES=RESERVE_IDS.map((id,i)=>({
 id,p:[420+100*Math.floor(i/2),-7,300+90*(i%2)],f:[1,0,0],u:[0,1,0],r:[0,0,1]
}));
export function gripPose(pose,type='coupe'){return{...pose,p:V.add(V.add(pose.p,V.mul(pose.f,2)),V.mul(pose.u,spec(type).gripHeight))};}
function blend(a,b,t){
 const f=V.unit(V.lerp(a.f,b.f,t)),rawU=V.lerp(a.u,b.u,t),r=V.unit(V.cross(f,rawU)),u=V.unit(V.cross(r,f));
 return{p:V.lerp(a.p,b.p,t),f,u,r};
}
export const LOAD_ROUTES=SOURCE_POSES.map((source,i)=>{
 const target=vehiclePose(-LOAD_DISTANCES[i%2],-LOAD_DISTANCES[i%2],DEFAULT_TYPES[source.id]);
 // The rear slot is beside a genuine support post. Approach on its open
 // lateral side, then align while still above the rail; a straight normal
 // descent would clip that post with the finite car and fingers.
 const side=i%2===1?-30:0;
 const inward={...target,p:V.add(V.add(target.p,V.mul(target.u,90)),V.mul(target.r,side))};
 const aligned={...target,p:V.add(V.add(target.p,V.mul(target.u,30)),V.mul(target.r,side))};
 const points=[source,{...target,p:[420,267,source.p[2]]},{...target,p:[350,267,100]},inward,aligned,target];
 let elapsed=0;
 const legs=points.slice(1).map((b,j)=>{
  const a=points[j],duration=V.norm(V.sub(b.p,a.p))/CFG.pushSpeed,start=elapsed;
  elapsed+=duration;return{a,b,start,duration};
 });
 return{id:source.id,points,legs,duration:elapsed,target};
});
export const LOAD_DURATION=LOAD_ROUTES.reduce((s,r)=>s+r.duration,0);
export function loadingPose(index,elapsed){
 const route=LOAD_ROUTES[index];
 if(elapsed<=0)return SOURCE_POSES[index];
 if(elapsed>=route.duration)return route.target;
 const leg=route.legs.find(l=>elapsed<l.start+l.duration);
 return blend(leg.a,leg.b,(elapsed-leg.start)/leg.duration);
}
export function reserveState(index,loadElapsed=null,batchStart=0){
 if(loadElapsed===null)return{stage:'source',pose:SOURCE_POSES[index]};
 const elapsed=loadElapsed-(index>batchStart?LOAD_ROUTES[batchStart].duration:0);
 if(elapsed<=0)return{stage:'source',pose:SOURCE_POSES[index]};
 if(elapsed>=LOAD_ROUTES[index].duration)return{stage:'ready',pose:LOAD_ROUTES[index].target};
 return{stage:'carrying',pose:loadingPose(index,elapsed)};
}
