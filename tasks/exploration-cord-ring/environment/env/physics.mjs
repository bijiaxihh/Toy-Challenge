import R from './vendor/rapier.mjs';
export const V=(x=0,y=0,z=0)=>({x,y,z});
export const add=(a,b)=>V(a.x+b.x,a.y+b.y,a.z+b.z), sub=(a,b)=>V(a.x-b.x,a.y-b.y,a.z-b.z), mul=(a,t)=>V(a.x*t,a.y*t,a.z*t), dot=(a,b)=>a.x*b.x+a.y*b.y+a.z*b.z, length=a=>Math.sqrt(dot(a,a));
export const cross=(a,b)=>V(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x);
export function qy(v){const n=mul(v,1/length(v)),c=cross(V(0,1,0),n),w=1+n.y;if(w<1e-7)return{x:1,y:0,z:0,w:0};const m=Math.hypot(c.x,c.y,c.z,w);return{x:c.x/m,y:c.y/m,z:c.z/m,w:w/m};}
export function rotate(q,v){const u=V(q.x,q.y,q.z);return add(add(mul(u,2*dot(u,v)),mul(v,q.w*q.w-dot(u,u))),mul(cross(u,v),2*q.w));}
export function qmul(a,b){const c=add(add(mul(V(a.x,a.y,a.z),b.w),mul(V(b.x,b.y,b.z),a.w)),cross(V(a.x,a.y,a.z),V(b.x,b.y,b.z)));return{...c,w:a.w*b.w-a.x*b.x-a.y*b.y-a.z*b.z};}
export function qaxis(v,angle){const s=Math.sin(angle/2);return{x:v.x*s,y:v.y*s,z:v.z*s,w:Math.cos(angle/2)};}
const identity={x:0,y:0,z:0,w:1};
export async function simulation({middle=false,gravity=-9.81}={}){
 await R.init(); const w=new R.World(V(0,gravity,0));w.timestep=1/480;w.integrationParameters.numSolverIterations=64;w.integrationParameters.contact_natural_frequency=1200;w.integrationParameters.contact_damping_ratio=1;w.integrationParameters.maxCcdSubsteps=8;w.integrationParameters.normalizedAllowedLinearError=.00005;
 const objects=new Map(),colliders=new Map(),ropes=[],joints=[];let grip=null,hand="right",time=0,maxGap=0;const grips={left:null,right:null};let maxPenetration=0,maxPenetrationPair=null,maxPenetrationState=null,integrityFault=null;
 function object(id,at,q=identity,fixed=false){const desc=(fixed?R.RigidBodyDesc.fixed():R.RigidBodyDesc.dynamic()).setTranslation(at.x,at.y,at.z).setRotation(q).setCcdEnabled(true).setLinearDamping(2).setAngularDamping(2);const body=w.createRigidBody(desc);const o={id,body,shapes:[],fixed};objects.set(id,o);return o;}
 function attach(o,desc,shape){const c=w.createCollider(desc.setDensity(shape.density??20).setFriction(.15).setRestitution(0),o.body);colliders.set(c.handle,o);o.colliders??=[];o.colliders.push(c);o.shapes.push(shape);return c;}
 function box(o,at,half,color){attach(o,R.ColliderDesc.cuboid(half.x,half.y,half.z).setTranslation(at.x,at.y,at.z),{type:'box',at,half,color});}
 function ring(o,major,tube,axis='y',color='#bca269',density=20){
  const count=64;for(let i=0;i<count;i++){const a=2*Math.PI*i/count,b=2*Math.PI*(i+1)/count,A=axis==='y'?V(major*Math.cos(a),0,major*Math.sin(a)):V(major*Math.cos(a),major*Math.sin(a),0),B=axis==='y'?V(major*Math.cos(b),0,major*Math.sin(b)):V(major*Math.cos(b),major*Math.sin(b),0),d=sub(B,A),c=mul(add(A,B),.5);attach(o,R.ColliderDesc.capsule(length(d)/2,tube).setTranslation(c.x,c.y,c.z).setRotation(qy(d)),{type:'capsule',at:c,rotation:qy(d),half:length(d)/2,radius:tube,color,density:density*length(d)/(length(d)+4*tube/3)});}
 }
 function bead(o){
  // Reiss Wit's End has thick washer-shaped beads. A closed tube of overlapping
  // capsules preserves its through-hole without thin convex-sector seams.
  ring(o,.122,.075,'y',o.id==='bead-front'?'#d55253':'#eac656');
 }

 const frame=object('frame',V(),identity,true);box(frame,V(0,.04,0),V(.78,.04,.5),'#b98651');box(frame,V(0,.685,0),V(.25,.605,.03),'#bd8d54');box(frame,V(-.155,1.875,0),V(.095,.585,.03),'#bd8d54');box(frame,V(.155,1.875,0),V(.095,.585,.03),'#bd8d54');box(frame,V(0,2.73,0),V(.25,.27,.03),'#bd8d54');
 const floor=object('floor',V(0,-.06,0),identity,true);box(floor,V(),V(6,.05,6),'#e4dacb');
 const traveler=object('ring',V(0,.14,0));ring(traveler,.425,.025,'y','#bca269',300); // 0.40 inner radius, steel-density metal ring
 const endA=object('disk-front',middle?V(0,1.85,-1.2):V(0,.09,2.8),middle?qaxis(V(0,0,1),Math.PI/2):identity);
 const endB=object('disk-back',V(0,.09,-2.8));
 for(const o of [endA,endB])attach(o,R.ColliderDesc.cylinder(.025,.48),{type:'cylinder',at:V(),radius:.48,half:.025,color:'#b48047'});
 const way=middle?[V(0,1.85,-1.18),V(0,1.8,.12),V(0,1.65,.25),V(0,1.55,.12),V(0,1.4,-.12),V(0,.16,-1.6)]:[V(0,.137,2.8),V(0,.4,2.6),V(0,1.36,.15),V(0,1.36,-.15),V(0,.4,-2.6),V(0,.137,-2.8)];
 const points=[way[0]];for(let j=1;j<way.length;j++){const d=sub(way[j],way[j-1]),n=Math.ceil(length(d)/.055);for(let i=1;i<=n;i++)points.push(add(way[j-1],mul(d,i/n)));}
 for(let i=0;i<points.length-1;i++){const a=points[i],b=points[i+1],d=sub(b,a),l=length(d),o=object('cord-'+i,mul(add(a,b),.5),qy(d));attach(o,R.ColliderDesc.capsule(l/2,.022),{type:'capsule',at:V(),rotation:identity,half:l/2,radius:.022,color:'#3d676b',density:50*l/(l+4*.022/3)});o.ropeLength=l;ropes.push(o);}
 function join(a,pa,b,pb){const j=w.createImpulseJoint(R.JointData.spherical(pa,pb),a.body,b.body,true);j.setContactsEnabled(false);joints.push({a,pa,b,pb});}
 for(let i=1;i<ropes.length;i++)join(ropes[i-1],V(0,ropes[i-1].ropeLength/2,0),ropes[i],V(0,-ropes[i].ropeLength/2,0));
 function local(o,p){const q=o.body.rotation();return rotate({x:-q.x,y:-q.y,z:-q.z,w:q.w},sub(p,o.body.translation()));}
 join(endA,local(endA,points[0]),ropes[0],V(0,-ropes[0].ropeLength/2,0));join(ropes.at(-1),V(0,ropes.at(-1).ropeLength/2,0),endB,local(endB,points.at(-1)));
 const frontPoint=middle?V(0,1.63,.22):V(0,.51,2.31927),backPoint=V(0,.51,-2.31927);
 const beadA=object('bead-front',frontPoint,qy(middle?V(0,1,-.1):sub(way[2],way[1])));bead(beadA);
 const beadB=object('bead-back',backPoint,qy(sub(way.at(-3),way.at(-2))));bead(beadB);
 function grab(id,which=hand){const o=objects.get(id);if(!o||o.fixed)return false;release(which);hand=which;grip={o,target:{...o.body.translation()},rotation:{...o.body.rotation()}};grips[which]=grip;return true;}
 function target(at,q){if(!grip)return false;grip.target={...at};if(q)grip.rotation={...q};return true;}
 function step(){
  for(const grip of Object.values(grips)){if(!grip)continue;const o=grip.o,b=o.body,m=b.mass(),dt=w.timestep,error=sub(grip.target,b.translation()),v=b.linvel();
   // Backward-Euler spring/damping gains keep the same finite gripper usable
   // on light cord capsules as well as the ring. Explicit damping can inject
   // energy when its time scale is shorter than a solver step.
   const stiffness=2000,damping=2*Math.sqrt(stiffness*m),den=1+(damping*dt+stiffness*dt*dt)/m;
   let force=mul(sub(mul(error,stiffness),mul(v,damping+stiffness*dt)),1/den);const f=length(force),limit=80;if(f>limit)force=mul(force,limit/f);force.y-=m*gravity;b.resetForces(true);b.addForce(force,true);
   const qr=b.rotation(),e=qmul(grip.rotation,{x:-qr.x,y:-qr.y,z:-qr.z,w:qr.w}),sign=e.w<0?-1:1,ev=V(e.x*sign,e.y*sign,e.z*sign);
   // Resolve the rotational spring in the body's actual principal-inertia
   // frame. A short thin cord segment must not use its mass as its inertia.
   const basis=qmul(qr,b.principalInertiaLocalFrame()),inv={x:-basis.x,y:-basis.y,z:-basis.z,w:basis.w},ie=b.principalInertia(),localError=rotate(inv,ev),omega=rotate(inv,b.angvel()),kt=200*m,ct=20*m,localTorque=V();
   for(const k of ['x','y','z'])localTorque[k]=(2*kt*localError[k]-(ct+kt*dt)*omega[k])/(1+(ct*dt+kt*dt*dt)/Math.max(1e-12,ie[k]));
   let torque=rotate(basis,localTorque);const t=length(torque);if(t>30)torque=mul(torque,30/t);b.resetTorques(true);b.addTorque(torque,true);
  }
  w.step();time+=w.timestep;if(Math.round(time/w.timestep)%6===0)audit();
  for(const j of joints){const a=add(j.a.body.translation(),rotate(j.a.body.rotation(),j.pa)),b=add(j.b.body.translation(),rotate(j.b.body.rotation(),j.pb));maxGap=Math.max(maxGap,length(sub(a,b)));}
 }
 function release(which=hand){const g=grips[which];if(g){g.o.body.resetForces(true);g.o.body.resetTorques(true);}grips[which]=null;if(which===hand)grip=null;}
 function move(id,to,rotation=null,seconds=2,which=hand){hand=which;grip=grips[which];if(!grip||grip.o.id!==id)grab(id,which);const a={...grip.target},q={...grip.rotation};const n=Math.ceil(seconds/w.timestep);for(let i=1;i<=n;i++){const t=i/n,s=t*t*(3-2*t);target(add(a,mul(sub(to,a),s)),rotation?normalizeQ({x:q.x+(rotation.x-q.x)*s,y:q.y+(rotation.y-q.y)*s,z:q.z+(rotation.z-q.z)*s,w:q.w+(rotation.w-q.w)*s}):q);step();}}
 function beadCrossings(o){const q=o.body.rotation(),inv={x:-q.x,y:-q.y,z:-q.z,w:q.w},center=o.body.translation();const points=[endA.body.translation(),...ropes.map(r=>r.body.translation()),endB.body.translation()].map(p=>rotate(inv,sub(p,center)));let signed=0,count=0;for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i];if(a.y*b.y<0){const t=-a.y/(b.y-a.y),x=a.x+t*(b.x-a.x),z=a.z+t*(b.z-a.z);if(x*x+z*z<.122*.122){count++;signed+=Math.sign(b.y-a.y);}}}return{count,signed};}
 function audit(){const bc={front:beadCrossings(beadA),back:beadCrossings(beadB)};if(Object.values(bc).some(c=>Math.abs(c.signed)!==1))integrityFault??={time,reason:'Cord left bead spanning disk',crossings:bc};for(const o of objects.values()){if(o.fixed)continue;for(const c of o.colliders)w.contactPairsWith(c,d=>{const owner=colliders.get(d.handle);if(!owner||owner===o||(!owner.fixed&&c.handle>d.handle))return;if(o.ropeLength&&owner.ropeLength&&Math.abs(Number(o.id.slice(5))-Number(owner.id.slice(5)))<=1)return;if((o.id==='cord-0'&&owner===endA)||(o===ropes.at(-1)&&owner===endB)||(owner.id==='cord-0'&&o===endA)||(owner===ropes.at(-1)&&o===endB))return;const contact=c.contactCollider(d,0);if(contact&&-contact.distance>maxPenetration){maxPenetration=-contact.distance;maxPenetrationPair={a:o.id,b:owner.id,time,colliderA:o.colliders.indexOf(c),colliderB:owner.colliders.indexOf(d)};maxPenetrationState={objects:Object.fromEntries([...objects.values()].filter(o=>!o.fixed).map(o=>[o.id,{position:{...o.body.translation()},rotation:{...o.body.rotation()}}])),point1:contact.point1,point2:contact.point2};}});}return{beadCrossings:bc,maxPenetration,maxPenetrationPair,integrityFault};}

 function snapshot(){return{time,maxJointGap:maxGap,...audit(),maxPenetrationState,grips:Object.fromEntries(Object.entries(grips).map(([k,g])=>[k,g?.o.id??null])),objects:Object.fromEntries([...objects].filter(([k,o])=>!o.fixed).map(([k,o])=>[k,{position:{...o.body.translation()},rotation:{...o.body.rotation()},linearVelocity:{...o.body.linvel()},angularVelocity:{...o.body.angvel()}}]))};}
 function separated(){
  // About 0.63 mm/s and 0.91 degrees/s physically. A freely released upright
  // ring can briefly roll slowly before falling flat; that is not settled.
  if(length(traveler.body.linvel())>.002||length(traveler.body.angvel())>.005||Object.values(grips).some(g=>g?.o===traveler))return false;
  // Intersect the traveler's spanning disk with the actual remaining collision
  // solids. This accepts nearby free rings without a distant target region.
  // A rope, post or other part traversing the aperture prevents completion.
  const disk=new R.Cylinder(.00005,.425),at=traveler.body.translation(),q=traveler.body.rotation();
  for(const o of objects.values()){if(o===traveler||o===floor)continue;for(const c of o.colliders)if(c.intersectsShape(disk,at,q))return false;}
  return !integrityFault;
 }

 function destroy(){w.free();}
 return{w,objects,ropes,audit,grab,release,target,step,move,snapshot,separated,destroy,get grip(){return grip;},grips,selectHand:h=>{hand=h;grip=grips[h];},get time(){return time;},get maxGap(){return maxGap;}};
}
function normalizeQ(q){const n=Math.hypot(q.x,q.y,q.z,q.w);return{x:q.x/n,y:q.y/n,z:q.z/n,w:q.w/n};}
