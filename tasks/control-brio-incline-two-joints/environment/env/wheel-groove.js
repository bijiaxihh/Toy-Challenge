// Read-only finite-surface geometry. Millimetres; no world mutation or dynamics.
// Triangles come from the same source meshes used to construct the colliders.
const sub=(a,b)=>a.map((x,i)=>x-b[i]);
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const normal=t=>cross(sub(t[1],t[0]),sub(t[2],t[0]));
const area=(a,b,p)=>(b[0]-a[0])*(p[2]-a[2])-(b[2]-a[2])*(p[0]-a[0]);
export function turn(p,q){const v=q.slice(0,3),t=cross(v,p).map(x=>2*x),c=cross(v,t);return p.map((x,i)=>x+q[3]*t[i]+c[i]);}
export function transformTriangles(triangles,position,quaternion){return triangles.map(t=>t.map(p=>turn(p,quaternion).map((v,i)=>v+position[i])));}
export function relativeTriangles(triangles,from,to){
 const inverse=[-to.quaternion[0],-to.quaternion[1],-to.quaternion[2],to.quaternion[3]];
 return triangles.map(t=>t.map(p=>turn(sub(turn(p,from.quaternion).map((v,i)=>v+from.position[i]),to.position),inverse)));
}
export function sourceTriangles(mesh){
 const a=mesh.geometry.attributes.position,index=mesh.geometry.index?.array??Array.from({length:a.count},(_,i)=>i),q=mesh.quaternion.toArray(),position=mesh.position.toArray().map(x=>x*1000),result=[];
 for(let i=0;i<index.length;i+=3)result.push(Array.from({length:3},(_,j)=>{const k=index[i+j];return turn([a.getX(k)*1000,a.getY(k)*1000,a.getZ(k)*1000],q).map((x,k)=>x+position[k]);}));
 return result;
}
export function grooveTriangles(track,depth=9){
 return track.group.children.flatMap(sourceTriangles).filter(t=>{
  if(normal(t)[1]<=1e-9)return false;
  return t.every(p=>{const along=track.path.along(p[0],p[2]),centre=track.path.P(along),n=track.path.N(along),lateral=Math.abs((p[0]-centre[0])*n[0]+(p[2]-centre[1])*n[1]);return Math.abs(p[1]-track.path.height(along)-depth)<.001&&lateral>=8-.001&&lateral<=16+.001;});
 });
}
export function treadTriangles(wheel){
 // The first mesh is the closed, native 64-by-2 rounded tread. Axial end caps
 // are excluded; a wagon resting on the side of a wheel is not rail rolling.
 return sourceTriangles(wheel.group.children[0]).filter(t=>{const n=normal(t);return Math.hypot(n[0],n[1])>1e-8;});
}
function clip(subject,triangle){
 let result=subject;
 const direction=Math.sign(area(triangle[0],triangle[1],triangle[2]));
 for(let i=0;i<3&&result.length;i++){
  const a=triangle[i],b=triangle[(i+1)%3],out=[];
  for(let j=0;j<result.length;j++){
   const p=result[j],q=result[(j+1)%result.length],dp=direction*area(a,b,p),dq=direction*area(a,b,q),pin=dp>=-1e-9,qin=dq>=-1e-9;
   if(pin)out.push(p);
   if(pin!==qin){const t=dp/(dp-dq);out.push(p.map((v,k)=>v+t*(q[k]-v)));}
  }result=out;
 }return result;
}
const bounds=t=>[Math.min(...t.map(p=>p[0])),Math.max(...t.map(p=>p[0])),Math.min(...t.map(p=>p[2])),Math.max(...t.map(p=>p[2]))];
const overlap=(a,b)=>a[0]<=b[1]&&a[1]>=b[0]&&a[2]<=b[3]&&a[3]>=b[2];
// Source-floor triangles are immutable. Cache their exact planes and bounds;
// retaining their original order preserves tie-breaking in the exact clipper.
const floorCache=new WeakMap();
function preparedFloors(triangles){
 let result=floorCache.get(triangles);if(result)return result;
 result=triangles.map(t=>{const n=normal(t),length=Math.hypot(...n);return {t,n,up:n.map(x=>x/length),box:bounds(t)};}).filter(f=>f.n[1]>1e-8);
 floorCache.set(triangles,result);return result;
}
export function finiteSurfaceGap(wheelTriangles,floorTriangles,grooveDepth=3){
 const lower=wheelTriangles.map(t=>({t,n:normal(t),box:bounds(t)})).filter(t=>t.n[1]<-1e-8);
 if(!lower.length)return null;
 const whole=[Math.min(...lower.map(x=>x.box[0])),Math.max(...lower.map(x=>x.box[1])),Math.min(...lower.map(x=>x.box[2])),Math.max(...lower.map(x=>x.box[3]))];
 let best=null;
 for(const {t:floor,n:fn,up,box} of preparedFloors(floorTriangles)){
  if(!overlap(box,whole))continue;
  for(const {t,n,box:wb} of lower){
   if(!overlap(box,wb))continue;
   const polygon=clip(t,floor);
   for(const p of polygon){
    const floorY=floor[0][1]-(fn[0]*(p[0]-floor[0][0])+fn[2]*(p[2]-floor[0][2]))/fn[1];
    const wheelY=t[0][1]-(n[0]*(p[0]-t[0][0])+n[2]*(p[2]-t[0][2]))/n[1];
    const distance=(wheelY-floorY)*up[1];
    if(!best||distance<best.distance)best={distance,verticalGap:wheelY-floorY,normal:up,rail:[p[0],floorY,p[2]],wheel:[p[0],wheelY,p[2]],lipClearance:grooveDepth*up[1]-distance};
   }
  }
 }return best;
}
