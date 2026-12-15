// Independent convex-polyhedron SAT audit. Rapier's generic contactCollider
// query can return spurious deep EPA contacts for thin prisms, even when the
// actual vertices are above the table. Confirm suspicious contacts geometrically.
import * as THREE from 'three';

const vector=()=>new THREE.Vector3();

// Exact curved geometry. Render meshes are inscribed approximations and can
// miss small sphere/capsule overlaps as well as make their SAT audit very slow.
// This reads the existing collider dimensions/poses and changes no physics.
export function sphereCapsulePenetration(sphere,capsule){
  const center=vector().copy(sphere.translation());
  const origin=vector().copy(capsule.translation());
  const axis=vector().set(0,1,0).applyQuaternion(new THREE.Quaternion().copy(capsule.rotation()).normalize());
  const relative=center.sub(origin),half=capsule.halfHeight();
  const along=Math.max(-half,Math.min(half,relative.dot(axis)));
  const distance=relative.addScaledVector(axis,-along).length();
  return Math.max(0,sphere.radius()+capsule.radius()-distance);
}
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
  const normals=[],edges=[];
  for(let i=0;i<indices.length;i+=3){
    const [a,b,c]=[indices[i],indices[i+1],indices[i+2]].map(j=>vertices[remap[j]]);
    const ab=b.clone().sub(a),ac=c.clone().sub(a);
    addDirection(normals,ab.clone().cross(ac));
    for(const edge of [ab,ac,c.clone().sub(b)])addDirection(edges,edge);
  }
  return {vertices,normals,edges};
}

export function transformedAuditGeometry(collider, geometry){
  const rotation=new THREE.Quaternion().copy(collider.rotation()),position=collider.translation();
  const vertices=geometry.vertices.map(p=>p.clone().applyQuaternion(rotation).add(position));
  return {vertices,box:new THREE.Box3().setFromPoints(vertices),
    normals:geometry.normals.map(n=>n.clone().applyQuaternion(rotation)),
    edges:geometry.edges.map(n=>n.clone().applyQuaternion(rotation))};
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
