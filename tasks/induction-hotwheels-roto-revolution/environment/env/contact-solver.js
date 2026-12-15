// Unilateral actual-material contacts in the existing s/lateral/yaw model.
// Same constrained-Jacobian / bounded line-search method as Colossal v080.
import {partRange} from './car-material.js';
const TOL=1e-6;
export function createContactSolver(api){
 const rateScale=api.rateScale??1;
 const hit=(a,b,options)=>api.contact(api.pose(a),api.pose(b),options);
 const support=(pose,name,n,side)=>partRange(api.parts(pose,name)[0],n)[side];
 function constraint(a,b,h){const terms=[];for(const[c,name,side,sign]of[[a,h.parts[0],1,-1],[b,h.parts[1],0,1]]){const d=api.describe(c);for(const q of d.coords){const j=sign*(support(q.trial(q.eps),name,h.normal,side)-support(q.trial(-q.eps),name,h.normal,side))/(2*q.eps);terms.push({c,d,q,j,inv:q.inv});}}return{a,b,...h,terms,denom:terms.reduce((s,t)=>s+t.j*t.j*t.inv,0)};}
 const vn=c=>c.terms.reduce((s,t)=>s+t.j*t.q.get(),0);
 return function resolve(cars){
  const contacts=[];let intersections=0;
  for(let i=0;i<cars.length;i++)for(let j=i+1;j<cars.length;j++){const a=cars[i],b=cars[j],h=hit(a,b);if(!h)continue;intersections++;const c=constraint(a,b,h);if(c.denom<1e-14)continue;const closing=vn(c);contacts.push({...c,closing,target:closing<0?-.12*closing:0,lambda:0});}
  if(!intersections)return{contacts:0,maxDepth:0,correctionMm:0};
  for(let iteration=0;iteration<48;iteration++){let change=0;for(const c of contacts){const next=Math.max(0,c.lambda+(c.target-vn(c))/c.denom),dl=next-c.lambda;c.lambda=next;for(const t of c.terms)t.q.set(t.q.get()+t.inv*t.j*dl);change=Math.max(change,Math.abs(dl));}if(change<1e-9*rateScale)break;}
  for(const c of contacts)if(c.lambda>1e-8*rateScale)api.event('body-contact',{cars:[c.a.id,c.b.id],closingSpeed:-c.closing,parts:c.parts,depth:c.depth,impulse:c.lambda,response:'constrained-material',jacobian:c.terms.map(t=>t.j)});
  const before=new Map(cars.map(c=>[c,api.pose(c).p]));let maxDepth=0,iterations=0;
  for(;iterations<64;iterations++){
   let changed=false;maxDepth=0;
   for(let i=0;i<cars.length;i++)for(let j=i+1;j<cars.length;j++){
    const a=cars[i],b=cars[j],h=hit(a,b);if(!h)continue;maxDepth=Math.max(maxDepth,h.depth);if(h.depth<=TOL)continue;const saved=[api.save(a),api.save(b)];
    function attempt(c){if(c.denom<1e-14)return false;const groups=[a,b].map(car=>{const t=c.terms.filter(t=>t.c===car);return{car,deltas:t.map(q=>q.inv*q.j*c.depth/c.denom)};});for(let fraction=1;fraction>=1/128;fraction/=2){api.restore(a,saved[0]);api.restore(b,saved[1]);for(const g of groups)api.move(g.car,g.deltas.map(v=>v*fraction));const next=hit(a,b);if(!next||next.depth<h.depth-1e-10)return true;}api.restore(a,saved[0]);api.restore(b,saved[1]);return false;}
    let resolved=attempt(constraint(a,b,h));if(!resolved){const all=hit(a,b,{allAxes:true}),alternatives=(all?.candidates??[]).map(axis=>constraint(a,b,{...all,...axis})).filter(c=>c.denom>=1e-14).sort((x,y)=>x.depth*x.depth/x.denom-y.depth*y.depth/y.denom);for(const c of alternatives)if(attempt(c)){resolved=true;break;}}changed||=resolved;
   }
   if(maxDepth<=TOL||!changed)break;
  }
  maxDepth=0;for(let i=0;i<cars.length;i++)for(let j=i+1;j<cars.length;j++)maxDepth=Math.max(maxDepth,hit(cars[i],cars[j])?.depth??0);
  const correctionMm=Math.max(...cars.map(c=>Math.hypot(...api.pose(c).p.map((v,i)=>v-before.get(c)[i]))));
  if(correctionMm>1e-5)api.event('material-separation',{cars:cars.map(c=>c.id),correctionMm,iterations,maxDepth});
  if(maxDepth>.001)throw Error('Unresolved actual car material overlap: '+maxDepth+' mm');
  return{contacts:contacts.length,maxDepth,correctionMm};
 };
}
