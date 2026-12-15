import {BODY_PARTS,FROG_PARTS,rotate} from './geometry.js';

// Guard caps come from independent isolated-body calibration and four-body
// validation. The floor guard is recalibrated for the faster rotating load;
// the existing wall guard still covers the independent validation.
// Actual allowance is NOT this cap: it is a matching lobe/face contact's own
// penetration plus the solver's allowed linear error. See sources/contact-precision.md.
export const CONTACT_CAPS=Object.freeze({rim:.0038356317043304445,floor:.0034108688813272556});
const dot=(a,b)=>a.x*b.x+a.y*b.y+a.z*b.z;
const floor=BODY_PARTS.find(p=>p.id==='bowl-floor');
const walls=BODY_PARTS.filter(p=>p.id.startsWith('rim-'));
const top=Math.min(...walls.map(p=>p.position.y+p.size[1]/2));
const bottom=floor.position.y+floor.height/2;
const sum=(a,b)=>({x:a.x+b.x,y:a.y+b.y,z:a.z+b.z});

// Exact support of the same cylindrical lobes used by the collision engine.
export function lobeSupport(part,position,rotation,n){
 // Normalize the f32 rigid-body quaternion and form support in local axes;
 // subtracting nearly parallel world vectors magnifies roundoff for a flat fly.
 const qlength=Math.hypot(rotation.x,rotation.y,rotation.z,rotation.w);
 const q=Object.fromEntries(Object.entries(rotation).map(([k,v])=>[k,v/qlength]));
 const local=rotate(n,{x:-q.x,y:-q.y,z:-q.z,w:q.w});
 const radius=Math.hypot(local.x,local.z);
 const point=sum(position,rotate({x:part.position.x+(radius>1e-12?part.radius*local.x/radius:0),y:part.position.y+(local.y>=0?1:-1)*part.height/2,z:part.position.z+(radius>1e-12?part.radius*local.z/radius:0)},q));
 return{value:dot(point,n),point};
}

// Exact signed contact with the finite, horizontal top of the bowl cylinder.
// The caller must establish this exact pair in the narrowphase. This avoids nearly-flat
// cylinder GJK witnesses selecting a different normal close to zero distance.
export function floorTopContact(part,position,rotation,floorLift){
 const lower=lobeSupport(part,position,rotation,{x:0,y:-1,z:0});
 if(Math.hypot(lower.point.x-floor.position.x,lower.point.z-floor.position.z)>floor.radius)return null;
 return{distance:-lower.value-bottom-floorLift,normal:{x:0,y:1,z:0}};
}

// Contacts are local to one exact fly collider and one exact bowl collider.
// normal is the constraint normal toward the fly, in world coordinates.
// A live solver contact may need zero impulse this tick; it still has geometry.
export function containsFly({position,rotation,yaw,contacts=[],linearError}){
 const failures=[],compensated=[];
 function permit(part,face,excess,outward,cap,point,onFace){
  if(excess<=linearError)return true;
  // Near-flat cylinders can retain a spurious separated manifold normal and
  // omit solver points despite actual floor overlap. An exact finite-floor
  // intersection on that same narrowphase pair is also geometric evidence.
  // It does not supply force support: the independent impulse graph does.
  const eligible=contacts.filter(c=>c.lobe===part.id&&c.face===face&&(c.solverContacts>0||(face==='bowl-floor'&&c.finiteFloorContact===true&&c.contactPoints>0))&&c.distance<0&&dot(c.normal,outward)<-.99);
  const contact=eligible.find(c=>-c.distance<=cap&&excess<=-c.distance+linearError&&onFace(point));
  if(contact){compensated.push({lobe:part.id,face,excess,penetration:-contact.distance,cap});return true;}
  failures.push({lobe:part.id,face,excess,cap,matchedPenetrations:eligible.map(c=>-c.distance)});return false;
 }
 for(const part of FROG_PARTS){
  const down=lobeSupport(part,position,rotation,{x:0,y:-1,z:0});
  permit(part,'bowl-floor',down.value+bottom,{x:0,y:-1,z:0},CONTACT_CAPS.floor,down.point,p=>Math.hypot(p.x,p.z)<=floor.radius+linearError);
  // A wall meeting the floor must use the same already-validated, same-lobe
  // floor contact shell. Otherwise a supported floor/wall corner can fail the
  // finite wall-face check even though both measured penetrations are valid.
  const floorContact=compensated.find(c=>c.lobe===part.id&&c.face==='bowl-floor');
  const up=lobeSupport(part,position,rotation,{x:0,y:1,z:0});
  if(up.value>top+linearError)failures.push({lobe:part.id,face:'open-top',excess:up.value-top});
  for(const wall of walls){
   const angle=yaw+(wall.yaw??0),n={x:Math.sin(angle),y:0,z:Math.cos(angle)},t={x:Math.cos(angle),y:0,z:-Math.sin(angle)};
   const inner=Math.hypot(wall.position.x,wall.position.z)-wall.size[2]/2;
   const s=lobeSupport(part,position,rotation,n);
   const wallBottom=wall.position.y-wall.size[1]/2;
   const floorShell=Math.abs(wallBottom-bottom)<=linearError?(floorContact?.penetration??0):0;
   permit(part,wall.id,s.value-inner,n,CONTACT_CAPS.rim,s.point,p=>Math.abs(dot(p,t))<=wall.size[0]/2+linearError&&p.y>=wallBottom-linearError-floorShell&&p.y<=wall.position.y+wall.size[1]/2+linearError);
  }
 }
 return{inside:failures.length===0,failures,compensated};
}
