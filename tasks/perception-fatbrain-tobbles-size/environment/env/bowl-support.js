const sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],addScaled=(a,b,t)=>a.map((v,i)=>v+t*b[i]);
export function closestOnTriangle(p,[a,b,c]){
 const ab=sub(b,a),ac=sub(c,a),ap=sub(p,a),d1=dot(ab,ap),d2=dot(ac,ap);
 if(d1<=0&&d2<=0)return a;
 const bp=sub(p,b),d3=dot(ab,bp),d4=dot(ac,bp);if(d3>=0&&d4<=d3)return b;
 const vc=d1*d4-d3*d2;if(vc<=0&&d1>=0&&d3<=0)return addScaled(a,ab,d1/(d1-d3));
 const cp=sub(p,c),d5=dot(ab,cp),d6=dot(ac,cp);if(d6>=0&&d5<=d6)return c;
 const vb=d5*d2-d1*d6;if(vb<=0&&d2>=0&&d6<=0)return addScaled(a,ac,d2/(d2-d6));
 const va=d3*d6-d5*d4;if(va<=0&&d4-d3>=0&&d5-d6>=0)return addScaled(b,sub(c,b),(d4-d3)/((d4-d3)+(d5-d6)));
 const inv=1/(va+vb+vc);return addScaled(addScaled(a,ab,vb*inv),ac,vc*inv);
}
export function selectBowlSurfaces(hull,groups){
 const out=[];
 for(const indices of hull.faces){const vertices=indices.map(i=>hull.vertices[i]);
  const group=groups.find(g=>vertices.every(v=>g.points.some(p=>Math.hypot(...sub(v,p))<1e-4)));if(!group)continue;
  const n=cross(sub(vertices[1],vertices[0]),sub(vertices[2],vertices[0])),length=Math.hypot(...n);if(length<1e-10)continue;
  out.push({kind:group.kind,vertices,normal:n.map(x=>x/length)});
 }
 return out;
}
export function registerBowlSurfaces(o,hull,groups){
 if(!hull)return;o.bowlSurfaces??=new Map();
 o.bowlSurfaces.set(o.colliders.at(-1).handle,selectBowlSurfaces(hull,groups));
}
export function supportedSurface({local,localNormal,surfaces,distance,normalY,pointY,upperComY,tolerance}){
 if(distance>tolerance||normalY<=0||pointY>=upperComY)return null;
 // Solver points may lie between the two contacting surfaces. Account for the
 // measured separation/penetration, plus the pre-existing contact tolerance.
 const precision=tolerance+Math.abs(distance);
 for(const s of surfaces){
  if(dot(s.normal,localNormal)<=0)continue;
  const nearest=closestOnTriangle(local,s.vertices),error=Math.hypot(...sub(local,nearest));
  if(error<=precision)return{kind:s.kind,error,precision};
 }
 return null;
}
function inverseRotate(v,q){const ix=-q.x,iy=-q.y,iz=-q.z,iw=q.w,tx=2*(iy*v[2]-iz*v[1]),ty=2*(iz*v[0]-ix*v[2]),tz=2*(ix*v[1]-iy*v[0]);return[v[0]+iw*tx+iy*tz-iz*ty,v[1]+iw*ty+iz*tx-ix*tz,v[2]+iw*tz+ix*ty-iy*tx];}
export function supportsInBowl(e,lower,upper){
 const scale=1000/lower.physicsScale,tolerance=.05,upperComY=upper.body.worldCom().y*scale,p=lower.body.translation(),q=lower.body.rotation();
 const upperHandles=new Set(upper.colliders.map(c=>c.handle));let supported=false;
 for(const a of lower.colliders){
  const surfaces=lower.bowlSurfaces?.get(a.handle);if(!surfaces?.length)continue;
  e.world.contactPairsWith(a,b=>{if(supported||!upperHandles.has(b.handle))return;
   e.world.contactPair(a,b,(m,flipped)=>{
    const n=m.normal(),sign=flipped?-1:1,normalY=n.y*sign;if(normalY<=0)return;
    const localNormal=inverseRotate([n.x*sign,n.y*sign,n.z*sign],q);
    for(let i=0;i<m.numSolverContacts();i++){
     const point=m.solverContactPoint(i),local=inverseRotate([(point.x-p.x)*scale,(point.y-p.y)*scale,(point.z-p.z)*scale],q);
     if(supportedSurface({local,localNormal,surfaces,distance:m.solverContactDist(i)*scale,normalY,pointY:point.y*scale,upperComY,tolerance}))supported=true;
    }
   });
  });
  if(supported)return true;
 }
 return false;
}
