import {HEIGHTS, PITCH, handPath, pointDistance, segmentDistance} from './geometry.js';

// Collision envelopes of the solids drawn in view.js, in millimetres.
// Tooth-tip engagement is intentional; the solid gear root may not be crossed.
// The pitch-polygon sagitta bounds mesh faceting independently of the oracle.
const LINK_HALF_WIDTH=1.55, LINK_HALF_HEIGHT=1.7;
function faceting(parts){const r=Math.min(...Object.values(parts).flatMap(p=>p.radii.filter(r=>r>0)));return r-Math.sqrt(r*r-(PITCH/2)**2)+.02;}
export function solids(parts){
 const out=[];
 const cylinder=(p,r,y,h)=>out.push({part:p.id,x:p.x,z:p.z,r,lo:y-h/2,hi:y+h/2});
 for(const p of Object.values(parts)){
  cylinder(p,4,43,65);
  for(let l=0;l<3;l++)if(p.radii[l])cylinder(p,p.radii[l]-1.7,HEIGHTS[l],4);
  if(p.kind==='transistor'){
   cylinder(p,19,38,5);cylinder(p,10,70,5);cylinder(p,4,74,3);
  }else{
   cylinder(p,7,72,4);
   if(p.kind==='button'){cylinder(p,13,76,5);cylinder(p,7,82,12);}
   if(p.kind==='capacitor')cylinder(p,22,79,6);
  }
 }
 return out;
}
export function blockedPath(path,parts,loops,ignore){
 const y=path[0].y,FACETING=faceting(parts);
 for(const c of solids(parts)){
  if(y+LINK_HALF_HEIGHT<=c.lo+FACETING||y-LINK_HALF_HEIGHT>=c.hi-FACETING)continue;
  for(let i=0;i<path.length;i++){
   const gap=pointDistance(c,path[i],path[(i+1)%path.length])-c.r-LINK_HALF_WIDTH;
   if(gap < -FACETING)return {kind:'solid',part:c.part,height:y,gap};
  }
 }
 for(const c of loops){
  if(c.id===ignore||Math.abs(c.path[0].y-y)>=2*LINK_HALF_HEIGHT-FACETING)continue;
  for(let i=0;i<path.length;i++)for(let j=0;j<c.path.length;j++){
   const gap=segmentDistance(path[i],path[(i+1)%path.length],c.path[j],c.path[(j+1)%c.path.length])-2*LINK_HALF_WIDTH;
   if(gap < -FACETING)return {kind:'chain',chain:c.id,height:y,gap};
  }
 }
 return null;
}
export function blockedMotion(m,parts,loops,ignore){
 // Horizontal transport stays above the stacks. Samples cover both vertical
 // approaches and the interpolated, fixed-length shape.
 for(let k=0;k<=160;k++){
  const issue=blockedPath(handPath(m,k/160),parts,loops,ignore);
  if(issue)return {...issue,fraction:k/160};
 }
 return null;
}
