import{engine,vec,q,position,axis,localOf}from'./engine.js';import{addFrame,BAR}from'./frame-geometry.js';import{config}from'./config.js';
export default{id:config.id,canvas:[960,720],async create({canvas,seed}){
 const e=await engine(canvas,{physicsScale:1000,contactFrequency:800,solverIterations:48,physicsStep:1/1920,softCcdPrediction:5,maxPenetrationMm:.7,translation:100,rotation:120,moveTime:.65,catchup:.5,releaseTime:.5,stableTime:1,normalizedPick:true,handForce:5,handTorque:.03,density:600,friction:.5,tableX:650,tableZ:550,cameraTarget:[0,55,0],distance:620,elevation:36,azimuth:18,pickable:config.sizes.map((_,i)=>'frame'+i)});
 const colors=['#1697bd','#a1bd37','#91437f','#f3c443','#df7859'],starts=[[-170,-85,17],[170,85,-20],[-150,135,-14],[150,135,20],[0,190,-24]],geometries=[];
 const frames=config.sizes.map((outer,i)=>{const[x,z,yaw]=starts[i],o=e.object('frame'+i,colors[i],[x,outer/2+.08,z],q(0,yaw+(seed%5-2),0));o.size={outer,depth:outer===90?9:outer===70?20:25};o.geometry=addFrame(e,o,o.size);geometries.push(o.geometry);return o;});
 const support=(a,b)=>a.colliders.some(c=>b.colliders.some(d=>{
  const p=c.contactCollider(d,e.physical(.03));
  if(!p||p.distance<e.physical(-.08)||p.distance>e.physical(.03))return false;
  if(p.normal1.y>.5)return true;
  // Coplanar GJK witnesses can have a degenerate normal. The current solver
  // manifold supplies its actual support direction; the fresh shape-distance
  // gate above prevents an old separated manifold from creating support.
  let supported=false;e.world.contactPair(c,d,(m,flipped)=>{
   if(m.normal().y*(flipped?-1:1)<=.5)return;
   for(let i=0;i<m.numSolverContacts();i++){const distance=m.solverContactDist(i);if(distance>=e.physical(-.08)&&distance<=e.physical(.03))supported=true;}
  });return supported;
 })),upright=o=>Math.abs(axis(o,vec(0,0,1)).y)<.15;
 function clip(poly,z,above){const out=[];for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],ia=above?a.z>=z:a.z<=z,ib=above?b.z>=z:b.z<=z;if(ia)out.push(a);if(ia!==ib){const t=(z-a.z)/(b.z-a.z);out.push(a.clone().lerp(b,t));}}return out;}
 function through(a,b){const g=b.geometry.getAttribute('position'),ps=[];for(let i=0;i<g.count;i++){const v=vec(g.getX(i)*1000,g.getY(i)*1000,g.getZ(i)*1000);ps.push(localOf(a,position(b).add(axis(b,v))));}
 const depth=a.size.depth/2,h=a.size.outer/2-BAR,r=2,tol=.25;
 if(Math.min(...ps.map(v=>v.z))>=-depth-.02||Math.max(...ps.map(v=>v.z))<=depth+.02)return false;
 let cuts=0;for(let i=0;i<ps.length;i+=3){const poly=clip(clip(ps.slice(i,i+3),-depth,true),depth,false);if(poly.length<3)continue;cuts++;for(const v of poly){const ax=Math.abs(v.x),ay=Math.abs(v.y),dx=Math.max(0,ax-h+r),dy=Math.max(0,ay-h+r);if(ax>h+tol||ay>h+tol||dx*dx+dy*dy>(r+tol)**2)return false;}}
 return cuts>0&&support(a,b);
 }
 const gates=frames.filter(o=>o.size.outer===90),links=frames.filter(o=>o.size.outer===70),key=frames.find(o=>o.size.outer===50);
 function relations(){return{upright:frames.every(upright),ground:gates.every(o=>support(e.table,o)),allGateCrossings:links.every(m=>gates.every(l=>through(l,m))),...(key?{keyCrossings:links.every(m=>through(m,key))}:{})};}
 e.goal=()=>e.empty()&&Object.values(relations()).every(Boolean)&&e.quiet(frames,2,.08);e.diagnostics=()=>({seed,relations:relations(),sizes:frames.map(o=>o.size)});e.publicText=()=>e.empty()?'Hands empty. Complete all physical frame crossings and let go.':'A wooden frame is held.';e.simulate(.6);const old=e.interface.destroy;e.interface.destroy=()=>{geometries.forEach(g=>g.dispose());old();};return e.interface;
}};
