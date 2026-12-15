import {vec,q,THREE} from './engine.js';
export function addPlate(e,o,poly,depth,holes=[]){
 const ys=[...new Set([poly,...holes].flatMap(r=>r.map(p=>p[1])))].sort((a,b)=>a-b),pieces=[];
 function solid(p){
  if(p.length<3)return;
  const n=p.length,points=[-depth/2,depth/2].flatMap(z=>p.map(([x,y])=>[x,y,z])),faces=[];
  for(let i=1;i<n-1;i++)faces.push([0,i+1,i],[n,n+i,n+i+1]);
  for(let i=0;i<n;i++){const j=(i+1)%n;faces.push([i,j,j+n],[i,j+n,i+n]);}
  if(Math.abs(p.reduce((a,v,i)=>{const w=p[(i+1)%n];return a+v[0]*w[1]-w[0]*v[1];},0))<1e-8)return;
  e.convex(o,points,faces).visible=false;
 }
 for(let k=0;k<ys.length-1;k++){
  const lo=ys[k],hi=ys[k+1],mid=(lo+hi)/2;
  const crossing=[];
  for(const ring of [poly,...holes])for(let i=0;i<ring.length;i++){
   const a=ring[i],b=ring[(i+1)%ring.length];
   if((a[1]>mid)===(b[1]>mid))continue;
   const at=y=>a[0]+(y-a[1])*(b[0]-a[0])/(b[1]-a[1]);crossing.push({mid:at(mid),lo:at(lo),hi:at(hi)});
  }
  crossing.sort((a,b)=>a.mid-b.mid);
  for(let j=0;j<crossing.length;j+=2){
   const L=crossing[j],R=crossing[j+1],left=Math.max(L.lo,L.hi),right=Math.min(R.lo,R.hi);
   if(right-left>1e-7){
    e.box(o,[right-left,hi-lo,depth],[(left+right)/2,mid,0]).visible=false;
    if(Math.abs(L.lo-L.hi)>1e-7)solid([[L.lo,lo],[left,lo],[left,hi],[L.hi,hi]].filter((p,i,a)=>i===0||Math.hypot(p[0]-a[i-1][0],p[1]-a[i-1][1])>1e-8));
    if(Math.abs(R.lo-R.hi)>1e-7)solid([[right,lo],[R.lo,lo],[R.hi,hi],[right,hi]].filter((p,i,a)=>i===0||Math.hypot(p[0]-a[i-1][0],p[1]-a[i-1][1])>1e-8));
   }else solid([[L.lo,lo],[R.lo,lo],[R.hi,hi],[L.hi,hi]]);
  }
 }
 // Exact uniform polygon integrals, independent of collision partition.
 let A=0,X=0,Y=0,XX=0,YY=0,XY=0;
 const signed=r=>r.reduce((a,[x,y],i)=>{const [u,v]=r[(i+1)%r.length];return a+x*v-u*y;},0);
 const outerSign=Math.sign(signed(poly));
 for(const ring of [poly,...holes])for(let i=0;i<ring.length;i++){
  const [x,y]=ring[i],[u,v]=ring[(i+1)%ring.length],c=(x*v-u*y)*(ring===poly?1:-outerSign*Math.sign(signed(ring)));
  A+=c/2;X+=(x+u)*c/6;Y+=(y+v)*c/6;XX+=(x*x+x*u+u*u)*c/12;YY+=(y*y+y*v+v*v)*c/12;XY+=(2*x*y+x*v+u*y+2*u*v)*c/24;
 }
 const x=X/A,y=Y/A,xx=XX/A-x*x,yy=YY/A-y*y,xy=XY/A-x*y,m=Math.abs(A)*depth*700/1e9;
 const aa=m*(yy+depth*depth/12),dd=m*(xx+depth*depth/12),bb=-m*xy,spread=Math.hypot((aa-dd)/2,bb),angle=.5*Math.atan2(2*bb,aa-dd);
 for(const c of o.colliders)c.setDensity(0);
 o.body.recomputeMassPropertiesFromColliders();
 o.body.setAdditionalMassProperties(m,vec(x,y,0),vec((aa+dd)/2+spread,(aa+dd)/2-spread,m*(xx+yy)),q(0,0,angle*180/Math.PI),true);
 o.body.recomputeMassPropertiesFromColliders();
 const shape=new THREE.Shape(poly.map(p=>new THREE.Vector2(p[0]/1000,p[1]/1000)));for(const ring of holes)shape.holes.push(new THREE.Path(ring.map(p=>new THREE.Vector2(p[0]/1000,p[1]/1000))));const g=new THREE.ExtrudeGeometry(shape,{depth:depth/1000,bevelEnabled:false,steps:1});g.translate(0,0,-depth/2000);
 const mesh=new THREE.Mesh(g,o.material);mesh.castShadow=true;mesh.receiveShadow=true;mesh.userData.piece=o.id;o.group.add(mesh);return g;
}
