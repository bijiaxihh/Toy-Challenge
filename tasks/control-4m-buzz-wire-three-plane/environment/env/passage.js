import {v,q,RING_OFFSET} from './geometry.js';

// Each actual finite course edge owns its covered arclength intervals. There
// is no nearest-point progress counter and no synthetic collision chord.
const EPS=1e-9,R=10,H=10*Math.cos(Math.PI/6),GX=.5,GY=-Math.sqrt(3)/2;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function linearClip(range,a,b,limit){
 if(!range)return null;
 if(Math.abs(b)<1e-15)return a<=limit+EPS?range:null;
 const cut=(limit-a)/b,lo=b<0?Math.max(range[0],cut):range[0],hi=b>0?Math.min(range[1],cut):range[1];
 return lo<=hi+EPS?[clamp(lo,0,1),clamp(hi,0,1)]:null;
}
function apertureClip(range,a,b,r=R,h=H){
 if(!range||r<0)return null;
 const aa=b.x*b.x+b.y*b.y,bb=2*(a.x*b.x+a.y*b.y),cc=a.x*a.x+a.y*a.y-r*r;
 if(aa<1e-20){if(cc>EPS)return null;}else{
  const d=bb*bb-4*aa*cc;if(d<0)return null;const z=Math.sqrt(Math.max(0,d));
  range=[Math.max(range[0],(-bb-z)/(2*aa)),Math.min(range[1],(-bb+z)/(2*aa))];if(range[0]>range[1]+EPS)return null;
 }
 return linearClip(range,GX*a.x+GY*a.y,GX*b.x+GY*b.y,h);
}
function oppositeRanges(a,b,c,d){
 const cuts=[0,1];for(const [u,w]of[[a,b],[c,d]])if(Math.abs(w)>1e-15){const x=-u/w;if(x>0&&x<1)cuts.push(x);}
 cuts.sort((x,y)=>x-y);const result=[];
 for(let i=1;i<cuts.length;i++){const lo=cuts[i-1],hi=cuts[i],s=(lo+hi)/2;if((a+b*s)*(c+d*s)<=EPS*EPS)result.push([lo,hi]);}
 return result;
}
function planarSweepClip(a,b,delta){
 // In-plane translation sweeps a convex aperture into its Minkowski sum with
 // the real displacement segment. The120 actual ring-centreline edges and
 // their open chord define this polygon; no distance corridor is introduced.
 const pts=[];for(let i=0;i<=120;i++){const t=(-30+300*i/120)*Math.PI/180,p=[R*Math.cos(t),R*Math.sin(t)];pts.push(p,[p[0]+delta.x,p[1]+delta.y]);}
 pts.sort((p,r)=>p[0]-r[0]||p[1]-r[1]);const cross=(o,p,r)=>(p[0]-o[0])*(r[1]-o[1])-(p[1]-o[1])*(r[0]-o[0]);
 const lo=[],hi=[];for(const p of pts){while(lo.length>=2&&cross(lo.at(-2),lo.at(-1),p)<=0)lo.pop();lo.push(p);}for(const p of [...pts].reverse()){while(hi.length>=2&&cross(hi.at(-2),hi.at(-1),p)<=0)hi.pop();hi.push(p);}const hull=lo.slice(0,-1).concat(hi.slice(0,-1));let range=[0,1];
 for(let i=0;i<hull.length;i++){const p=hull[i],r=hull[(i+1)%hull.length],dx=r[0]-p[0],dy=r[1]-p[1];range=linearClip(range,dy*(a.x-p[0])-dx*(a.y-p[1]),dy*b.x-dx*b.y,0);if(!range)return null;}return range;
}
const local=(point,pose)=>point.clone().sub(pose.h).applyQuaternion(pose.q.clone().invert()).add(pose.grip).sub(RING_OFFSET);
const midpoint=(a,b)=>({h:a.h.clone().lerp(b.h,.5),q:a.q.clone().slerp(b.q,.5),grip:a.grip.clone()});

export class Passage {
 constructor(route){this.route=route;this.covered=route.segments.map(()=>[]);this.uncertain=route.segments.map(()=>[]);this.capHits=0;this.maxCapBoundMm=0;this.recursions=0;this.maxDepthReached=0;this.numericResolutionMm=.0001;}
 add(i,range){
  if(!range)return;let [lo,hi]=range;if(hi<lo)return;
  const old=this.covered[i],next=[];let placed=false;
  for(const r of old){if(r[1]<lo-1e-10)next.push(r);else if(r[0]>hi+1e-10){if(!placed){next.push([lo,hi]);placed=true;}next.push(r);}else{lo=Math.min(lo,r[0]);hi=Math.max(hi,r[1]);}}
  if(!placed)next.push([lo,hi]);this.covered[i]=next;
 }
 atPose(i,pose){
  const s=this.route.segments[i],a=local(s.a,pose),b=local(s.b,pose).sub(a);
  if(Math.abs(a.z)<=EPS&&Math.abs(b.z)<=EPS)this.add(i,apertureClip([0,1],a,b));
 }
 translated(i,p0,p1){
  const s=this.route.segments[i],a=local(s.a,p0),b=local(s.b,p0).sub(a),delta=p1.h.clone().sub(p0.h).applyQuaternion(p0.q.clone().invert());
  this.atPose(i,p0);this.atPose(i,p1);
  if(Math.abs(delta.z)<1e-14){
   // An unchanged plane intersects a noncoplanar straight course edge at at
   // most one point, contributing zero arclength. A coplanar edge can sweep
   // through the real aperture, including its non-solid open chord.
   if(Math.abs(a.z)<=EPS&&Math.abs(b.z)<=EPS)this.add(i,planarSweepClip(a,b,delta));
   return true;
  }
  const ta=a.z/delta.z,tb=b.z/delta.z;
  let range=linearClip([0,1],ta,tb,1);range=linearClip(range,-ta,-tb,0);
  if(!range)return true;
  const c=a.clone().addScaledVector(delta,-ta),d=b.clone().addScaledVector(delta,-tb);
  this.add(i,apertureClip(range,c,d));return true;
 }
 rotating(i,p0,p1,depth=0){
  this.recursions++;this.maxDepthReached=Math.max(this.maxDepthReached,depth);
  const seg=this.route.segments[i],a=local(seg.a,p0),b=local(seg.b,p0).sub(a),c=local(seg.a,p1),d=local(seg.b,p1).sub(c);
  this.atPose(i,p0);this.atPose(i,p1);
  const angle=p0.q.angleTo(p1.q),reach=Math.max(seg.a.distanceTo(p0.h),seg.b.distanceTo(p0.h),seg.a.distanceTo(p1.h),seg.b.distanceTo(p1.h));
  const bound=p0.h.distanceTo(p1.h)+angle*reach;
  const possible=apertureClip([0,1],a,b,R+bound,H+bound);if(!possible)return;
  const pz=[a.z+b.z*possible[0],a.z+b.z*possible[1]],near=Math.min(...pz)<=bound&&Math.max(...pz)>=-bound;
  if(!near)return;
  const ranges=oppositeRanges(a.z,b.z,c.z,d.z);
  for(const range of ranges){
   const outer=[Math.max(range[0],possible[0]),Math.min(range[1],possible[1])];if(outer[0]>outer[1])continue;
   const certified=apertureClip(outer,a,b,R-bound,H-bound);this.add(i,certified);
  }
  // Same-sign endpoints can still cross a turning plane twice. Refinement is
  // driven by the actual displacement bound, not just endpoint sign tests.
  // A certified opposite-sign subset says nothing about the remaining
  // same-sign subset: that subset can cross twice inside this same motion.
  // Stop only when the ENTIRE geometrically possible interval is already
  // covered. Otherwise refine both temporal halves, preserving mixed-sign
  // and tangential roots rather than silently dropping their route ranges.
  if(this.covered[i].some(([lo,hi])=>lo<=possible[0]&&hi>=possible[1]))return;
  if(bound<=1e-6||depth>=16){
   // Remaining uncertainty is explicitly retained; never credit an unproved
   // interval. Submicron unresolved length is handled only by the disclosed
   // final aggregate numerical-resolution threshold.
   this.uncertain[i].push(possible);this.capHits++;this.maxCapBoundMm=Math.max(this.maxCapBoundMm,bound);return;
  }
  const pm=midpoint(p0,p1);this.rotating(i,p0,pm,depth+1);this.rotating(i,pm,p1,depth+1);
 }
 update(p0,p1){
  const a=p0.q,b=p1.q,fixed=Math.min(Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z,a.w-b.w),Math.hypot(a.x+b.x,a.y+b.y,a.z+b.z,a.w+b.w))<=1e-14;
  for(let i=0;i<this.route.segments.length;i++){
   const rows=this.covered[i];if(rows.length===1&&rows[0][0]<=0&&rows[0][1]>=1)continue;
   if(fixed&&this.translated(i,p0,p1))continue;
   this.rotating(i,p0,p1);
  }
 }
 uncovered(){let total=0;for(let i=0;i<this.route.segments.length;i++){let covered=0;for(const [a,b]of this.covered[i])covered+=b-a;total+=(1-covered)*this.route.segments[i].len;}return Math.max(0,total);}
 complete(){return this.uncovered()<=this.numericResolutionMm;}
 uncertainMm(){
  let total=0;
  for(let i=0;i<this.route.segments.length;i++){
   const sorted=this.uncertain[i].slice().sort((a,b)=>a[0]-b[0]),merged=[];
   for(const r of sorted){if(merged.length&&r[0]<=merged.at(-1)[1])merged.at(-1)[1]=Math.max(merged.at(-1)[1],r[1]);else merged.push([...r]);}
   for(const [lo,hi]of merged){let missing=hi-lo;for(const [a,b]of this.covered[i])missing-=Math.max(0,Math.min(hi,b)-Math.max(lo,a));total+=Math.max(0,missing)*this.route.segments[i].len;}
  }
  return total;
 }
 diagnostic(){return{uncoveredMm:this.uncovered(),numericallyUnresolvedMm:this.uncertainMm(),refinementCapHits:this.capHits,maxUnresolvedLocalDisplacementBoundMm:this.maxCapBoundMm,numericalResolutionMm:this.numericResolutionMm,recursions:this.recursions,maxDepthReached:this.maxDepthReached,intervals:this.covered.map(a=>a.map(r=>[...r]))};}
}
