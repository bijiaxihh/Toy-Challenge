import {THREE,RAPIER,q,vec,position,rotation} from './engine.js';
import {convexParts} from './convex-parts.js';

export const G={radius:211.5,straight:209,width:40,depth:12,grooveCenters:12,grooveWidth:8,grooveDepth:3,connectorFlat:30,
  headRadius:6.5,socketRadius:7.2,headOffset:7,neck:7,mouth:8,pillarHeight:50,wheelRadius:11,wheelWidth:5.5,wheelGauge:24,axleSpacing:44};
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),smooth=t=>t*t*(3-2*t);
const faces=[[0,2,1],[3,4,5],[0,1,4],[0,4,3],[1,2,5],[1,5,4],[2,0,3],[2,3,5]];
function oriented(points,fs){
 const c=points.reduce((a,p)=>a.add(vec(...p)),vec()).multiplyScalar(1/points.length);
 return fs.map(f=>{const a=vec(...points[f[0]]),b=vec(...points[f[1]]),d=vec(...points[f[2]]),n=b.sub(a).cross(d.sub(a));return n.dot(a.sub(c))<0?[f[0],f[2],f[1]]:f;});
}
function prism(e,o,poly,low,high,holes=[]){
 const shape=poly.map(p=>new THREE.Vector2(p[0],p[1])),cutouts=holes.map(h=>h.map(p=>new THREE.Vector2(...p)));
 const triangles=THREE.ShapeUtils.triangulateShape(shape,cutouts),points2=[...shape,...cutouts.flat()];
 for(const part of convexParts(triangles,points2)){
  const pp=part.map(i=>points2[i]),n=pp.length,points=[...pp.map(p=>[p.x,low(p.x,p.y),p.y]),...pp.map(p=>[p.x,high(p.x,p.y),p.y])],fs=[];
  for(let i=1;i<n-1;i++)fs.push([0,i+1,i],[n,n+i,n+i+1]);
  for(let i=0;i<n;i++){const j=(i+1)%n;fs.push([i,j,j+n],[i,j+n,i+n]);}
  e.convex(o,points,oriented(points,fs));
 }
}
function cap(point,tangent,normal,type){
 const at=(u,v)=>[point[0]+u*tangent[0]+v*normal[0],point[1]+u*tangent[1]+v*normal[1]],ps=[at(0,8)];
 if(type==='male'){
  ps.push(at(0,3.5));const a=Math.PI-Math.asin(3.5/G.headRadius),n=30;
  for(let i=0;i<=n;i++){const t=a-2*a*i/n;ps.push(at(7+G.headRadius*Math.cos(t),G.headRadius*Math.sin(t)));}
  ps.push(at(0,-3.5));
 }else{
  ps.push(at(0,4));const a=Math.asin(4/G.socketRadius),n=32;
  for(let i=0;i<=n;i++){const t=a+(2*Math.PI-2*a)*i/n;ps.push(at(-7+G.socketRadius*Math.cos(t),G.socketRadius*Math.sin(t)));}
  ps.push(at(0,-4));
 }
 ps.push(at(0,-8));return ps;
}

function femaleEndRib(u0,u1,a,b){
 // Keep the transverse rib, subtracting only the original sampled socket
 // void. An untrimmed corner at |v|=5 overlaps even the nominal male head.
 // Work in inward/transverse coordinates; use cap's exact 32-segment edge.
 const side=a>0?1:-1,inner=a>0?a:-b,outer=a>0?b:-a;
 let cut=cap([0,0],[-1,0],[0,-1],'female').slice(1,-1).map(([u,v])=>[u,side*v]);
 for(const [axis,value,greater]of [[0,u0,true],[0,u1,false],[1,inner,true],[1,outer,false]]){
  const next=[];
  for(let i=0;i<cut.length;i++){
   const p=cut[i],q=cut[(i+1)%cut.length],pin=greater?p[axis]>=value:p[axis]<=value,qin=greater?q[axis]>=value:q[axis]<=value;
   if(pin)next.push(p);
   if(pin!==qin){const t=(value-p[axis])/(q[axis]-p[axis]);next.push(p.map((v,j)=>v+t*(q[j]-v)));}
  }cut=next;
 }
 const edge=cut.filter(([u,v])=>Math.abs(u-u1)>1e-9||Math.abs(v-inner)>1e-9).sort((p,q)=>p[0]-q[0]);
 return [[u0,inner],...edge,[u1,outer],[u0,outer]].map(([u,v])=>[u,side*v]);
}

export function makeTrack(e,id,def,pos,quat=q()){
 const color=def.plastic?'#c73225':'#cda96d',o=e.object(id,color,pos,quat),length=def.length;
 const n=def.arc?Math.ceil(Math.abs(def.sweep)/(Math.PI/48)):24;
 const P=t=>def.arc?[def.radius*Math.cos(def.start+def.sweep*t)-def.origin[0],def.radius*Math.sin(def.start+def.sweep*t)-def.origin[1]]:[length*(t-.5),0];
 const T=t=>def.arc?[-Math.sin(def.start+def.sweep*t),Math.cos(def.start+def.sweep*t)]:[1,0];
 const N=t=>{const v=T(t);return[-v[1],v[0]];};
 const height=t=>def.rise*smooth(clamp((t*length-G.connectorFlat)/(length-2*G.connectorFlat),0,1));
 const along=(x,z)=>{
  if(!def.arc)return clamp((x+length/2)/length,0,1);
  let a=Math.atan2(z+def.origin[1],x+def.origin[0]);while(a<def.start-.2)a+=2*Math.PI;while(a>def.start+2*Math.PI-.2)a-=2*Math.PI;
  return clamp((a-def.start)/def.sweep,0,1);
 };
 const h=(x,z)=>height(along(x,z));
 const point=(t,v)=>{const p=P(t),nn=N(t);return[p[0]+nn[0]*v,p[1]+nn[1]*v];};
 const bands=def.plastic?[[-18,-16,12],[-16,-8,9],[8,16,9],[16,20,12]]:[[-20,-16,12],[-16,-8,9],[8,16,9],[16,20,12]];
 for(const [a,b,top]of bands)for(let i=0;i<n;i++){
  const t0=i/n,t1=(i+1)/n,poly=[point(t0,a),point(t1,a),point(t1,b),point(t0,b)];
  prism(e,o,poly,(x,z)=>h(x,z)+(def.plastic?top-3:0),(x,z)=>h(x,z)+top);
 }
 const p0=P(0),p1=P(1),t0=T(0),t1=T(1),n0=N(0),n1=N(1);
 const holes=[];
 if(def.plastic){const c=P(.5),t=T(.5),nn=N(.5);holes.push([[-5,-5],[5,-5],[5,5],[-5,5]].map(([u,v])=>[c[0]+u*t[0]+v*nn[0],c[1]+u*t[1]+v*nn[1]]));}
 // The original socket and male head remain full-depth. Only the middle of
 // the moulded track is a thin plate. End transitions are declared estimates.
 const cuts=[0,16/length,...Array.from({length:n-1},(_,i)=>(i+1)/n).filter(t=>t>16/length&&t<1-16/length&&(!def.plastic||Math.abs(t-.5)>8/length)),1-16/length,1];
 for(let i=0;i<cuts.length-1;i++){
  const ta=cuts[i],tb=cuts[i+1],outline=[point(ta,8),point(tb,8)];
  if(i===cuts.length-2)outline.push(...cap(p1,t1,n1,'male').slice(1));else outline.push(point(tb,-8));
  outline.push(point(ta,-8));
  if(i===0)outline.push(...cap(p0,t0.map(x=>-x),n0.map(x=>-x),'female').slice(1,-1));
  const low=(x,z)=>h(x,z)+(def.plastic&&ta>0&&tb<1?9:0);
  prism(e,o,outline,low,(x,z)=>h(x,z)+12,ta<.5&&tb>.5?holes:[]);
 }
 if(def.plastic){
  for(let i=0;i<n;i++){
   const ta=i/n,tb=(i+1)/n;
   // The photographed outer guard is on the outside of the curved channel.
   prism(e,o,[point(ta,-20),point(tb,-20),point(tb,-18),point(ta,-18)],h,(x,z)=>h(x,z)+34);
   prism(e,o,[point(ta,18),point(tb,18),point(tb,20),point(ta,20)],h,(x,z)=>h(x,z)+9);
  }
  for(const t of [0,.25,.5,.75,1])for(const [a,b]of [[-20,-5],[5,20]]){
   const u0=t===0?0:t===1?-3:-1.5,u1=u0+3;
   const c=P(t),tt=T(t),nn=N(t),uv=t===0?femaleEndRib(u0,u1,a,b):[[u0,a],[u1,a],[u1,b],[u0,b]],poly=uv.map(([u,v])=>[c[0]+u*tt[0]+v*nn[0],c[1]+u*tt[1]+v*nn[1]]);
   prism(e,o,poly,h,(x,z)=>h(x,z)+9);
  }
 }
 o.kind='track';o.native={...def,length};o.path={P,T,N,height,along};
 o.ends=[{kind:'female',point:[p0[0],height(0),p0[1]],out:[-t0[0],0,-t0[1]],normal:[-n0[0],0,-n0[1]]},
  {kind:'male',point:[p1[0],height(1),p1[1]],out:[t1[0],0,t1[1]],normal:[n1[0],0,n1[1]]}];
 for(const c of o.colliders)c.setDensity((def.plastic?1050:650)/o.physicsScale**3);
 o.body.recomputeMassPropertiesFromColliders();return o;
}

const supportOutline=[[-26,-27],[26,-27],[26,27],[-26,27]],holes=[-18,18].flatMap(x=>[-23,23].map(y=>({x,y,r:3})));
export function pillar(e,id,pos){
 const o=e.object(id,'#626b6b',pos);e.perforated(o,supportOutline,holes,5,[0,2.5,0],q(90));
 for(const s of [-1,1])e.box(o,[3,40,16],[s*9,25,0]);
 for(const s of [-1,1])e.box(o,[2,39,3],[0,25,0],q(0,0,s*25));
 e.box(o,[52,5,54],[0,47.5,0]);
 for(const x of [-18,18])for(const z of [-23,23])e.cylinder(o,2.2,4,[x,52,z]);
 o.kind='pillar';return o;
}
export function saddle(e,id,pos,yaw){
 const o=e.object(id,'#c73225',pos,q(0,yaw));e.perforated(o,supportOutline,holes,4,[0,2,0],q(90));
 e.box(o,[18,18,12],[0,13,0]);e.box(o,[30,3,30],[0,23.5,0]);e.box(o,[8,13,8],[0,31.5,0]);o.kind='saddle';return o;
}
function wheelCollisionMesh(geometry){
 // Lathe render meshes repeat the seam and every vertex at each axis pole.
 // Use their actual surface, welded and with the zero-area pole faces removed.
 // Rapier's automatic hull of the repeated input produced a nonclosed surface
 // in the saved diagnostics; supplying this topology avoids that hull rebuild.
 const source=geometry.attributes.position,vertices=[],remap=[],keys=new Map();
 for(let i=0;i<source.count;i++){
  const p=[source.getX(i)*1000,source.getY(i)*1000,source.getZ(i)*1000],key=p.map(v=>Math.round(v*1e7)).join(',');
  if(!keys.has(key)){keys.set(key,vertices.length/3);vertices.push(...p);}
  remap.push(keys.get(key));
 }
 const sourceIndices=geometry.index.array,indices=[],edges=new Map();
 for(let i=0;i<sourceIndices.length;i+=3){
  let a=remap[sourceIndices[i]],b=remap[sourceIndices[i+1]],c=remap[sourceIndices[i+2]];
  if(a===b||b===c||c===a)continue;
  const point=j=>vec(...vertices.slice(3*j,3*j+3)),pa=point(a),normal=point(b).sub(pa).cross(point(c).sub(pa));
  if(normal.lengthSq()<1e-18)throw Error('Degenerate wheel surface triangle');
  if(normal.dot(pa)<0)[b,c]=[c,b];
  indices.push(a,b,c);
  for(const [x,y]of [[a,b],[b,c],[c,a]]){const key=[Math.min(x,y),Math.max(x,y)].join(',');if(!edges.has(key))edges.set(key,[]);edges.get(key).push(x<y?1:-1);}
 }
 if([...edges.values()].some(v=>v.length!==2||v[0]+v[1]!==0))throw Error('Wheel surface is not closed and consistently oriented');
 return RAPIER.ColliderDesc.convexMesh(Float32Array.from(vertices),Uint32Array.from(indices));
}
export function wagon(e,pos,quat=q()){
 const body=e.object('cargo-wagon','#a72820',pos,quat);
 e.box(body,[66,7,16],[0,6.5,0],q(),'#252323');e.box(body,[66,3,28],[0,13.5,0]);
 for(const z of [-13,13])e.box(body,[66,10,2],[0,20,z]);
 for(const x of [-32,32])e.box(body,[2,10,24],[x,20,0]);
 for(const x of [-36,36])e.cylinder(body,4,5,[x,5,0],q(0,0,90),'#464343');
 const wheels=[];
 for(const x of [-22,22])for(const z of [-12,12]){
  const p=vec(x,0,z).applyQuaternion(quat).add(vec(...pos));
  const w=e.object(`wagon-wheel-${x<0?'rear':'front'}-${z<0?'far':'near'}`,'#e5b422',p.toArray(),quat);
  const edge=.5,hh=G.wheelWidth/2,r=G.wheelRadius,profile=[new THREE.Vector2(0,-hh),new THREE.Vector2(r-edge,-hh)];
  for(let i=1;i<=2;i++){const a=-Math.PI/2+i*Math.PI/4;profile.push(new THREE.Vector2(r-edge+edge*Math.cos(a),-hh+edge+edge*Math.sin(a)));}
  profile.push(new THREE.Vector2(r,hh-edge));
  for(let i=1;i<=2;i++){const a=i*Math.PI/4;profile.push(new THREE.Vector2(r-edge+edge*Math.cos(a),hh-edge+edge*Math.sin(a)));}
  profile.push(new THREE.Vector2(0,hh));
  const geom=new THREE.LatheGeometry(profile,64),metric=geom.attributes.position;for(let i=0;i<metric.count;i++)metric.setXYZ(i,metric.getX(i)/1000,metric.getY(i)/1000,metric.getZ(i)/1000);
  geom.computeVertexNormals();
  e.attach(w,geom,wheelCollisionMesh(geom),[0,0,0],q(90));
  e.cylinder(w,3,6.5,[0,0,0],q(90),'#bfc1bb');
  w.body.setLinearDamping(0);w.body.setAngularDamping(.01);
  for(const c of w.colliders)c.setFriction(.4);
  const joint=e.world.createImpulseJoint(RAPIER.JointData.revolute(vec(x,0,z).multiplyScalar(e.physical(1)),vec(),vec(0,0,1)),body.body,w.body,true);
  joint.setContactsEnabled(false);
  for(const mesh of w.group.children)mesh.userData.piece=body.id;
  w.kind='wheel';w.axle=x<0?'rear':'front';w.side=z<0?'far':'near';wheels.push(w);
 }
 body.kind='wagon';body.body.setLinearDamping(0);body.body.setAngularDamping(0);return {body,wheels};
}
