// Continuous rigid orientations for free wheels. Same finite cylinders and
// boxes as the renderer; GJK handles tilted contact, shaft bores stay empty.
const add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),mul=(a,t)=>a.map(v=>v*t);
const dot=(a,b)=>a.reduce((t,v,i)=>t+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],len=a=>Math.hypot(...a);
const unit=a=>mul(a,1/(len(a)||1));
function qm(a,b){return[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-dot(a.slice(0,3),b.slice(0,3))];}
export function turn(q,angles){let r=q??[0,0,0,1];for(let i=0;i<3;i++){const a=angles[i]*Math.PI/360,v=[0,0,0,Math.cos(a)];v[i]=Math.sin(a);r=qm(v,r);}return unit(r);}
export function axisOf(w){const[x,y,z,t]=w.q??[0,0,0,1];return[2*(x*z+y*t),2*(y*z-x*t),1-2*(x*x+y*y)];}
export function spinInSleeve(w,degrees){
 const a=degrees*Math.sign(axisOf(w)[2])*Math.PI/360;
 return unit(qm(w.q??[0,0,0,1],[0,0,Math.sin(a),Math.cos(a)]));
}
export function verticalExtent(w,r=1.6){const a=axisOf(w);return Math.abs(a[1])*w.spacing+Math.sqrt(1-a[1]*a[1])*r;}
function cylinder(p,a,r,h,bore=0){return{p,a,r:r-.001,h:h-.001,bore,bound:Math.hypot(r,h),support(d){const t=dot(d,a),v=sub(d,mul(a,t)),m=len(v);return add(p,add(mul(a,t>=0?this.h:-this.h),m>1e-12?mul(v,this.r/m):[0,0,0]));}};}
function box(b){return{p:b.p,bound:Math.hypot(...b.d)/2,support:d=>b.p.map((v,i)=>v+(d[i]>=0?1:-1)*(b.d[i]/2-.001))};}
function gjk(a,b){
 if(len(sub(a.p,b.p))>=a.bound+b.bound)return false;
 const support=d=>sub(a.support(d),b.support(mul(d,-1)));
 let d=sub(b.p,a.p);if(len(d)<1e-8)d=[1,0,0];let simplex=[support(d)];d=mul(simplex[0],-1);
 for(let iter=0;iter<48;iter++){
  if(len(d)<1e-10)return true;const p=support(d);if(dot(p,d)<1e-10)return false;simplex.unshift(p);
  const A=simplex[0],AO=mul(A,-1);
  if(simplex.length===2){const AB=sub(simplex[1],A);if(dot(AB,AO)>0)d=cross(cross(AB,AO),AB);else{simplex=[A];d=AO;}continue;}
  const B=simplex[1],C=simplex[2],AB=sub(B,A),AC=sub(C,A),ABC=cross(AB,AC);
  if(simplex.length===3){
   if(dot(cross(ABC,AC),AO)>0){if(dot(AC,AO)>0){simplex=[A,C];d=cross(cross(AC,AO),AC);}else if(dot(AB,AO)>0){simplex=[A,B];d=cross(cross(AB,AO),AB);}else{simplex=[A];d=AO;}}
   else if(dot(cross(AB,ABC),AO)>0){if(dot(AB,AO)>0){simplex=[A,B];d=cross(cross(AB,AO),AB);}else{simplex=[A];d=AO;}}
   else if(dot(ABC,AO)>0)d=ABC;else{simplex=[A,C,B];d=mul(ABC,-1);}continue;
  }
  const D=simplex[3];let outside=false;
  for(const [u,v,opposite]of [[B,C,D],[C,D,B],[D,B,C]]){let n=cross(sub(u,A),sub(v,A));if(dot(n,sub(opposite,A))>0)n=mul(n,-1);if(dot(n,AO)>0){simplex=[A,u,v];if(dot(cross(sub(u,A),sub(v,A)),n)<0)simplex=[A,v,u];d=n;outside=true;break;}}
  if(!outside)return true;
 }
 return true; // A nonconvergent near-contact is conservatively blocked.
}
function volumes(s,id,w,c){
 if(!w)return[cylinder([...c.XY[id],s.fixed[id]],[0,0,1],c.SMALL,c.H,.13),cylinder([...c.XY[id],s.fixed[id]],[0,0,1],.27,.24,.13)];
 const p=[w.x,w.y,w.z],a=axisOf(w);
 return[cylinder(add(p,mul(a,w.side*w.spacing)),a,c.BIG,c.H,.13),cylinder(add(p,mul(a,-w.side*w.spacing)),a,w.small,c.H,.13),cylinder(p,a,.27,w.spacing+.17,.13),cylinder(p,a,.44,.15,.13)];
}
function shaftInterval(v,p,z0,z1,endPadding=0){
 const az=v.a[2];if(Math.abs(az)<1e-8)return null;
 const middle=dot(v.a,v.p)-v.a[0]*p[0]-v.a[1]*p[1];
 const t0=(middle-v.h-endPadding)/az,t1=(middle+v.h+endPadding)/az;
 return[Math.max(z0,Math.min(t0,t1)),Math.min(z1,Math.max(t0,t1))];
}
// Certify the finite shaft against the bore, including shallow tilted entry.
// Splits occur where a sleeve end plane meets a shaft end cap. Within each
// interval every radial boundary is a quadratic trigonometric polynomial.
// The second-derivative bound certifies its entire interval, not just samples.
function finiteShaftFits(v,p,z0,z1){
 const a=v.a,az=a[2],r=.105,limit=(v.bore+.0001)**2;
 const dx=p[0]-v.p[0],dy=p[1]-v.p[1],amp=r*Math.hypot(a[0],a[1]);
 const cuts=[0,2*Math.PI],base=a[0]*dx+a[1]*dy;
 if(amp>1e-12){
  const phase=Math.atan2(a[1],a[0]);
  for(const z of [z0,z1])for(const sign of [-1,1]){
   const c=(sign*v.h-base-az*(z-v.p[2]))/amp;
   if(Math.abs(c)>1)continue;
   const angle=Math.acos(c);
   for(const t of [phase-angle,phase+angle])cuts.push((t%(2*Math.PI)+2*Math.PI)%(2*Math.PI));
  }
 }
 cuts.sort((x,y)=>x-y);
 const project=d=>sub(d,mul(a,dot(d,a)));
 function coefficients(z,sign){
  const center=project([dx,dy,sign===0?z-v.p[2]:(sign*v.h-base)/az]);
  const c=project([r,0,sign===0?0:-a[0]*r/az]),s=project([0,r,sign===0?0:-a[1]*r/az]);
  return[dot(center,center)+(dot(c,c)+dot(s,s))/2,2*dot(center,c),2*dot(center,s),(dot(c,c)-dot(s,s))/2,dot(c,s)];
 }
 function certified(c,lo,hi){
  const value=t=>c[0]+c[1]*Math.cos(t)+c[2]*Math.sin(t)+c[3]*Math.cos(2*t)+c[4]*Math.sin(2*t);
  const curvature=Math.abs(c[1])+Math.abs(c[2])+4*(Math.abs(c[3])+Math.abs(c[4]));
  const todo=[[lo,hi,value(lo),value(hi)]];let count=0;
  while(todo.length){
   const [l,h,fl,fh]=todo.pop();if(Math.max(fl,fh)>limit)return false;
   if(Math.max(fl,fh)+curvature*(h-l)**2/8<=limit)continue;
   if(++count>20000||h-l<1e-8)return false; // Conservative numerical boundary.
   const m=(l+h)/2,fm=value(m);if(fm>limit)return false;
   todo.push([l,m,fl,fm],[m,h,fm,fh]);
  }
  return true;
 }
 const lowSign=az>0?-1:1,highSign=-lowSign;
 for(let i=1;i<cuts.length;i++){
  const l=cuts[i-1],h=cuts[i];if(h-l<1e-12)continue;
  const m=(l+h)/2,offset=base+r*(a[0]*Math.cos(m)+a[1]*Math.sin(m));
  const low=v.p[2]+(lowSign*v.h-offset)/az,high=v.p[2]+(highSign*v.h-offset)/az;
  if(Math.max(z0,low)>Math.min(z1,high))continue;
  if(!certified(low>=z0?coefficients(0,lowSign):coefficients(z0,0),l,h)||
     !certified(high<=z1?coefficients(0,highSign):coefficients(z1,0),l,h))return false;
 }
 return true;
}
function shaftInBore(v,p,z0,z1){
 // The circular shaft cross-section projects onto this sleeve's axis by
 // radius*sin(tilt), not by the entire radius. Clip only material that can
 // actually enter the finite bore; the radial bound remains conservative.
 const padding=.105*Math.hypot(v.a[0],v.a[1]);
 const interval=shaftInterval(v,p,z0,z1,padding);if(!interval)return false;
 const [lo,hi]=interval;if(lo>hi)return true;
 if([lo,hi].every(z=>{const d=sub([p[0],p[1],z],v.p);return len(sub(d,mul(v.a,dot(d,v.a))))<=v.bore-.105+.0001;}))return true;
 return finiteShaftFits(v,p,z0,z1);
}
// Use the same finite bore and shaft clearance as collision geometry. A shaft
// outside the sleeve is collision-free but cannot guide or carry the wheel.
export function sleeveEngagesShaft(w,p,z0,z1){
 const sleeve=cylinder([w.x,w.y,w.z],axisOf(w),.27,w.spacing+.17,.13);
 const overlap=shaftInterval(sleeve,p,z0,z1);
 return !!overlap&&overlap[1]-overlap[0]>1e-9&&shaftInBore(sleeve,p,z0,z1);
}
export function orientedCollision(s,id,w,c){
 const own=volumes(s,id,w,c),floor=box({p:[0,-.4,0],d:[100,.2,100]});
 for(const v of own){if(gjk(v,floor))return'table';for(const b of c.frameBoxes())if(gjk(v,box(b)))return'frame/fork';}
 for(const[k,p]of Object.entries(c.XY)){
  const spec=c.SHAFTS[k],shaft=cylinder([p[0],p[1],(spec.min+spec.max)/2],[0,0,1],.105,(spec.max-spec.min)/2);
  for(const v of own)if(!shaftInBore(v,p,spec.min,spec.max)&&gjk(v,shaft))return'shaft';
  for(const z of spec.caps){const cap=cylinder([p[0],p[1],z],[0,0,1],.19,.15);for(const v of own)if(gjk(v,cap))return'end cap';}
 }
 for(const k of [...c.FIXED,...c.PARTS])if(k!==id)for(const v of own)for(const u of volumes(s,k,s.wheels[k],c))if(gjk(v,u))return'neighbouring wheel/sleeve';
 return null;
}
