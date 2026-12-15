import {engine,vec,q,position,rotation,axis,localOf} from './engine.js';
import {circle,regular,offset,plate,hull,cap,inside,boundaryInside,section} from './geometry.js';
const ID='spatial-align-goki-bottom-pairs';
const cross=[[-9,-28],[9,-28],[9,-9],[28,-9],[28,9],[9,9],[9,28],[-9,28],[-9,9],[-28,9],[-28,-9],[-9,-9]];
const shapes=[cross,circle(25),regular(5,25),Array.from({length:10},(_,i)=>{const r=i%2?14:25,a=Math.PI/2+i*Math.PI/5;return[r*Math.cos(a),r*Math.sin(a)];}),[[-16,-16],[16,-16],[16,16],[-16,16]],regular(3,22)];
const colors=['#174e8d','#008fc3','#20abd0','#a6bd22','#f1c816','#ed921d'];
const levels=[-8,-7.65,...Array.from({length:31},(_,i)=>-7.5+i*.5),7.65,8];

export default {id:ID,canvas:[960,720],async create({canvas,seed}){
 const ids=['base',...shapes.flatMap((_,i)=>['core'+i,'ring'+i]),'cap'];
 const e=await engine(canvas,{physicsScale:1000,physicsStep:1/1920,solverIterations:48,contactFrequency:120,softCcdPrediction:5,maxPenetrationMm:.7,auditInterval:1/30,
  translation:100,rotation:90,moveTime:1,catchup:.4,releaseTime:.5,stableTime:.8,normalizedPick:true,handForce:8,handTorque:.04,handFrequency:45,density:600,friction:.45,
  tableX:1000,tableZ:700,cameraTarget:[0,45,0],distance:950,elevation:48,azimuth:8,pickable:ids});
 const base=e.object('base','#d9bb8c',[0,5.04,0]);e.cylinder(base,45,10);base.depth=10;base.faceOutline=circle(45*Math.cos(Math.PI/64),64);base.faceHoles=[];
 const rodLevels=[{y:5,r:6},{y:113,r:6}];for(let j=1;j<=8;j++){const a=j*Math.PI/16;rodLevels.push({y:113+6*Math.sin(a),r:6*Math.cos(a)});}
 const rod=hull(e,base,rodLevels.flatMap(l=>circle(l.r,32).map(([x,z])=>[x,l.y,z])));
 const cores=[],rings=[];
 for(let i=0;i<6;i++){
  const x=-315+(i-2)*210,corePosition=i<2?[i===0?-315:105,8.04,150]:[x,8.04,-75],ringPosition=i<2?[i===0?-105:315,8.04,150]:[x,8.04,-225];
  const c=e.object('core'+i,colors[i],corePosition,q(0,17+i*13,0));plate(e,c,shapes[i],[circle(7.2,24)]);cores.push(c);
  const r=e.object('ring'+i,colors[i],ringPosition,q(0,-23-i*11,0));plate(e,r,circle(42-i*2),[offset(shapes[i],1)]);rings.push(r);
 }
 const lid=e.object('cap','#d82d31',[0,8.04,270],q(0,23,0));cap(e,lid);

 function transformed(solid,from,to){const rel=rotation(to).invert().multiply(rotation(from)),shift=localOf(to,position(from));return solid.vertices.map(p=>vec(...p).applyQuaternion(rel).add(shift).toArray());}
 function apertureAt(o,y){return offset(o.holes[0],Math.max(0,Math.abs(y)-(o.depth/2-o.bevel)));}
 function rodFit(core){
  const points=transformed(rod,base,core),ys=points.map(p=>p[1]);
  if(Math.min(...ys)>-8+.03||Math.max(...ys)<8-.03)return false;
  // Contact integration permits a few hundredths of a millimetre of seating
  // overlap. A bottom face microscopically below the rod/base join is still
  // penetrated by the rod, not an unengaged centre. Only this finite endpoint
  // sample is inset; the complete shaft aperture and all other depths remain.
  return levels.every(y=>{const at=Math.max(Math.min(...ys)+.03,Math.min(y,Math.max(...ys)-.03)),ps=section(points,rod.edges,at);return ps.length>=3&&boundaryInside(apertureAt(core,y),ps);});
 }
 function paired(core,ring){
  const sign=axis(core,vec(0,1,0)).dot(axis(ring,vec(0,1,0)))>=0?1:-1;
  let faceError=0;
  for(const y of [-8,8])for(const [x,z] of core.faceOutline){const p=localOf(ring,position(core).add(axis(core,vec(x,y,-z))));faceError=Math.max(faceError,Math.abs(p.y-sign*y));}
  if(faceError>1.2)return {complete:false,faceError,reason:'not-one-flat-layer'};
  const solids=core.solids.map(s=>({points:transformed(s,core,ring),edges:s.edges}));
  // Cross-sections use the actual convex solids throughout the16mm ring, with
  // additional samples at both chamfer transitions. Boundary segments, not just
  // vertices, must remain inside the nonconvex cross aperture.
  for(const y of levels){const opening=apertureAt(ring,y);for(const s of solids){const ps=section(s.points,s.edges,y);if(ps.length>=3&&!boundaryInside(opening,ps))return {complete:false,faceError,reason:'core-on-ring-material'};}}
  // A whole core outside the ring cannot qualify through empty section lists.
  const center=localOf(ring,position(core));if(!inside(ring.holes[0],[center.x,-center.z]))return {complete:false,faceError,reason:'outside-aperture'};
  return {complete:true,faceError,reason:'paired'};
 }
 function woodFaceAt(o,p){const xy=[p.x,-p.z];return inside(o.faceOutline,xy)&&!o.faceHoles.some(h=>inside(h,xy,-.001));}
 function faceSeating(upper,lowers){
  const reference=axis(base,vec(0,1,0)),sign=axis(upper,vec(0,1,0)).dot(reference)>=0?1:-1,gaps=[];
  for(const [x,z] of upper.faceSamples){const world=position(upper).add(axis(upper,vec(x,-upper.depth/2*sign,-z))),found=[];
   for(const lower of lowers){const p=localOf(lower,world),ls=axis(lower,vec(0,1,0)).dot(reference)>=0?1:-1;if(woodFaceAt(lower,p))found.push(ls*p.y-lower.depth/2);}
   if(found.length)gaps.push(found.sort((a,b)=>Math.abs(a)-Math.abs(b))[0]);
  }
  return {complete:gaps.length>=3&&Math.max(...gaps)<=1.6,count:gaps.length,min:gaps.length?Math.min(...gaps):null,max:gaps.length?Math.max(...gaps):null};
 }
 function supported(){const reached=new Set([e.table]),remaining=new Set([base,...cores,...rings,lid]);for(let changed=true;changed;){changed=false;for(const o of [...remaining])if([...reached].some(p=>e.supports(p,o))){reached.add(o);remaining.delete(o);changed=true;}}return [base,cores[0],rings[0],cores[1],rings[1]].every(o=>reached.has(o));}
 function relations(){
  const bore=cores.slice(0,2).map(rodFit),pairs=cores.slice(0,2).map((c,i)=>paired(c,rings[i]));
  const seating=[faceSeating(cores[0],[base]),faceSeating(rings[0],[base]),faceSeating(cores[1],[cores[0],rings[0]]),faceSeating(rings[1],[cores[0],rings[0]])];
  const layerContacts=[[cores[0],rings[0]].some(o=>e.supports(base,o)),[cores[1],rings[1]].some(o=>[cores[0],rings[0]].some(p=>e.supports(p,o)))];
  return {rodThroughCores:bore,pairs,seating,layerContacts,tableReachableSupport:supported()};
 }
 let last=-Infinity,cached=false,lastRelations=null;
 e.goal=()=>{if(!e.empty()){last=-Infinity;return false;}const now=e.interface.time();if(now-last<1/60-1e-10)return cached;last=now;const r=relations();lastRelations=r;cached=r.rodThroughCores.every(Boolean)&&r.pairs.every(p=>p.complete)&&r.seating.every(p=>p.complete)&&r.layerContacts.every(Boolean)&&r.tableReachableSupport;return cached;};
 e.diagnostics=()=>({seed,relations:relations(),lastSampledRelations:lastRelations});
 e.publicText=()=>e.empty()?'Hands empty. Build the dark-blue cross pair, then the blue circular pair.':'A wooden piece is held. Other pieces move with it only through real contact.';
 e.simulate(.5);return e.interface;
}};
