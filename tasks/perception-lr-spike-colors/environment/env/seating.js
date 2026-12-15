import {THREE,vec,position,rotation} from './engine.js';
import {convexAuditGeometry,transformedAuditGeometry,convexPenetration} from './collision-audit.js';

// Only collision geometry and real support determine seating. No ideal-pose
// radius or angle threshold: the actual stem must cross this aperture and the
// collar must be carried by its physical rim.
export function seating(e,body,openings,pieces,shells){
 const shaftGeometry=new THREE.CylinderGeometry(.007,.007,.032,64);
 shaftGeometry.translate(0,.016,0);
 const shaft=convexAuditGeometry(shaftGeometry,1000);shaftGeometry.dispose();
 const collarGeometry=new THREE.CylinderGeometry(.011,.011,.003,64);
 collarGeometry.translate(0,.0335,0);
 const collar=convexAuditGeometry(collarGeometry,1000);collarGeometry.dispose();
 const solid=shells.map(h=>transformedAuditGeometry(h.collider,convexAuditGeometry(h.geometry,1000)));
 const cache=new WeakMap();
 function crossing(p,v,ring){
  const center=ring.reduce((a,b)=>a.add(b),vec()).multiplyScalar(1/ring.length);
  const ray=new THREE.Ray(p,v),hit=vec();
  let t=Infinity;
  for(let j=0;j<ring.length;j++)if(ray.intersectTriangle(center,ring[j],ring[(j+1)%ring.length],false,hit))
   t=Math.min(t,hit.clone().sub(p).dot(v));
  return t;
 }
 function collarSupport(o){
  const com=o.body.worldCom();
  // The second cylinder is the visible 32–35 mm shoulder. Its exact same
  // three existing colliders (side + flat caps) must contact the shell.
  for(const c of o.colliders.slice(3,6)){
   const pairs=[];e.world.contactPairsWith(c,b=>{if(body.colliders.some(x=>x.handle===b.handle))pairs.push(b);});
   for(const b of pairs){let supported=false;e.world.contactPair(b,c,(m,flipped)=>{
    if(m.normal().y*(flipped?-1:1)<=0)return;
    for(let j=0;j<m.numSolverContacts();j++)if(m.solverContactDist(j)<=e.physical(.05)&&m.solverContactPoint(j).y<com.y)supported=true;
   });if(supported)return true;}
  }return false;
 }
 function geometry(o,i){
  const p=position(o),r=rotation(o),key=[...p.toArray(),...r.toArray()].join(',');
  const old=cache.get(o);if(old?.key===key)return old.value;
  // The 32 mm stem must pass the inner rim. The curved outer rim may
  // intersect the 3 mm collar when a legal seated quill is tilted; the whole
  // stem AND collar are independently checked against every real shell solid.
  const a=openings[i],v=vec(0,1,0).applyQuaternion(r),inside=crossing(p,v,a.inner),outside=crossing(p,v,a.outer);
  let value=false,depth=0,shaftDepth=0,collarDepth=0;
  if(v.dot(a.normal)>0&&inside>=0&&inside<32&&outside>inside&&outside<=35){
   const transform={rotation:()=>r,translation:()=>p};
   const rod=transformedAuditGeometry(transform,shaft),shoulder=transformedAuditGeometry(transform,collar);
   for(const s of solid){
    if(rod.box.intersectsBox(s.box))shaftDepth=Math.max(shaftDepth,convexPenetration(rod,s));
    if(shoulder.box.intersectsBox(s.box))collarDepth=Math.max(collarDepth,convexPenetration(shoulder,s));
   }
   depth=Math.max(shaftDepth,collarDepth);
   // Contact tolerance is calibrated on independent legal rim contacts,
   // not on a model's final pose (see the source note and calibration).
   value=depth<=.2;
  }
  cache.set(o,{key,value,inside,outside,depth,shaftDepth,collarDepth});return value;
 }
 return {fits:(o,i)=>geometry(o,i)&&collarSupport(o),detail:o=>cache.get(o)};
}
