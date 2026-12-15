import * as THREE from 'three';
export {THREE};
export const v=(a=[0,0,0])=>new THREE.Vector3(...a), q=(a=[0,0,0,1])=>new THREE.Quaternion(...a);
export function routeGeometry(g){
 const verts=g.route.vertices.map(v),path=[verts[0]],r=g.route.bend_centerline_radius;
 for(let i=1;i<verts.length-1;i++){
  const u=verts[i].clone().sub(verts[i-1]).normalize(),w=verts[i+1].clone().sub(verts[i]).normalize();
  const angle=Math.acos(THREE.MathUtils.clamp(u.dot(w),-1,1)),dist=r*Math.tan(angle/2),n=u.clone().cross(w).normalize();
  const entry=verts[i].clone().addScaledVector(u,-dist),center=entry.clone().addScaledVector(n.clone().cross(u),r),rv=entry.clone().sub(center),count=Math.max(4,Math.ceil(r*angle/.3));
  for(let j=0;j<=count;j++)path.push(rv.clone().applyAxisAngle(n,angle*j/count).add(center));
 }
 path.push(verts.at(-1));let length=0;const segments=[];
 for(let i=1;i<path.length;i++){const a=path[i-1],b=path[i],len=a.distanceTo(b);if(len<1e-8)continue;segments.push({a,b,len,s:length});length+=len;}
 return {segments,length,path};
}
export function segmentClosestPoints(a,b,c,d){
 const u=b.clone().sub(a),w=d.clone().sub(c),r=a.clone().sub(c),aa=u.dot(u),ee=w.dot(w),f=w.dot(r);let s,t;
 if(aa<1e-15&&ee<1e-15)return [a.clone(),c.clone()];
 if(aa<1e-15){s=0;t=THREE.MathUtils.clamp(f/ee,0,1);}
 else {const cc=u.dot(r);if(ee<1e-15){t=0;s=THREE.MathUtils.clamp(-cc/aa,0,1);}else{const bb=u.dot(w),den=aa*ee-bb*bb;s=den?THREE.MathUtils.clamp((bb*f-cc*ee)/den,0,1):0;t=(bb*s+f)/ee;if(t<0){t=0;s=THREE.MathUtils.clamp(-cc/aa,0,1);}else if(t>1){t=1;s=THREE.MathUtils.clamp((bb-cc)/aa,0,1);}}}
 return [a.clone().addScaledVector(u,s),c.clone().addScaledVector(w,t)];
}
export function segmentDistance(a,b,c,d){const [p,r]=segmentClosestPoints(a,b,c,d);return p.distanceTo(r);}
export function wandParts(){
 const p=[];for(let i=0;i<96;i++){const a=2*Math.PI*i/96,b=2*Math.PI*(i+1)/96;p.push({a:v([15*Math.cos(a),15*Math.sin(a)+64,0]),b:v([15*Math.cos(b),15*Math.sin(b)+64,0]),r:1.5,metal:true,name:'ring'});}
 p.push({a:v([0,47.5,0]),b:v([0,11,0]),r:1.5,metal:true,name:'shaft'});p.push({a:v([0,11,0]),b:v([0,-11,0]),r:5,metal:false,name:'handle'});return p;
}
export function leadGeometry(handle,qt){
 const attach=handle.clone().add(v([0,-16,0]).applyQuaternion(qt)),box=v([-38,8,0]),floor=v([attach.x,20,attach.z]),exit=v([-50,8,0]),side=v([-50,20,0]),points=[box,exit,side];
 for(let i=1;i<=40;i++){const t=i/40,p=side.clone().lerp(floor,t);p.z+=20*Math.sin(2*Math.PI*t);points.push(p);}points.push(attach);
 let length=0;for(let i=1;i<points.length;i++)length+=points[i].distanceTo(points[i-1]);
 return {points,length,stored:800-length,reach:attach.distanceTo(box)};
}
export function segmentBoxClosestPoints(a,b,center,half){
 const p=a.clone().sub(center),d=b.clone().sub(a),ts=[0,1];for(const axis of ['x','y','z'])if(Math.abs(d[axis])>1e-12)for(const side of [-1,1]){const t=(side*half[axis]-p[axis])/d[axis];if(t>0&&t<1)ts.push(t);}ts.sort((a,b)=>a-b);let best=Infinity;
 const distance=t=>{let sum=0;for(const k of ['x','y','z']){const x=Math.max(0,Math.abs(p[k]+t*d[k])-half[k]);sum+=x*x;}return sum;};
 let bestT=0;for(let i=1;i<ts.length;i++){const lo=ts[i-1],hi=ts[i],mid=(lo+hi)/2;let aa=0,bb=0;for(const k of ['x','y','z']){const x=p[k]+mid*d[k];if(Math.abs(x)>half[k]){const c=p[k]-Math.sign(x)*half[k];aa+=d[k]*d[k];bb+=c*d[k];}}const t=aa?THREE.MathUtils.clamp(-bb/aa,lo,hi):mid;for(const x of [lo,hi,t]){const sq=distance(x);if(sq<best){best=sq;bestT=x;}}}
 const point=a.clone().lerp(b,bestT),boxPoint=point.clone().sub(center).clamp(half.clone().negate(),half).add(center);return [point,boxPoint];
}
export function segmentBoxDistance(a,b,center,half){const [p,r]=segmentBoxClosestPoints(a,b,center,half);return p.distanceTo(r);}
