import {q,vec,THREE} from './engine.js';
export const section={arm:25,wall:6,cube:25};
export const profileHeight=(section.arm+section.wall)/Math.sqrt(2);
// One native angle is two non-overlapping rectangular solids. Local X is its
// length; the origin is the outside V vertex, and its open trough faces +Y.
export function angle(e,id,length,pos,quat=q(),color='#b92f58'){
 const o=e.object(id,color,pos,quat),a=section.arm,t=section.wall;
 const turn=q(-45),parts=[{size:[length,a,t],uv:[a/2,t/2]},{size:[length,t,a-t],uv:[t/2,(a+t)/2]}];
 for(const p of parts){const [u,v]=p.uv;e.box(o,p.size,[0,(u+v)/Math.sqrt(2),(v-u)/Math.sqrt(2)],turn);}
 o.kind='angle';o.length=length;o.profile={...section};return o;
}
// Double opposite V notches: top groove runs along X; bottom along Z.
// In each X/Z quadrant the remaining material is convex: -|x| <= y <= |z|.
// Four exact sectors retain both cutouts; no filled collision hull spans them.
export function notch(e,id,pos,quat=q(),color='#be3c61'){
 const o=e.object(id,color,pos,quat),h=section.cube/2;
 for(const sx of [-1,1])for(const sz of [-1,1]){
  const xz=[[0,0],[h,0],[h,h],[0,h]],points=[];
  for(const upper of [false,true])for(const [x,z]of xz)points.push([sx*x,upper?z:-x,sz*z]);
  const faces=[[0,2,1],[0,3,2],[4,5,6],[4,6,7]];
  for(let i=0;i<4;i++){const j=(i+1)%4;faces.push([i,j,j+4],[i,j+4,i+4]);}
  const center=points.reduce((v,p)=>v.add(vec(...p)),vec()).multiplyScalar(1/points.length);
  const valid=[];
  for(let f of faces){const a=vec(...points[f[0]]),b=vec(...points[f[1]]),c=vec(...points[f[2]]),n=b.clone().sub(a).cross(c.clone().sub(a));if(n.lengthSq()<1e-10)continue;if(n.dot(a.clone().sub(center))<0)f=[f[0],f[2],f[1]];valid.push(f);}
  e.convex(o,points,valid);
 }
 o.kind='notch';o.size=section.cube;return o;
}
