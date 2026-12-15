import {engine,THREE,vec,q,position,rotation,axis,localOf} from './engine.js';
import {SHAPES} from './contours.js';
import {INITIAL} from './initial-poses.js';
import {REST} from './settled-reset.js';
const ID='spatial-support-haba-animal-deluxe-white-tiger';
const R=46,C=31,H=R-Math.sqrt(R*R-C*C),BOARD_Y=H+4,CROCO_Y=H+8+SHAPES.crocodile.size_mm[1]/2;
export default {id:ID,canvas:[960,720],async create({canvas,seed}){
 const e=await engine(canvas,{physicsScale:1000,physicsStep:1/960,solverIterations:32,contactFrequency:400,maxPenetrationMm:.5,auditInterval:1/120,
  translation:60,rotation:90,moveTime:1,catchup:.25,releaseTime:.4,stableTime:.6,waitTime:1,
  normalizedPick:true,oneHand:true,handForce:15,handTorque:.3,density:650,friction:.55,
  tableX:430,tableZ:270,cameraTarget:[0,60,0],distance:510,elevation:17,azimuth:12,pickable:['new_tiger']});
 const rocker=e.object('rocker','#cba876',[0,0,0]),crocodiles=[];
 e.box(rocker,[270,8,42],[0,BOARD_Y,0]);
 const arc=[[-C,H],[C,H]],angle=Math.asin(C/R),segments=Math.ceil(2*angle/(3*Math.PI/180));
 for(let i=1;i<segments;i++){const t=angle-i*2*angle/segments;arc.push([R*Math.sin(t),R-R*Math.cos(t)]);}
 e.perforated(rocker,arc,[],34);
 const plankBase={id:'plank_base',body:rocker.body,colliders:rocker.colliders.slice()};
 for(const [x,col,yaw,side] of [[-70,'#e9a516',0,'orange'],[70,'#147948',0,'green']]){const start=rocker.colliders.length;e.perforated(rocker,SHAPES.crocodile.outline,[],16,[x,CROCO_Y,0],q(0,yaw,0),col);crocodiles.push({id:side+'_crocodile',side,body:rocker.body,colliders:rocker.colliders.slice(start)});}
 const old=[],orange=[crocodiles[0]],green=[crocodiles[1]];
 for(const {id,x:px,y:py,roll}of INITIAL){
  const side=id.split('_')[0],kind=id.split('_')[1],shape=SHAPES[kind],x=side==='orange'?-70:70;
  const o=e.object(id,shape.color,[px,py,0],q(0,0,roll));
  e.perforated(o,shape.outline,[],16);o.side=side;old.push(o);(side==='orange'?orange:green).push(o);
 }
 const tiger=e.object('new_tiger',SHAPES.tiger.color,[170,SHAPES.tiger.size_mm[1]/2+.04,50]);
 e.perforated(tiger,SHAPES.tiger.outline,[],16);
 // Painted eyes and stripes are visual only; collision remains the traced wooden contour.
 const paint=[];
 for(const o of [...old,tiger]){
  if(!o.id.includes('tiger'))continue;
  const g=new THREE.SphereGeometry(.0012,10,8),m=new THREE.MeshStandardMaterial({color:'#292b29'});paint.push(g,m);
  for(const z of [-8.06,8.06]){const eye=new THREE.Mesh(g,m);eye.position.set(.003,.027,z/1000);o.group.add(eye);}
 }
 const all=[rocker,...old,tiger];let picked=false,leftSupply=false,placementSupport=false,placementAttempt=0,last=-Infinity,cached=null;
 const support=(lower,upper)=>e.supports(lower,upper,.035);
 const graph=()=>{const reached=new Set([e.table]),edges=[];for(let change=true;change;){change=false;for(const upper of all)if(!reached.has(upper))for(const lower of reached)if(support(lower,upper)){reached.add(upper);edges.push([lower.id,upper.id]);change=true;break;}}return {reached,edges};};
 const releasedGreenSupport=()=>{const g=graph();return green.some(lower=>{
  if(!g.reached.has(lower.body===rocker.body?rocker:lower)||!support(lower,tiger))return false;
  let bearing=false;for(const a of lower.colliders)for(const b of tiger.colliders)e.world.contactPair(a,b,(m,flipped)=>{
   if(m.normal().y*(flipped?-1:1)<=0)return;
   for(let i=0;i<m.numContacts();i++)if(m.contactDist(i)<=e.physical(.035)&&m.contactImpulse(i)>0)bearing=true;
  });return bearing;
 });};
 const loads=()=>{const records=[];const lowerParts=[e.table,plankBase,...crocodiles,...old];for(const upper of [...old,tiger])for(const lower of lowerParts){if(upper===lower)continue;let ny=0,impulse=0,near=false;for(const a of lower.colliders)for(const b of upper.colliders)e.world.contactPair(a,b,(m,flipped)=>{const y=m.normal().y*(flipped?-1:1);if(y<=0)return;for(let j=0;j<m.numContacts();j++){if(m.contactDist(j)<=e.physical(.035)){near=true;const v=m.contactImpulse(j);impulse+=v;ny+=v*y;}}});if(near)records.push({lower:lower.id,upper:upper.id,upwardNormalForce_N:ny/(1000/960),normalImpulse_kg_mm_per_s:impulse});}return records;};
 function broadFaceRest(){
  const face=axis(tiger,vec(0,0,1));if(Math.abs(face.y)<.9)return false;
  // Detect actual load contact on a nearly horizontal broad face, not an arbitrary upright pose.
  for(const lower of [rocker,...old])for(const a of lower.colliders)for(const b of tiger.colliders){let bearing=false;
   e.world.contactPair(a,b,(m,flipped)=>{const n=vec().copy(m.normal()).multiplyScalar(flipped?-1:1);if(n.y<=0||Math.abs(n.dot(face))<.98)return;
    for(let i=0;i<m.numSolverContacts();i++)if(m.solverContactDist(i)<=e.physical(.035)){
     const at=localOf(tiger,vec().copy(m.solverContactPoint(i)).multiplyScalar(1000/1000));
     if(Math.abs(Math.abs(at.z)-8)<.2)bearing=true;
    }});if(bearing)return true;
  }return false;
 }
 const rel=()=>{const g=graph();return {picked,leftSupply,placementSupport,placementAttempt,handsEmpty:e.empty(),greenSupport:green.filter(o=>support(o,tiger)).map(o=>o.id),
  targetTable:e.touching(tiger,e.table,.015),targetRocker:e.touching(tiger,plankBase,.015),broadSideFlat:broadFaceRest(),
  oldTable:old.filter(o=>e.touching(o,e.table,.015)).map(o=>o.id),allOldSupported:[rocker,...old].every(o=>g.reached.has(o)),targetSupported:g.reached.has(tiger),
  supportEdges:g.edges,quiet:e.quiet(all,3,.12),orangeContact:orange.filter(o=>e.touching(tiger,o,.015)).map(o=>o.id)};};
 e.canPick=(id)=>{if(id==='new_tiger'){picked=true;placementSupport=false;placementAttempt++;last=-Infinity;cached=null;}return null;};
 e.stepHook=(dt,when)=>{if(when!=='after'||e.interface.status().phase!=='active')return;
  const held=!e.empty();if(picked&&!e.touching(tiger,e.table,.015))leftSupply=true;
  if(held&&orange.some(o=>e.touching(tiger,o,.015)))return e.fail('The held tiger touched an orange-side animal.');
  if(leftSupply&&e.touching(tiger,e.table,.015))return e.fail('The picked tiger returned to the table.');
  if(old.some(o=>e.touching(o,e.table,.015)||position(o).y<-15))return e.fail('An existing animal fell onto the table.');
  // Each release must actually load grounded green-side support without a hand.
  // A held touch or an earlier placement before regrasp cannot authorize a new drop.
  if(picked&&!held&&!placementSupport&&releasedGreenSupport())placementSupport=true;
 };
 e.goal=()=>{if(e.interface.status().phase!=='active'||!picked||!e.empty())return false;
  const now=e.interface.time();if(now-last<1/60-1e-10)return cached;last=now;const r=rel();
  return cached=r.placementSupport&&r.targetSupported&&r.allOldSupported&&!r.targetTable&&!r.targetRocker&&!r.broadSideFlat&&r.quiet;
 };
 e.diagnostics=()=>({seed,relations:rel(),contactLoads:loads(),initialPoses:INITIAL,freeCompound:{boardY:BOARD_Y,crocodileY:CROCO_Y,arcRadius:R,arcHalfChord:C,arcHeight:H}});
 // Starting poses are actual no-hand free-rest outcomes, recorded outside this package.
 for(const o of all)e.setPose(o,REST[o.id].position,new THREE.Quaternion(...REST[o.id].quaternion));
 e.simulate(.1);
 e.publicText=()=>e.interface.status().phase==='failed'?e.interface.status().termination:e.empty()?'Place the loose white tiger on green-side animals, then release.':'One hand holds the new white tiger. Keep it clear of orange-side animals.';
 const destroy=e.interface.destroy;e.interface.destroy=()=>{paint.forEach(p=>p.dispose());destroy();};
 return e.interface;
}};
