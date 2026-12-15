import {THREE,RAPIER,vec,q} from './engine.js';
const data=await (await fetch(new URL('./chain-geometry.json',import.meta.url))).json();
export const reconstruction=data;
export function link(e,o,id){
 const shape=data.links[id];
 e.perforated(o,shape.base,[],shape.baseDepth);
 for(const poly of shape.raised)e.perforated(o,poly,[],shape.raisedDepth,[0,0,shape.raisedZ]);
 const sourceVertices=[];
 for(const [poly,depth,offset] of [[shape.base,shape.baseDepth,0],...shape.raised.map(p=>[p,shape.raisedDepth,shape.raisedZ])])
  for(const z of [-depth/2,depth/2])for(const [x,y]of poly)sourceVertices.push([x,y,z+offset]);
 o.sourceVertices=sourceVertices;
 o.envelope=RAPIER.ColliderDesc.convexHull(new Float32Array(sourceVertices.flat())).shape;
 // Native dot identifiers: visible surface marks, not extra collision solids.
 const marks={1:[[0,0]],2:[[-2.3,2.3],[2.3,-2.3]],3:[[-2.4,2.4],[2.4,2.4],[0,-2.4]]};
 for(const [x,y]of marks[id]){
  const geometry=new THREE.CircleGeometry(.0008,20),material=new THREE.MeshStandardMaterial({color:'#101314',side:THREE.DoubleSide});
  const mesh=new THREE.Mesh(geometry,material);mesh.position.set(x/1000,(-16+y)/1000,6.77/1000);mesh.userData.piece=o.id;o.group.add(mesh);
  // Duplicated surface identification, explicitly a display approximation.
  const back=mesh.clone();back.position.z=-1.27/1000;o.group.add(back);
 }
 return o;
}
export function separatingGap(a,b){
 // A positive distance between the complete convex envelopes is a separating
 // plane for every point of the finite solids, in any orientation. No sampled
 // axes, author target orientation or endpoint-only clearance is used.
 const contact=a.envelope.contactShape(a.body.translation(),a.body.rotation(),
  b.envelope,b.body.translation(),b.body.rotation(),10000);
 return contact?.distance??10000;
}
