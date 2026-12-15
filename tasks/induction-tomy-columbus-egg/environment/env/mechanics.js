// Bounded, quasistatic contact model. Lengths in mm and angles in radians.
// Dimensions reconstruct the patent topology; they are not manufacturer data.
import{WINDOW,MOVING,massProperties,energySlope,stableUpright,handClearance}from'./geometry.js';
export const TAU=Math.PI*2, STEP=TAU/10;
export const Y=[10,5.6,1.2,-3.2,-7.6];
export const P={outer:21,root:17.4,inner:14.8,halfHeight:1.65,flatHalf:.15,
 toothHalf:15*Math.PI/180,tabStart:195*Math.PI/180,tabEnd:201*Math.PI/180,
 tabInner:20.5,tabOuter:23.2,slideTravel:1.8};
// The finite tabs are uneven, as in the native comb. Contacts are obtained
// from their volume and each conical ring profile, never a mode/ring table.
export const TABS=[{y:11.1,h:3},{y:4.3,h:3.4},{y:-.6,h:.4},{y:-3.2,h:.6}];
// Material sectors 2 and 7 are absent. A marker is on tooth 0. The clear
// orientations at the opposite selector emerge as q=3 and 8.
export const TEETH=[0,1,3,4,5,6,8,9];
export const wrap=x=>((x%TAU)+TAU)%TAU;
export const signed=x=>Math.atan2(Math.sin(x),Math.cos(x));
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));

export function radiusAt(angle){
 let r=P.root;
 for(const t of TEETH){const d=Math.abs(signed(angle-t*STEP));
  if(d<=P.toothHalf)r=Math.max(r,P.outer);
 }
 return r;
}
export function ringHalfAtRadius(r){
 return P.flatHalf+(P.halfHeight-P.flatHalf)*clamp((P.outer-r)/(P.outer-P.root),0,1);
}
export function axialTabs(i,slide){
 if(i===4)return[];
 const half=ringHalfAtRadius(P.tabInner);
 return TABS.filter(t=>Math.min(Y[i]+half,t.y+slide+t.h/2)-Math.max(Y[i]-half,t.y+slide-t.h/2)>1e-7);
}
export function contactAdvance(phi,requested){
 // A tooth's leading angular face meets the tab's near face. With the
 // six-degree native gap the contact angles coincide with 36-degree detents.
 let allowed=requested;
 for(const t of TEETH){
  const contact=P.tabStart-(t*STEP+P.toothHalf);
  let d=wrap(contact-phi);
  if(d>TAU-1e-7)d=0;
  allowed=Math.min(allowed,d);
 }
 return allowed;
}
function toothInsideTab(phi){
 for(const t of TEETH){
  const centre=phi+t*STEP;
  for(let k=-3;k<=3;k++){
   const a=centre-P.toothHalf+k*TAU,b=centre+P.toothHalf+k*TAU;
   if(Math.min(b,P.tabEnd)-Math.max(a,P.tabStart)>1e-6)return true;
  }
 }
 return false;
}
export function latchClear(phi){
 // Lever receptacles are fixed to the four ring markers. The lever follows
 // the directly driven housing; its top weight clearance follows the shell.
 const receiverHalf=2.1*Math.PI/180,shaftHalf=2.1*Math.PI/180;
 return Math.abs(signed(phi[4]))<shaftHalf&&phi.slice(0,4).every(p=>Math.abs(signed(p-phi[4]))<receiverHalf);
}
export function redPortionsAligned(phi){
 // Judge the visible goal using the same marker and aperture geometry as the
 // renderer. Latch clearance controls ballast passage, not final completion:
 // a lowered weight remains below the latch after a small further turn.
 return phi.every(p=>Math.abs(signed(p))+WINDOW.half<=P.toothHalf+1e-9);
}

export class Mechanics{
 constructor(){this.reset();}
 reset(){
  this.s={phi:[0,0,0,0,0],base:0,slide:1.8,pose:Math.PI,roll:0,yaw:0,x:0,z:0,height:0,ballast:MOVING.top,ballastV:0,
   hands:{L:null,R:null},heldAngle:{L:0,R:0},standing:false,stableFor:0,settled:false,time:0,rockV:0};
  // Native construction: invert solved egg; scramble with the weight up;
  // finally return to its side. No prepared state vector is assigned.
  for(const[m,n]of [['X',3],['Z',3],['X',4],['Z',4],['X',4],['Z',4],['X',4],['Z',4],['X',1]]){
   this.s.slide=m==='X'?1.8:-1.8;this.drive(n*STEP);
  }
  this.s.pose=Math.PI/2;this.s.settled=true;this.s.time=0;
 }
 drive(delta){
  if(delta<0)return 0;
  for(let i=0;i<5;i++){
   const d=axialTabs(i,this.s.slide).length?contactAdvance(this.s.phi[i],delta):delta;
   this.s.phi[i]=wrap(this.s.phi[i]+d);
  }
  this.s.base+=delta;return delta;
 }
 sliderToward(target){
  target=clamp(target,-P.slideTravel,P.slideTravel);
  const old=this.s.slide,steps=Math.max(1,Math.ceil(Math.abs(target-old)/.025));
  for(let k=1;k<=steps;k++){
   const q=old+(target-old)*k/steps;
   if(this.s.phi.slice(0,4).some((p,i)=>toothInsideTab(p)&&axialTabs(i,q).length))break;
   this.s.slide=q;
  }
  return this.s.slide;
 }
 thumbReach(){
  const h=Object.values(this.s.hands).find(h=>h?.part==='body');
  return h&&Math.abs(signed(h.azimuth-(P.tabStart+P.tabEnd)/2))<75*Math.PI/180&&Math.abs((h.y??23)-3.7)<25;
 }
 submit(a){
  const s=this.s,h=a.hand;
  if(a.type==='grasp'){
   if(!['L','R'].includes(h)||!['body','base'].includes(a.part)||s.hands[h])return false;
   if(Object.values(s.hands).some(v=>v?.part===a.part))return false;
   s.hands[h]={part:a.part,azimuth:Number(a.azimuth??Math.PI/2),y:Number(a.yLocal??(a.part==='body'?23:-25))};
   s.heldAngle[h]=s.base;
   if(handClearance(s,h)<-1e-6){s.hands[h]=null;return false;}
   s.standing=false;s.settled=false;return true;
  }
  if(a.type==='release'){
   if(!s.hands[h])return false;const released=s.hands[h];s.hands[h]=null;
   // Small, explicit release impulse from the finite hand grip. It is applied
   // identically to stable and unstable eggs; no special high-ballast topple.
   if(!Object.values(s.hands).some(Boolean))s.rockV+=.008*Math.sign(Math.sin(released.azimuth)||1);
   return true;
  }
  if(a.type==='twist'){
   if(!Object.values(s.hands).some(v=>v?.part==='body')||!Object.values(s.hands).some(v=>v?.part==='base'))return false;
   const d=Number(a.degrees)*Math.PI/180;
   if(!Number.isFinite(d)||d<0)return false;
   // A single explicit angular gesture. Neither hand is silently released,
   // regrasped or reset. Its unwrapped rotation is retained and rendered.
   let permitted=d,last=0;const slices=Math.max(1,Math.ceil(d/(Math.PI/180)));
   for(let i=1;i<=slices;i++){
    const trial=d*i/slices;
    if(['L','R'].some(name=>handClearance(s,name,s.base+trial)<0)){
     let lo=last,hi=trial;for(let j=0;j<24;j++){const mid=(lo+hi)/2;if(['L','R'].some(name=>handClearance(s,name,s.base+mid)<0))hi=mid;else lo=mid;}
     permitted=lo;break;
    }last=trial;
   }
   this.drive(permitted);s.settled=false;return true;
  }
  if(a.type==='slide'){
   if(!Object.values(s.hands).some(v=>v?.part==='body'))return false;
   const free=Object.values(s.hands).some(v=>v===null);
   if(!free&&!this.thumbReach())return false;
   this.sliderToward(Number(a.position));s.settled=false;return true;
  }
  if(a.type==='pose'){
   if(!Object.values(s.hands).some(v=>v?.part==='body'))return false;
   const old={pose:s.pose,roll:s.roll,yaw:s.yaw,x:s.x,z:s.z,height:s.height};
   s.pose=Number(a.degrees)*Math.PI/180;
   for(const k of['roll','yaw'])if(k in a)s[k]=Number(a[k])*Math.PI/180;
   for(const k of['x','z','height'])if(k in a)s[k]=k==='height'?Math.max(0,Number(a[k])):Number(a[k]);
   if(!Number.isFinite(s.pose)||['L','R'].some(name=>handClearance(s,name)<-1e-6)){Object.assign(s,old);return false;}
   s.rockV=0;s.settled=false;return true;
  }
  return false;
 }
 advance(dt){
  const s=this.s;s.time+=dt;
  // Gravitational slider through a finite shaft; the lever physically limits
  // upward/downward passage when its ring receptacles are not aligned.
  const open=latchClear(s.phi),g=-Math.cos(s.pose)*520;
  let lo=MOVING.bottom,hi=MOVING.top;
  // Lever touches the lower face of the upper cylinder. A cylinder already
  // crossing the lever plane holds the lever clear until it passes.
  if(!open){if(s.ballast>=MOVING.top-1e-6)lo=MOVING.top;else if(s.ballast<=MOVING.top-MOVING.h+1e-6)hi=MOVING.top-MOVING.h;}
  s.ballastV=(s.ballastV+g*dt)*Math.exp(-7*dt);
  const next=clamp(s.ballast+s.ballastV*dt,lo,hi);
  if(next===lo||next===hi)s.ballastV=0;s.ballast=next;
  if(!Object.values(s.hands).some(Boolean)){
   if(s.height>0){s.height=Math.max(0,s.height-100*dt);s.standing=false;s.stableFor=0;}
   else{
    // Reduced-DOF rocking follows the potential energy of the SAME shell
    // support profile and component masses used by the renderer.
    s.rockV+=(-energySlope(s.pose,s.ballast)*.8-3*s.rockV)*dt;
    s.pose+=s.rockV*dt;
    s.standing=stableUpright(s.ballast)&&Math.abs(signed(s.pose))<.06&&Math.abs(s.rockV)<.025;
    s.stableFor=s.standing?s.stableFor+dt:0;
   }
  }else{s.standing=false;s.stableFor=0;}
  s.settled=Math.abs(s.ballastV)<.05;
 }
 settle(seconds=1.3){for(let t=0;t<seconds;t+=1/120)this.advance(1/120);}
 goal(){return this.s.stableFor>=1&&this.s.standing&&redPortionsAligned(this.s.phi)&&!Object.values(this.s.hands).some(Boolean);}
 snapshot(){return JSON.parse(JSON.stringify({...this.s,q:this.s.phi.map(p=>p/STEP),latchClear:latchClear(this.s.phi),mass:massProperties(this.s.ballast),handClearance:{L:handClearance(this.s,'L'),R:handClearance(this.s,'R')},goal:this.goal()}));}
}
