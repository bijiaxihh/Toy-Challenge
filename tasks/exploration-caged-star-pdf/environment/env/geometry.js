import {THREE,RAPIER,vec,q,mm} from './engine.js';

export const G={outer:44,inner:36.5,height:142,bossRadius:34,bossTop:148,
  windowBottom:26,windowTop:118,corner:8,widths:[44,37,40,32],facets:32,
  starCore:17,starTip:23,start:[0,73,0],startYaw:18};

const key=p=>p.map(x=>Math.round(x*1e8)).join(',');
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const sub=(a,b)=>a.map((x,i)=>x-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm=a=>Math.hypot(...a);

function poly(points,faces){
  const centre=points[0].map((_,j)=>points.reduce((s,p)=>s+p[j],0)/points.length);
  return faces.map(face=>{
    const f=face.map(i=>points[i]),n=cross(sub(f[1],f[0]),sub(f[2],f[0]));
    return dot(n,sub(f[0],centre))<0?f.reverse():f;
  });
}

// Clip a closed convex polygon mesh against n dot p <= d. Cap uses the same
// exact intersection vertices, so its collider and visible surface share holes.
function clip(faces,n,d){
  if(!faces.length)return [];
  const distances=faces.flat().map(p=>dot(n,p)-d);
  if(Math.max(...distances)<=1e-9)return faces;
  if(Math.min(...distances)>=-1e-9)return [];
  const out=[],cap=new Map();
  for(const face of faces){
    const f=[];
    for(let i=0;i<face.length;i++){
      const a=face[i],b=face[(i+1)%face.length],da=dot(n,a)-d,db=dot(n,b)-d;
      if(da<=1e-9)f.push(a);
      if((da< -1e-9&&db>1e-9)||(da>1e-9&&db< -1e-9)){
        const t=da/(da-db),p=a.map((v,j)=>v+t*(b[j]-v));f.push(p);cap.set(key(p),p);
      }else if(Math.abs(da)<=1e-9)cap.set(key(a),a);
    }
    const unique=[...new Map(f.map(p=>[key(p),p])).values()];
    if(unique.length>=3&&norm(cross(sub(unique[1],unique[0]),sub(unique[2],unique[0])))>1e-9)out.push(unique);
  }
  if(cap.size>=3){
    const pts=[...cap.values()],centre=pts[0].map((_,j)=>pts.reduce((s,p)=>s+p[j],0)/pts.length);
    const normal=vec(...n).normalize(),basis=vec(...sub(pts[0],centre)).normalize(),other=normal.clone().cross(basis);
    pts.sort((a,b)=>Math.atan2(vec(...sub(a,centre)).dot(other),vec(...sub(a,centre)).dot(basis))-
      Math.atan2(vec(...sub(b,centre)).dot(other),vec(...sub(b,centre)).dot(basis)));
    out.push(pts);
  }
  return out;
}
function indexed(faces){
  const points=[],lookup=new Map(),triangles=[];
  for(const face of faces){
    const ids=face.map(p=>{const k=key(p);if(!lookup.has(k)){lookup.set(k,points.length);points.push(p);}return lookup.get(k);});
    for(let j=1;j<ids.length-1;j++){
      const t=[ids[0],ids[j],ids[j+1]];
      if(norm(cross(sub(points[t[1]],points[t[0]]),sub(points[t[2]],points[t[0]])))>1e-8)triangles.push(t);
    }
  }
  return {points,faces:triangles};
}
function attach(e,o,faces){
  const data=indexed(faces);if(data.points.length<4||data.faces.length<4)return;
  e.convex(o,data.points,data.faces);return data;
}
function cylinderPoly(radius,y0,y1){
  const points=[];
  for(const y of [y0,y1])for(let i=0;i<G.facets;i++){
    const a=(i-.5)*2*Math.PI/G.facets;points.push([radius*Math.sin(a),y,radius*Math.cos(a)]);
  }
  const faces=[Array.from({length:G.facets},(_,i)=>i),Array.from({length:G.facets},(_,i)=>G.facets+i)];
  for(let i=0;i<G.facets;i++){const j=(i+1)%G.facets;faces.push([i,j,G.facets+j,G.facets+i]);}
  return poly(points,faces);
}
export function buildGeometry(e){
  const cage=e.object('cage','#474336',[0,0,0],q(),true),cageParts=[];
  for(const faces of [cylinderPoly(G.outer,0,12),cylinderPoly(G.outer,136,142),cylinderPoly(G.bossRadius,142,148)])cageParts.push(attach(e,cage,faces));
  const boxFaces=[[0,3,2,1],[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]];
  for(let i=0;i<G.facets;i++){
    const a=(i-.5)*2*Math.PI/G.facets,b=(i+.5)*2*Math.PI/G.facets;
    const points=[];for(const y of [12,136])for(const [r,t]of [[G.inner,a],[G.outer,a],[G.outer,b],[G.inner,b]])points.push([r*Math.sin(t),y,r*Math.cos(t)]);
    let remain=poly(points,boxFaces);
    const side=((Math.round(i*4/G.facets)%4)+4)%4,phi=side*Math.PI/2,w=G.widths[side],t=[Math.cos(phi),0,-Math.sin(phi)];
    const planes=[[t,w/2],[t.map(x=>-x),w/2],[[0,-1,0],-G.windowBottom],[[0,1,0],G.windowTop],
      [[t[0],1,t[2]],w/2+G.windowTop-G.corner],[[-t[0],1,-t[2]],w/2+G.windowTop-G.corner],
      [[t[0],-1,t[2]],w/2-G.windowBottom-G.corner],[[-t[0],-1,-t[2]],w/2-G.windowBottom-G.corner]];
    for(const [n,d]of planes){
      const outside=clip(remain,n.map(x=>-x),-d),part=attach(e,cage,outside);if(part)cageParts.push(part);
      remain=clip(remain,n,d);if(!remain.length)break;
    }
  }
  const star=e.object('star','#e2b42d',G.start,q(0,G.startYaw,0)),starParts=[];
  const core=[[G.starCore,0,0],[-G.starCore,0,0],[0,G.starCore,0],[0,-G.starCore,0],[0,0,G.starCore],[0,0,-G.starCore]],coreFaces=[];
  for(const sx of [-1,1])for(const sy of [-1,1])for(const sz of [-1,1]){
    const ids=[sx>0?0:1,sy>0?2:3,sz>0?4:5];coreFaces.push(ids);
    const points=[...ids.map(i=>core[i]),[sx*G.starTip,sy*G.starTip,sz*G.starTip]];
    starParts.push(attach(e,star,poly(points,[[0,1,2],[0,3,1],[1,3,2],[2,3,0]])));
  }
  starParts.push(attach(e,star,poly(core,coreFaces)));
  star.material.roughness=.36;star.material.metalness=.55;cage.material.roughness=.82;
  star.body.setLinearDamping(.1);star.body.setAngularDamping(.1);
  const envelope=[cylinderPoly(G.outer,0,142),cylinderPoly(G.bossRadius,142,148)].map(f=>{
    const p=indexed(f);return new RAPIER.ConvexPolyhedron(Float32Array.from(p.points.flat(),x=>e.physical(x)));
  });
  e.installCageSurface(cage);
  return {cage,star,cageParts,starParts,envelope};
}
