import {vec,q,position,rotation,localOf,THREE,RAPIER} from './engine.js';
import layout from './yoshi-layout.js';

// One source-registered assembly. All dimensions were fixed before any ball trial.
export function receivingCourse(e){
 const routes=[layout.main,layout.shortcut],pivot=[263,75.98,-21],width=18,radius=7;
 function nearest(path,x,z){let best=null;
  for(let i=0;i<path.length-1;i++){
   const a=path[i],b=path[i+1],dx=b[0]-a[0],dz=b[2]-a[2],l2=dx*dx+dz*dz;
   const t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[2])*dz)/l2));
   const distance=Math.hypot(x-a[0]-t*dx,z-a[2]-t*dz),y=a[1]+t*(b[1]-a[1]);
   if(!best||distance<best.distance)best={distance,y,index:i,t};
  }return best;
 }
 function level(x,z){const a=nearest(routes[0],x,z),b=nearest(routes[1],x,z);return(a.distance<=b.distance?a:b).y;}
 const floor=e.object('green-yoshi-courses','#1b9d59',[0,0,0],q(),true);
 const outline=layout.floor_outline_xz.slice(0,-1),contour=outline.map(p=>new THREE.Vector2(...p));
 const tris=THREE.ShapeUtils.triangulateShape(contour,[]);
 // Finite convex triangular floor prisms form one continuous visible union;
 // no hidden rail is placed through the shared fork.
 for(const ids of tris){
  const a=ids.map(i=>outline[i]);
  // XZ counterclockwise order faces downward in world Y; use upward top normals.
  if((a[1][0]-a[0][0])*(a[2][1]-a[0][1])-(a[1][1]-a[0][1])*(a[2][0]-a[0][0])>0)[a[1],a[2]]=[a[2],a[1]];
  const points=[-1,1].flatMap(h=>a.map(([x,z])=>[x,level(x,z)+h,z]));
  const faces=[[0,2,1],[3,4,5],[0,1,4],[0,4,3],[1,2,5],[1,5,4],[2,0,3],[2,3,5]];
  e.convex(floor,points,faces);
 }
 const rims=e.object('green-yoshi-channel-rims','#1b9853',[0,0,0],q(),true);
 function beyondOpenEnd(x,z,path){
  const b=path.at(-1),a=path.at(-2),dx=b[0]-a[0],dz=b[2]-a[2];
  return Math.hypot(x-b[0],z-b[2])<10.05&&((x-b[0])*dx+(z-b[2])*dz)>=-.01;
 }
 const boundary=layout.rim_centerline_outline_xz;
 for(let i=0;i<boundary.length-1;i++){
  const a=boundary[i],b=boundary[i+1],mx=(a[0]+b[0])/2,mz=(a[1]+b[1])/2;
  // Open incoming connection and both downstream ends. Rounded floor endcaps
  // are finite exposed floor only; they are never made into closing walls.
  if(Math.abs(a[0]-237)<1e-6&&Math.abs(b[0]-237)<1e-6)continue;
  if(routes.some(path=>beyondOpenEnd(mx,mz,path)))continue;
  const dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz);if(length<1e-6)continue;
  const nx=-dz/length,nz=dx/length;
  const corners=[[a[0]+nx,a[1]+nz],[b[0]+nx,b[1]+nz],[b[0]-nx,b[1]-nz],[a[0]-nx,a[1]-nz]];
  const points=[0,7].flatMap(h=>corners.map(([x,z],j)=>[x,level(j===0||j===3?a[0]:b[0],j===0||j===3?a[1]:b[1])+1+h,z]));
  e.convex(rims,points,[[0,2,1],[0,3,2],[4,5,6],[4,6,7],[0,1,5],[0,5,4],[1,2,6],[1,6,5],[2,3,7],[2,7,6],[3,0,4],[3,4,7]]);
 }
 const yoshi=e.object('yoshi-splitter','#3ab75c',pivot);yoshi.body.setBodyType(RAPIER.RigidBodyType.KinematicPositionBased,true);
 const tongueCenter=[6,13.5,12*Math.sin(Math.PI/3)],tongueRotation=q(0,-60,0);
 e.box(yoshi,[16,9,2],tongueCenter,tongueRotation); // radial4..20; underside9 above pivot
 e.cylinder(yoshi,4,20,[0,10,0]);
 e.cylinder(yoshi,10,2,[0,21,0]);
 e.sphere(yoshi,6,[0,28,0],'#75cf64');
 const mount=e.object('yoshi-native-pedestal','#1b9853',[pivot[0],pivot[1]-8,pivot[2]],q(),true);e.cylinder(mount,6,16);
 const luigi=e.object('later-luigi-pipe','#248b4c',[255,84.98,-76],q(),true);e.ring(luigi,9,12,24,[0,0,0],q(90,0,0));
 const branches=[{id:'luigi-receiving-channel',index:0},{id:'shortcut-receiving-channel',index:1}];
 function clearsSelector(ball){
  const p=localOf(yoshi,position(ball));
  const v=p.clone().sub(vec(...tongueCenter)).applyQuaternion(tongueRotation.clone().invert());
  const boxDistance=Math.hypot(Math.max(0,Math.abs(v.x)-8),Math.max(0,Math.abs(v.y)-4.5),Math.max(0,Math.abs(v.z)-1));
  const cylinderDistance=(r,low,high)=>Math.hypot(Math.max(0,Math.hypot(p.x,p.z)-r),Math.max(0,low-p.y,p.y-high));
  return boxDistance>=radius-.05&&cylinderDistance(4,0,20)>=radius-.05&&cylinderDistance(10,20,22)>=radius-.05;
 }
 const receivingSupport=branches.map(()=>false);
 function contactEvidence(branch,ball){
  const absent={nearContact:false,bearingImpulse:false};
  if(Object.values(e.hands).some(hand=>hand?.id===ball.id))return absent;
  const p=position(ball);
  if(branch.index===0?p.z+radius>-7:p.z-radius<15)return absent;
  const near=nearest(routes[branch.index],p.x,p.z);
  // Envelope includes the finite physical rims and a supported sphere's natural
  // overhang. Actual upward bearing below is still required; projection alone fails.
  if(near.distance>width/2+2+radius||!clearsSelector(ball))return absent;
  const evidence={nearContact:false,bearingImpulse:false};
  for(const o of[floor,rims])for(const ca of o.colliders)e.world.contactPair(ca,ball.colliders[0],(m,flipped)=>{
   if(m.normal().y*(flipped?-1:1)<.5)return;
   let impulse=0;for(let i=0;i<m.numContacts();i++)impulse+=m.contactImpulse(i);
   for(let i=0;i<m.numSolverContacts();i++)if(m.solverContactDist(i)<e.physical(.05)&&m.solverContactPoint(i).y<ball.body.worldCom().y){
    evidence.nearContact=true;if(impulse>0)evidence.bearingImpulse=true;
   }
  });return evidence;
 }
 function updateReceivingSupport(ball){
  // An upward bearing impulse establishes support. While the whole ball remains
  // received, the same actual near-contact relationship can carry it across a
  // zero-impulse solver sample. Any contact/spatial break clears it immediately;
  // no grace timer, accumulated disconnected visits, or remembered route success.
  for(const branch of branches){const evidence=contactEvidence(branch,ball);
   receivingSupport[branch.index]=evidence.nearContact&&(evidence.bearingImpulse||receivingSupport[branch.index]);
  }
 }
 const supportsBranch=branch=>receivingSupport[branch.index];
 return {yoshi,branches,supportsBranch,updateReceivingSupport,courses:{floor,rims,routes,pivot,clearsSelector}};
}
