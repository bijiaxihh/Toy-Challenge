// Geometry shared by rendering and collision. Units are metres. This creates
// finite shell material, not a cosmetic skin: a rounded outer box, rectangular
// inner cavity, open bottom and optional rectangular +/-X entrances.
// The underside lip remains sharp. Radius rounds the vertical outer corners
// and the roof; callers must supply source-supported outer dimensions.
const sub=(a,b)=>a.map((x,i)=>x-b[i]);
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const add=(a,b)=>a.map((x,i)=>x+b[i]);
const scale=(a,s)=>a.map(x=>x*s);
const norm=a=>Math.hypot(...a);
const EPS=1e-12;

export function createRoundedShell({outerLo,outerHi,innerLo,innerHi,radius,segments=6,frontOpening=null,rearOpening=null}){
  for(const p of [outerLo,outerHi,innerLo,innerHi])if(!Array.isArray(p)||p.length!==3||p.some(x=>!Number.isFinite(x)))throw Error('Shell bounds must contain three finite coordinates.');
  if(!(radius>0)||!Number.isInteger(segments)||segments<2)throw Error('Use positive radius and at least two segments.');
  for(let k=0;k<3;k++)if(!(outerLo[k]<outerHi[k]&&innerLo[k]<innerHi[k]))throw Error('Shell bounds must have positive extent.');
  if(Math.abs(outerLo[2]-innerLo[2])>EPS)throw Error('Outer and inner bottom planes must coincide.');
  const c=[(outerLo[0]+outerHi[0])/2,(outerLo[1]+outerHi[1])/2];
  const h=[(outerHi[0]-outerLo[0])/2,(outerHi[1]-outerLo[1])/2];
  const core=[h[0]-radius,h[1]-radius],roof=outerHi[2]-radius;
  if(core.some(x=>x<=0)||roof<=outerLo[2])throw Error('Radius exceeds the shell extent.');
  // The rectangular cavity must be fully inside the rounded envelope. Checking
  // its eight corners is sufficient because that envelope is convex.
  for(let i=0;i<8;i++){
    const p=[i&1?innerHi[0]:innerLo[0],i&2?innerHi[1]:innerLo[1],i&4?innerHi[2]:innerLo[2]];
    const d=[Math.max(0,Math.abs(p[0]-c[0])-core[0]),Math.max(0,Math.abs(p[1]-c[1])-core[1]),Math.max(0,p[2]-roof)];
    // Inscribed polygons approximate circles. This conservative margin keeps
    // the real triangulated exterior outside the cavity as well.
    if(norm(d)>=radius*Math.cos(Math.PI/(2*segments))-EPS)throw Error('Rounded exterior would touch or cut the requested inner cavity. Increase its outer dimensions or reduce radius.');
  }
  const openings=[frontOpening,rearOpening].map((o,i)=>o&&{halfWidth:o.halfWidth,height:o.height,side:i*2});
  for(const opening of openings.filter(Boolean))if(!(opening.halfWidth>0&&opening.height>0)||opening.halfWidth>=Math.min(core[1],-innerLo[1],innerHi[1])||opening.height+outerLo[2]>=Math.min(roof,innerHi[2]))throw Error('Entrance must fit within its flat X wall and below the inner ceiling.');
  const descriptors=[];
  const corners=[[1,-1],[1,1],[-1,1],[-1,-1]];
  function innerCorner(sx,sy){return[sx>0?innerHi[0]:innerLo[0],sy>0?innerHi[1]:innerLo[1]];}
  // CCW perimeter. Arc descriptors share one inner rectangle corner, producing
  // a finite bottom lip without rounding away the prescribed cavity.
  for(let side=0;side<4;side++){
    const [sx,sy]=corners[side],next=corners[(side+1)%4];
    const a=[c[0]+sx*core[0],c[1]+sy*core[1]],b=[c[0]+next[0]*core[0],c[1]+next[1]*core[1]];
    const normal=[[1,0],[0,1],[-1,0],[0,-1]][side];
    const ia=innerCorner(sx,sy),ib=innerCorner(...next);
    const points=[{u:0,inner:ia}];
    const opening=openings.find(o=>o&&o.side===side);
    if(opening)for(const y of (side===0?[-opening.halfWidth,opening.halfWidth]:[opening.halfWidth,-opening.halfWidth]))points.push({u:(y-a[1])/(b[1]-a[1]),inner:[side===0?innerHi[0]:innerLo[0],y]});
    points.push({u:1,inner:ib});
    for(const p of points)descriptors.push({base:[a[0]+p.u*(b[0]-a[0]),a[1]+p.u*(b[1]-a[1])],normal,inner:p.inner,side});
    const angle=side*Math.PI/2;
    for(let j=1;j<segments;j++){
      const t=angle+j*Math.PI/(2*segments);
      descriptors.push({base:b,normal:[Math.cos(t),Math.sin(t)],inner:ib,side:-1});
    }
  }
  const vertices=[],indices=[],surfaceTags=[],cache=new Map();
  function vertex(p){const k=p.map(x=>Math.round(x*1e12)).join(',');if(cache.has(k))return cache.get(k);const i=vertices.length;vertices.push(p);cache.set(k,i);return i;}
  function triangle(a,b,c,tag){if(a===b||b===c||a===c)return;if(norm(cross(sub(vertices[b],vertices[a]),sub(vertices[c],vertices[a])))<1e-16)return;indices.push([a,b,c]);surfaceTags.push(tag);}
  function quad(a,b,c,d,tag){triangle(a,b,c,tag);triangle(a,c,d,tag);}
  const ring=(z,r,inside=false)=>descriptors.map(d=>vertex(inside?[...d.inner,z]:[d.base[0]+r*d.normal[0],d.base[1]+r*d.normal[1],z]));
  const edgeDoor=(i,j)=>openings.find(o=>o&&descriptors[i].side===o.side&&descriptors[j].side===o.side&&Math.abs(descriptors[i].inner[1])<=o.halfWidth+EPS&&Math.abs(descriptors[j].inner[1])<=o.halfWidth+EPS);
  const bottom=outerLo[2],heights=[bottom,...new Set(openings.filter(Boolean).map(o=>bottom+o.height))].sort((a,b)=>a-b);
  if(roof>heights.at(-1)+EPS)heights.push(roof);
  const outerRings=heights.map(z=>({z,ids:ring(z,radius)}));
  for(let j=1;j<=segments;j++){const a=j*Math.PI/(2*segments);outerRings.push({z:roof+radius*Math.sin(a),ids:ring(roof+radius*Math.sin(a),radius*Math.cos(a))});}
  for(let k=0;k<outerRings.length-1;k++){
    const a=outerRings[k],b=outerRings[k+1];
    for(let i=0;i<descriptors.length;i++){const j=(i+1)%descriptors.length,door=edgeDoor(i,j);if(door&&b.z<=bottom+door.height+EPS)continue;quad(a.ids[i],a.ids[j],b.ids[j],b.ids[i],'outer');}
  }
  const top=outerRings.at(-1).ids,topCentre=vertex([...c,outerHi[2]]);
  for(let i=0;i<top.length;i++)triangle(topCentre,top[i],top[(i+1)%top.length],'outer');
  const innerHeights=[bottom,...new Set(openings.filter(Boolean).map(o=>bottom+o.height))].sort((a,b)=>a-b);innerHeights.push(innerHi[2]);
  const innerRings=innerHeights.map(z=>({z,ids:ring(z,0,true)}));
  for(let k=0;k<innerRings.length-1;k++){
    const a=innerRings[k],b=innerRings[k+1];
    for(let i=0;i<descriptors.length;i++){const j=(i+1)%descriptors.length,door=edgeDoor(i,j);if(door&&b.z<=bottom+door.height+EPS)continue;quad(a.ids[j],a.ids[i],b.ids[i],b.ids[j],'inner');}
  }
  const ceil=innerRings.at(-1).ids,ceilCentre=vertex([(innerLo[0]+innerHi[0])/2,(innerLo[1]+innerHi[1])/2,innerHi[2]]);
  for(let i=0;i<ceil.length;i++)triangle(ceilCentre,ceil[(i+1)%ceil.length],ceil[i],'inner');
  const out=outerRings[0].ids,inn=innerRings[0].ids;
  for(let i=0;i<out.length;i++){const j=(i+1)%out.length;if(edgeDoor(i,j))continue;quad(out[i],inn[i],inn[j],out[j],'lip');}
  for(const opening of openings.filter(Boolean)){
    const x0=opening.side===0?innerHi[0]:innerLo[0],x1=opening.side===0?outerHi[0]:outerLo[0],y=opening.halfWidth,z=bottom+opening.height;
    const q=(a,b,c,d)=>opening.side===0?quad(vertex(a),vertex(b),vertex(c),vertex(d),'entrance'):quad(vertex(d),vertex(c),vertex(b),vertex(a),'entrance');
    q([x0,-y,bottom],[x0,-y,z],[x1,-y,z],[x1,-y,bottom]);
    q([x0,y,bottom],[x1,y,bottom],[x1,y,z],[x0,y,z]);
    q([x0,-y,z],[x0,y,z],[x1,y,z],[x1,-y,z]);
  }
  const triangles=indices.map(t=>t.map(i=>vertices[i]));
  const normals=triangles.map(([a,b,c])=>{const n=cross(sub(b,a),sub(c,a));return scale(n,1/norm(n));});
  const triangleBounds=triangles.map(t=>({lo:[0,1,2].map(k=>Math.min(...t.map(p=>p[k]))),hi:[0,1,2].map(k=>Math.max(...t.map(p=>p[k])))}));
  const planes=new Map();normals.forEach((normal,k)=>{if(surfaceTags[k]!=='outer')return;const offset=dot(normal,triangles[k][0]),key=[...normal,offset].map(x=>Math.round(x*1e10)).join(',');planes.set(key,{normal,offset});});
  return{vertices,indices,triangles,normals,surfaceTags,triangleBounds,outerPlanes:[...planes.values()],bounds:{lo:[...outerLo],hi:[...outerHi]},spec:{outerLo:[...outerLo],outerHi:[...outerHi],innerLo:[...innerLo],innerHi:[...innerHi],radius,segments,frontOpening:openings[0],rearOpening:openings[1]}};
}

export function auditShell(mesh){
  const edges=new Map();let volume=0,minArea=Infinity;
  mesh.indices.forEach((ids,k)=>{
    const [a,b,c]=mesh.triangles[k];volume+=dot(a,cross(b,c))/6;minArea=Math.min(minArea,norm(cross(sub(b,a),sub(c,a)))/2);
    for(let j=0;j<3;j++){const u=ids[j],v=ids[(j+1)%3],key=u<v?`${u}:${v}`:`${v}:${u}`,entry=edges.get(key)??{count:0,balance:0};entry.count++;entry.balance+=u<v?1:-1;edges.set(key,entry);}
  });
  const badEdges=[...edges.entries()].filter(([,e])=>e.count!==2||e.balance!==0);
  return{vertices:mesh.vertices.length,triangles:mesh.triangles.length,edges:edges.size,badEdges:badEdges.length,firstBadEdges:badEdges.slice(0,8),signedVolume:volume,minArea,watertight:badEdges.length===0&&volume>0&&minArea>0};
}

function closestTriangle(p,a,b,c){
  const ab=sub(b,a),ac=sub(c,a),ap=sub(p,a),d1=dot(ab,ap),d2=dot(ac,ap);if(d1<=0&&d2<=0)return a;
  const bp=sub(p,b),d3=dot(ab,bp),d4=dot(ac,bp);if(d3>=0&&d4<=d3)return b;
  const vc=d1*d4-d3*d2;if(vc<=0&&d1>=0&&d3<=0)return add(a,scale(ab,d1/(d1-d3)));
  const cp=sub(p,c),d5=dot(ab,cp),d6=dot(ac,cp);if(d6>=0&&d5<=d6)return c;
  const vb=d5*d2-d1*d6;if(vb<=0&&d2>=0&&d6<=0)return add(a,scale(ac,d2/(d2-d6)));
  const va=d3*d6-d5*d4;if(va<=0&&d4-d3>=0&&d5-d6>=0)return add(b,scale(sub(c,b),(d4-d3)/((d4-d3)+(d5-d6))));
  const inv=1/(va+vb+vc);return add(a,add(scale(ab,vb*inv),scale(ac,vc*inv)));
}

// Uses the very same triangles as rendering, including the rounded surfaces,
// inner walls and entrance. No bounding-box collision is substituted.
export function sphereShellContact(mesh,point,radius){
  const p=Array.isArray(point)?point:[point.x,point.y,point.z];
  for(let i=0;i<3;i++)if(p[i]<mesh.bounds.lo[i]-radius||p[i]>mesh.bounds.hi[i]+radius)return null;
  const {innerLo,innerHi,frontOpening,rearOpening}=mesh.spec;
  const inCavity=p[0]>=innerLo[0]&&p[0]<=innerHi[0]&&p[1]>=innerLo[1]&&p[1]<=innerHi[1]&&p[2]<=innerHi[2];
  const inDoor=(frontOpening&&p[0]>=innerHi[0]&&Math.abs(p[1])<=frontOpening.halfWidth&&p[2]<=innerLo[2]+frontOpening.height)||(rearOpening&&p[0]<=innerLo[0]&&Math.abs(p[1])<=rearOpening.halfWidth&&p[2]<=innerLo[2]+rearOpening.height);
  const inside=p[2]>=mesh.bounds.lo[2]&&!inCavity&&!inDoor&&mesh.outerPlanes.every(f=>dot(p,f.normal)<=f.offset+EPS);
  let nearest=null,distance=Infinity,index=-1;
  for(let k=0;k<mesh.triangles.length;k++){
    const b=mesh.triangleBounds[k];if(!inside&&(p[0]<b.lo[0]-radius||p[0]>b.hi[0]+radius||p[1]<b.lo[1]-radius||p[1]>b.hi[1]+radius||p[2]<b.lo[2]-radius||p[2]>b.hi[2]+radius))continue;
    const q=closestTriangle(p,...mesh.triangles[k]),d=norm(sub(p,q));if(d<distance){distance=d;nearest=q;index=k;}
  }
  if(!inside&&distance>=radius)return null;
  const n=distance>EPS?scale(sub(p,nearest),(inside?-1:1)/distance):mesh.normals[index];
  return{point:nearest,normal:n,depth:inside?radius+distance:radius-distance,inside,triangle:index};
}
