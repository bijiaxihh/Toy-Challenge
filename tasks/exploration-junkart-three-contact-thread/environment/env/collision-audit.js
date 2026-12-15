// Independent convex-polyhedron SAT audit. Rapier's generic contactCollider
// query can return spurious deep EPA contacts for thin prisms, even when the
// actual vertices are above the table. Confirm suspicious contacts geometrically.
import * as THREE from 'three';

const vector=()=>new THREE.Vector3();
function addDirection(list, direction){
  if(direction.lengthSq()<1e-16)return;
  direction.normalize();
  if(!list.some(n=>Math.abs(n.dot(direction))>1-1e-7))list.push(direction);
}

export function convexAuditGeometry(geometry, scale){
  const position=geometry.attributes.position, vertices=[], lookup=new Map(), remap=[];
  for(let i=0;i<position.count;i++){
    const p=vector().fromBufferAttribute(position,i).multiplyScalar(scale);
    const key=[p.x,p.y,p.z].map(x=>x.toFixed(7)).join(',');
    if(!lookup.has(key)){lookup.set(key,vertices.length);vertices.push(p);}
    remap.push(lookup.get(key));
  }
  const indices=geometry.index?.array??Array.from({length:position.count},(_,i)=>i);
  const normals=[],edges=[],adjacent=new Map();
  for(let i=0;i<indices.length;i+=3){
    const [a,b,c]=[indices[i],indices[i+1],indices[i+2]].map(j=>vertices[remap[j]]);
    const ab=b.clone().sub(a),ac=c.clone().sub(a);
    const normal=ab.clone().cross(ac).normalize();
    addDirection(normals,ab.clone().cross(ac));
    const ids=[indices[i],indices[i+1],indices[i+2]].map(j=>remap[j]);
    for(let k=0;k<3;k++){
      const x=ids[k],y=ids[(k+1)%3],key=[Math.min(x,y),Math.max(x,y)].join(',');
      if(!adjacent.has(key))adjacent.set(key,{a:x,b:y,normals:[]});
      adjacent.get(key).normals.push(normal.clone());
    }
    for(const edge of [ab,ac,c.clone().sub(b)])addDirection(edges,edge);
  }
  // A triangulation diagonal inside a coplanar convex face is not a solid
  // edge. Keep every boundary/non-manifold/crease direction, and retain the
  // original direction representatives and order for the remaining axes.
  const featureDirections=[];
  for(const edge of adjacent.values()){
    const ns=edge.normals;
    if(ns.length===2&&Math.abs(ns[0].dot(ns[1]))>1-1e-12)continue;
    addDirection(featureDirections,vertices[edge.b].clone().sub(vertices[edge.a]));
  }
  const reduced=edges.filter(n=>featureDirections.some(v=>Math.abs(n.dot(v))>1-1e-7));
  return {vertices,normals,edges:reduced};
}

// Colliders may appear in several suspicious pairs at an unchanged pose.
// This cache is invalidated by exact pose values, not by an assumed interval.
const transformedCache=new WeakMap();
export function transformedAuditGeometry(collider, geometry){
  const r=collider.rotation(),p=collider.translation(),key=[r.x,r.y,r.z,r.w,p.x,p.y,p.z];
  const cached=transformedCache.get(geometry);
  if(cached&&cached.key.every((x,i)=>x===key[i]))return cached.value;
  const rotation=new THREE.Quaternion().copy(collider.rotation()),position=collider.translation();
  const vertices=geometry.vertices.map(p=>p.clone().applyQuaternion(rotation).add(position));
  const value={vertices,box:new THREE.Box3().setFromPoints(vertices),
    normals:geometry.normals.map(n=>n.clone().applyQuaternion(rotation)),
    edges:geometry.edges.map(n=>n.clone().applyQuaternion(rotation))};
  transformedCache.set(geometry,{key,value});return value;
}

export function convexPenetration(a,b){
  if(!a.box.intersectsBox(b.box))return 0;
  let depth=Infinity;
  function project(axis){
    let amin=Infinity,amax=-Infinity,bmin=Infinity,bmax=-Infinity;
    for(const p of a.vertices){const d=p.dot(axis);amin=Math.min(amin,d);amax=Math.max(amax,d);}
    for(const p of b.vertices){const d=p.dot(axis);bmin=Math.min(bmin,d);bmax=Math.max(bmax,d);}
    depth=Math.min(depth,amax-bmin,bmax-amin);
    return depth>0;
  }
  for(const normal of [...a.normals,...b.normals])if(!project(normal))return 0;
  for(const u of a.edges)for(const v of b.edges){
    const axis=u.clone().cross(v);if(axis.lengthSq()<1e-14)continue;
    if(!project(axis.normalize()))return 0;
  }
  return Math.max(0,depth);
}
