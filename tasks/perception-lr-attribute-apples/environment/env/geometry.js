import {THREE,vec,q} from './engine.js';
import {ConvexGeometry} from './vendor/ConvexGeometry.js';
import {convexParts} from './convex-parts.js';

export const circle=(r,n=48)=>Array.from({length:n},(_,i)=>[r*Math.cos(i*2*Math.PI/n),r*Math.sin(i*2*Math.PI/n)]);
export const regular=(n,r)=>Array.from({length:n},(_,i)=>[r*Math.cos(i*2*Math.PI/n+Math.PI/2),r*Math.sin(i*2*Math.PI/n+Math.PI/2)]);
export function offset(poly,d){return poly.map((p,i)=>{const a=poly[(i+poly.length-1)%poly.length],b=poly[(i+1)%poly.length],u=vec(p[1]-a[1],a[0]-p[0],0).normalize(),v=vec(b[1]-p[1],p[0]-b[0],0).normalize(),k=d/(1+u.dot(v));return[p[0]+k*(u.x+v.x),p[1]+k*(u.y+v.y)];});}

// Every displayed cell is precisely the convex hull passed to collision.
export function hull(e,o,points,color){
 if(points.length<4)return null;
 const p0=vec(...points[0]),vectors=points.map(p=>vec(...p).sub(p0)),u=vectors.reduce((a,b)=>a.lengthSq()>b.lengthSq()?a:b),crosses=vectors.map(v=>u.clone().cross(v)),n=crosses.reduce((a,b)=>a.lengthSq()>b.lengthSq()?a:b).normalize();
 if(!n.lengthSq()||Math.max(...vectors.map(v=>Math.abs(v.dot(n))))<1e-5)return null;
 const g=new ConvexGeometry(points.map(p=>vec(...p))),a=g.attributes.position.array,vertices=Array.from({length:a.length/3},(_,i)=>Array.from(a.slice(i*3,i*3+3))),faces=Array.from({length:vertices.length/3},(_,i)=>[i*3,i*3+1,i*3+2]);
 let mesh;try{mesh=e.convex(o,vertices,faces,[0,0,0],q(),color);}catch(error){throw Error(`Hull ${o.id}: ${points.length} input/${vertices.length} hull vertices: ${error}`);}g.dispose();
 const ids=new Map(),unique=[],indexed=faces.map(f=>f.map(i=>{const p=vertices[i],key=p.map(x=>x.toFixed(7)).join(',');if(!ids.has(key)){ids.set(key,unique.length);unique.push(p);}return ids.get(key);}));
 const edges=[...new Map(indexed.flatMap(f=>f.map((a,i)=>[a,f[(i+1)%3]])).map(([a,b])=>[`${Math.min(a,b)},${Math.max(a,b)}`,[a,b]])).values()];
 return {vertices:unique,faces:indexed,edges,mesh};
}

// A small real wood chamfer widens each aperture at both faces. It is geometry,
// not a hidden guide or an enlarged drawing over a smaller collision opening.
export function plate(e,o,outline,holes,depth=16,bevel=.35){
 const face=offset(outline,-bevel),faceHoles=holes.map(h=>offset(h,bevel)),contour=outline.map(p=>new THREE.Vector2(...p)),cuts=holes.map(h=>h.map(p=>new THREE.Vector2(...p))),triangles=THREE.ShapeUtils.triangulateShape(face.map(p=>new THREE.Vector2(...p)),faceHoles.map(h=>h.map(p=>new THREE.Vector2(...p)))),all=[...outline,...holes.flat()],outer=[...face,...faceHoles.flat()],vertices=all.map(p=>new THREE.Vector2(...p));
 const n=all.length,points=[[-depth/2,outer],[-depth/2+bevel,all],[depth/2-bevel,all],[depth/2,outer]].flatMap(([y,list])=>list.map(p=>[p[0],y,-p[1]]));
 o.solids=convexParts(triangles,outer.map(p=>new THREE.Vector2(...p))).map(poly=>hull(e,o,[0,1,2,3].flatMap(layer=>poly.map(i=>points[i+layer*n]))));
 // Convex cells overlap only inside one rigid body's material. Their union is
 // the chamfered plate; audit all aperture boundaries, rather than summing cell
 // volumes. Mass/inertia come from that union, never from the overlapping cells.
 const nodes=[-.906179845938664,-.538469310105683,0,.538469310105683,.906179845938664],weights=[.236926885056189,.478628670499366,.568888888888889,.478628670499366,.236926885056189];
 let volume=0,Ix=0,Iy=0;
 for(const [lo,hi] of [[-depth/2,-depth/2+bevel],[-depth/2+bevel,depth/2-bevel],[depth/2-bevel,depth/2]])for(let j=0;j<5;j++){
  const y=(lo+hi)/2+nodes[j]*(hi-lo)/2,w=weights[j]*(hi-lo)/2,b=Math.max(0,Math.abs(y)-(depth/2-bevel));
  const polys=[offset(outline,-b),...holes.map(h=>offset(h,b))];let A=0,Jx=0,Jz=0;
  for(let k=0;k<polys.length;k++){const poly=polys[k],sign=k?-1:1;for(let l=0;l<poly.length;l++){const [x,z]=poly[l],[X,Z]=poly[(l+1)%poly.length],cross=x*Z-X*z;A+=sign*cross/2;Jx+=sign*cross*(x*x+x*X+X*X)/12;Jz+=sign*cross*(z*z+z*Z+Z*Z)/12;}}
  volume+=w*A;Ix+=w*(Jz+A*y*y);Iy+=w*(Jx+Jz);
 }
 const density=600e-9,mass=volume*density,inertia=[Ix*density,Iy*density,Ix*density];
 o.geometryMass={volume,mass,inertia,method:'five-point exact polynomial quadrature of symmetric union'};
 if(o.colliders){for(const c of o.colliders)c.setDensity(0);o.colliders[0].setMassProperties(mass,vec(),vec(...inertia),q());o.body.recomputeMassPropertiesFromColliders();}
 // Show the exact external union surface, avoiding coplanar internal faces.
 const faces=[];for(const tri of triangles){const [a,b,c]=tri,p=outer[a],u=outer[b],v=outer[c],ccw=(u[0]-p[0])*(v[1]-p[1])-(u[1]-p[1])*(v[0]-p[0])>0,t=ccw?tri:[a,c,b];faces.push([t[2],t[1],t[0]],t.map(i=>i+3*n));}
 let start=0;for(const [index,poly] of [outline,...holes].entries()){for(let layer=0;layer<3;layer++)for(let i=0;i<poly.length;i++){const a=start+i+layer*n,b=start+(i+1)%poly.length+layer*n,A=a+n,B=b+n,fs=[[a,b,B],[a,B,A]];faces.push(...(index?fs.map(t=>t.reverse()):fs));}start+=poly.length;}
 if(e.surface){for(const solid of o.solids)solid.mesh.visible=false;e.surface(o,points,faces);}
 o.outline=outline;o.holes=holes;o.faceOutline=face;o.faceHoles=faceHoles;o.depth=depth;o.bevel=bevel;
 // Centroids of actual face triangles lie in solid wood, including concavities.
 const fv=[...face.map(p=>new THREE.Vector2(...p)),...faceHoles.flat().map(p=>new THREE.Vector2(...p))];
 const ft=THREE.ShapeUtils.triangulateShape(face.map(p=>new THREE.Vector2(...p)),faceHoles.map(h=>h.map(p=>new THREE.Vector2(...p))));
 o.faceSamples=ft.map(t=>t.reduce((p,i)=>[p[0]+fv[i].x/3,p[1]+fv[i].y/3],[0,0]));
}

export function inside(poly,p,tolerance=.03){
 let yes=false;
 for(let i=0,j=poly.length-1;i<poly.length;j=i++){
  const a=poly[j],b=poly[i],dx=b[0]-a[0],dy=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(dx*dx+dy*dy)));
  if(Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy)<=tolerance)return true;
  if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<a[0]+(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1]))yes=!yes;
 }
 return yes;
}
export function boundaryInside(poly,points){
 const cross=(a,b)=>a[0]*b[1]-a[1]*b[0],sub=(a,b)=>[a[0]-b[0],a[1]-b[1]];
 if(!points.every(p=>inside(poly,p)))return false;
 for(let i=0;i<points.length;i++){
  const a=points[i],b=points[(i+1)%points.length],ab=sub(b,a),ts=[0,1];
  for(let j=0;j<poly.length;j++){const c=poly[j],d=poly[(j+1)%poly.length],cd=sub(d,c),den=cross(ab,cd);if(Math.abs(den)<1e-10)continue;const t=cross(sub(c,a),cd)/den,u=cross(sub(c,a),ab)/den;if(t>0&&t<1&&u>=0&&u<=1)ts.push(t);}
  ts.sort((a,b)=>a-b);
  for(let j=1;j<ts.length;j++){const t=(ts[j-1]+ts[j])/2;if(!inside(poly,[a[0]+ab[0]*t,a[1]+ab[1]*t]))return false;}
 }
 return true;
}

export function convex2(points){
 const ps=[...new Map(points.map(p=>{const rounded=p.map(x=>Math.round(x*1e7)/1e7);return[rounded.join(','),rounded]})).values()].sort((a,b)=>a[0]-b[0]||a[1]-b[1]);if(ps.length<3)return ps;
 const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]),a=[],b=[];
 for(const p of ps){while(a.length>1&&cross(a.at(-2),a.at(-1),p)<=1e-8)a.pop();a.push(p);}
 for(const p of [...ps].reverse()){while(b.length>1&&cross(b.at(-2),b.at(-1),p)<=1e-8)b.pop();b.push(p);}
 return [...a.slice(0,-1),...b.slice(0,-1)];
}
export function section(points,edges,y){
 const hits=points.filter(p=>Math.abs(p[1]-y)<1e-6).map(p=>[p[0],-p[2]]);
 for(const [ia,ib] of edges){const a=points[ia],b=points[ib];if((a[1]-y)*(b[1]-y)<0){const t=(y-a[1])/(b[1]-a[1]);hits.push([a[0]+t*(b[0]-a[0]),-a[2]-t*(b[2]-a[2])]);}}
 return convex2(hits);
}

// Convex-polyhedron difference preserves the cap's real radial socket. A
// sequence of clipping planes subtracts a faceted cylinder, not a square slot.
function clip(poly,n,d){
 const faces=[],cut=[],eps=1e-7;
 for(const face of poly){const out=[];for(let i=0;i<face.length;i++){const a=face[i],b=face[(i+1)%face.length],da=n.dot(vec(...a))-d,db=n.dot(vec(...b))-d;if(da<=eps)out.push(a);if((da<0&&db>0)||(da>0&&db<0)){const t=da/(da-db),p=a.map((x,k)=>x+t*(b[k]-x));out.push(p);cut.push(p);}}if(out.length>=3)faces.push(out);}
 const unique=[...new Map(cut.map(p=>[p.map(x=>x.toFixed(7)).join(','),p])).values()];
 if(unique.length>=3){const c=unique.reduce((s,p)=>s.add(vec(...p)),vec()).multiplyScalar(1/unique.length),u=vec(Math.abs(n.x)<.8?1:0,Math.abs(n.x)<.8?0:1,0).cross(n).normalize(),v=n.clone().cross(u);unique.sort((a,b)=>{const A=vec(...a).sub(c),B=vec(...b).sub(c);return Math.atan2(A.dot(v),A.dot(u))-Math.atan2(B.dot(v),B.dot(u));});faces.push(unique);}
 return faces;
}
export function cap(e,o){
 const planes=Array.from({length:24},(_,i)=>{const a=(i+.5)*Math.PI/12;return[vec(Math.cos(a),Math.sin(a),0),6.8*Math.cos(Math.PI/24)];});planes.push([vec(0,0,1),0],[vec(0,0,-1),24]);
 for(let i=0;i<48;i++){
  const a=i*Math.PI/24,b=(i+1)*Math.PI/24,ps=[-8,8].flatMap(y=>[[7.2,a],[22,a],[22,b],[7.2,b]].map(([r,t])=>[r*Math.cos(t),y,r*Math.sin(t)]));
  let remaining=[[0,3,2,1],[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]].map(f=>f.map(j=>ps[j]));
  for(const [n,d] of planes){const outside=clip(remaining,n.clone().negate(),-d);if(outside.length>=4){const p=outside.flat();if(p.length>=12)hull(e,o,p);}remaining=clip(remaining,n,d);if(remaining.length<4)break;}
 }
}
