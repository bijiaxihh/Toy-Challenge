import {RAPIER,vec,position,rotation,axis} from './engine.js';

export function assembly(e,body,pieces){
 const [collar,head]=pieces;
 const local=(o,p)=>vec().copy(p).sub(o.body.translation()).applyQuaternion(rotation(o).invert()).multiplyScalar(1/e.physical(1));
 const sign=o=>axis(o,vec(0,1,0)).y>=0?1:-1;
 // Generic cylinders use a 0.2 mm analytic cap plus an overlapping central
 // convex shell. Both are the same physical end, not a target-pose tolerance.
 const atEnd=(y,end)=>Math.abs(y-end)<=.21;
 function fits(o,i){
  const lower=i?pieces[i-1]:body;
  if(i>0&&axis(o,vec(0,1,0)).y<=0)return false;
  const upperEnd=i===0?-sign(collar)*6.5:o.bottom;
  const lowerEnd=i===0?body.top:i===1?sign(collar)*6.5:head.top;
  const com=o.body.worldCom();
  for(const a of lower.colliders)for(const b of o.colliders){
   let valid=false;
   e.world.contactPair(a,b,(m,flipped)=>{
    const normal=vec().copy(m.normal()).multiplyScalar(flipped?-1:1);
    if(normal.y<=0)return;
    for(let k=0;k<m.numSolverContacts();k++){
     const d=m.solverContactDist(k),p=vec().copy(m.solverContactPoint(k));
     if(d>e.physical(.05)||p.y>=com.y)continue;
     // Recover each actual surface witness from the contact midpoint and
     // signed gap, including normal numerical penetration under load.
     const aPoint=local(lower,p.clone().addScaledVector(normal,-d/2));
     const bPoint=local(o,p.clone().addScaledVector(normal,d/2));
     if(atEnd(aPoint.y,lowerEnd)&&atEnd(bPoint.y,upperEnd))valid=true;
    }
   });if(valid)return true;
  }return false;
 }
 const c=e.config,az=c.azimuth*Math.PI/180,el=c.elevation*Math.PI/180,t=vec(...c.cameraTarget);
 const eye=vec(t.x+c.distance*Math.cos(el)*Math.sin(az),t.y+c.distance*Math.sin(el),t.z+c.distance*Math.cos(el)*Math.cos(az)).multiplyScalar(e.physical(1));
 // Existing pupil and mouth locations on the native face texture. Visibility
 // is checked from the documented starting camera, regardless of later looks.
 const facePoints=[[81,64],[175,64],[128,164]].map(([x,y])=>{
  const theta=-.9+1.8*x/256;return vec(25.2*Math.sin(theta),20-40*y/192,25.2*Math.cos(theta));
 });
 function faceVisible(){
  if(axis(head,vec(0,1,0)).y<=0)return false;
  return facePoints.every(local=>{
   const p=local.clone().applyQuaternion(rotation(head)).add(position(head)).multiplyScalar(e.physical(1));
   const d=p.sub(eye),length=d.length();
   return !e.world.castRay(new RAPIER.Ray(eye,d.normalize()),length-e.physical(.01),true);
  });
 }
 return {fits,faceVisible};
}
