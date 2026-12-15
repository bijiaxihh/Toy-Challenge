// Short inlet departure/recovery: gravity, free horizontal rolling, and actual
// wheel/road normal contacts. No phase-dependent support or whole-car snap.
// Tangential road friction is omitted here; the supported circuit retains its
// separately disclosed guided route model.
import {roadWheelSupport} from './road-support.js';
const add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),mul=(a,k)=>a.map(v=>v*k),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],norm=a=>mul(a,1/(Math.hypot(...a)||1));
export const ENTRY_INERTIA=[(28*28+17*17)/12,(58*58+28*28)/12,(58*58+17*17)/12];
function axes(c){return[c.t,norm(cross(c.bodySide,c.t)),c.bodySide];}
export function entryInverseInertia(c,v){return axes(c).reduce((q,a,i)=>add(q,mul(a,dot(a,v)/ENTRY_INERTIA[i])),[0,0,0]);}
function rotate(v,axis,a){return add(add(mul(v,Math.cos(a)),mul(cross(axis,v),Math.sin(a))),mul(axis,dot(axis,v)*(1-Math.cos(a))));}
export function orientEntry(c,w,dt){const speed=Math.hypot(...w);if(speed<1e-14)return;const n=mul(w,1/speed),a=speed*dt;c.t=norm(rotate(c.t,n,a));c.bodySide=norm(rotate(c.bodySide,n,a));c.bodySide=norm(sub(c.bodySide,mul(c.t,dot(c.bodySide,c.t))));}
export function entryPose(c){return{p:c.p,t:c.t,side:c.bodySide};}
export function entryKineticEnergy(c){const L=c.entryAngularMomentum??[0,0,0];return .5*dot(c.velocity,c.velocity)+.5*dot(L,entryInverseInertia(c,L));}
export function advanceEntry(c,dt,angle,gravity=9810,rateScale=1){
 c.bodySide??=norm([-c.t[2],0,c.t[0]]);c.entryAngularMomentum??=[0,0,0];
 const angular=entryInverseInertia(c,c.entryAngularMomentum);orientEntry(c,angular,dt);
 c.velocity=add(c.velocity,[0,-gravity*dt,0]);c.p=add(c.p,mul(c.velocity,dt));
 const road=roadWheelSupport(entryPose(c),angle,{minGap:-4,maxGap:1e-8,horizontalOnly:true}),hits=road.wheels.flatMap(w=>w.contacts.map(h=>({...h,axle:w.axle,lateral:w.lateral}))),beforeEnergy=entryKineticEnergy(c);
 const constraints=hits.map(h=>{const r=sub(h.point,c.p),torque=cross(r,h.normal),invTorque=entryInverseInertia(c,torque);return{...h,r,torque,invTorque,denom:1+dot(torque,invTorque),lambda:0};});
 const speed=h=>dot(c.velocity,h.normal)+dot(h.torque,entryInverseInertia(c,c.entryAngularMomentum));
 for(let iteration=0;iteration<64;iteration++){let largest=0;for(const h of constraints){const next=Math.max(0,h.lambda-speed(h)/h.denom),change=next-h.lambda;h.lambda=next;c.velocity=add(c.velocity,mul(h.normal,change));c.entryAngularMomentum=add(c.entryAngularMomentum,mul(h.torque,change));largest=Math.max(largest,Math.abs(change));}if(largest<1e-9*rateScale)break;}
 const afterEnergy=entryKineticEnergy(c),depth=Math.max(0,...hits.map(h=>-h.gap));
 // Position-only normal projection removes substep penetration. It never
 // changes velocity, heading or supplies horizontal propulsion.
 if(depth>0)c.p=add(c.p,[0,depth,0]);
 c.entryAngularVelocity=entryInverseInertia(c,c.entryAngularMomentum);
 return{road,contacts:constraints.filter(h=>h.lambda>1e-8*rateScale).map(h=>({point:h.point,normal:h.normal,impulse:h.lambda,gap:h.gap,axle:h.axle,lateral:h.lateral,surface:h.surface})),correctionMm:depth,energyChange:afterEnergy-beforeEnergy};
}
