import RAPIER from './vendor/rapier.mjs';
export {RAPIER};
await RAPIER.init();

// All dimensions millimetres. Research geometry; not manufacturer CAD.
export const G={unit:20,radius:80,length:180,gauge:24,railWidth:8,
 wheelRadius:5,wheelWidth:10,axleSpacing:18,guardInner:20,guardHeight:6};
const v=(x=0,y=0,z=0)=>({x,y,z});
const quatZ=a=>({x:0,y:0,z:Math.sin(a/2),w:Math.cos(a/2)});
export function createCore({required=60,middle=60,missing=[],gap=0,railWidth=8,wheelRadius=5,axleSpacing=18,wheelFriction=.03,drop=60,smoothApproach=false,guard=20,curveDrop=0,capture=true,smoothExit=true,exitDrop=40,hillHeight=10,bayDepth=20,exitRise=12,bearing=.024}={}){
 const world=new RAPIER.World(v(0,-9810,0));world.timestep=1/1200;
 Object.assign(world.integrationParameters,{lengthUnit:100,numSolverIterations:24,normalizedAllowedLinearError:.00001,normalizedPredictionDistance:.001,contact_natural_frequency:120});
 const solids=[],owners=new Map(),trackBodies=new Map(),trackCollisionSets=new Map();let colliderRevision=0,broadphaseRevision=-1;
 function box(id,size,pos,quat={x:0,y:0,z:0,w:1},fixed=true,mass){
  const b=world.createRigidBody((fixed?RAPIER.RigidBodyDesc.fixed():RAPIER.RigidBodyDesc.dynamic()).setTranslation(...pos).setRotation(quat).setCcdEnabled(!fixed));
  const support=id.startsWith('support-unit-')||id.startsWith('hill-support-')||id==='finish-post';
  const shapes=support?[
   {size:[size[0],size[1]-1.6,size[2]],at:[0,.8,0]},
   ...[-1,1].map(sign=>({size:[7,1.6,19],at:[sign*6,-size[1]/2+.8,0]})),
   ...[-1,1].map(sign=>({size:[5,1.6,7],at:[0,-size[1]/2+.8,sign*6]})),
   {size:[3.6,.4,3.6],at:[0,size[1]/2+.2,0]}
  ]:[{size,at:[0,0,0]}];
  let c;
  for(const shape of shapes){const d=RAPIER.ColliderDesc.cuboid(...shape.size.map(x=>x/2)).setTranslation(...shape.at).setFriction(.25).setRestitution(0);if(mass)d.setMass(mass/shapes.length);c=world.createCollider(d,b);owners.set(c.handle,id);solids.push({type:'box',id,size:shape.size,local:shape.at,supportHeight:support?size[1]:null,pos,quat,body:b});}
  return {b,c};
 }
 const base=box('base',[480,6,640],[0,-7.5,210]),boardSockets=[];
 for(let x=-220;x<=230;x+=30)for(let z=-90;z<=510;z+=30){
  const local=[x,3.2,z-210],size=[3.6,.4,3.6];
  const c=world.createCollider(RAPIER.ColliderDesc.cuboid(1.8,.2,1.8).setTranslation(...local).setFriction(.25),base.b);owners.set(c.handle,'base-socket');
  solids.push({type:'base-socket',id:'base-socket',size,local,body:base.b});boardSockets.push([x,z]);
 }
 function rail(id,color,path,n){
  if(missing.includes(id))return;
  const body=world.createRigidBody(RAPIER.RigidBodyDesc.fixed());trackBodies.set(id,body);const sets={active:[],strips:[],moving:false};trackCollisionSets.set(id,sets);
  // A visible 2 mm setback on each mating rail end leaves real hinge clearance.
  const pathLength={upstream:180,curve:Math.PI*40,hill:160,downstream:240}[id],lo=id==='upstream'?0:2/pathLength,hi=id==='downstream'?1:1-2/pathLength;
  for(const [offset,w,top]of [[-12,railWidth,0],[12,railWidth,0],[-guard,2,6],[guard,2,6]]){
   const vertices=[],indices=[];
   for(let i=0;i<=n;i++){const p=path(lo+(hi-lo)*i/n);for(const y of [top-3,top])for(const side of [-1,1])vertices.push(p.x+p.nx*(offset+side*w/2),p.y+y,p.z+p.nz*(offset+side*w/2));}
   for(let i=0;i<n;i++){const a=i*4,b=(i+1)*4;for(const f of [[a,a+1,b],[a+1,b+1,b],[a+2,b+2,a+3],[a+3,b+2,b+3],[a,b,a+2],[a+2,b,b+2],[a+1,a+3,b+1],[a+3,b+3,b+1]])indices.push(...f);}
   indices.push(0,2,1,1,2,3,n*4,n*4+1,n*4+2,n*4+1,n*4+3,n*4+2);
   for(let i=0;i<indices.length;i+=3)[indices[i+1],indices[i+2]]=[indices[i+2],indices[i+1]];
   const c=world.createCollider(RAPIER.ColliderDesc.trimesh(Float32Array.from(vertices),Uint32Array.from(indices),RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES).setFriction(Math.abs(offset)===guard?.02:.35).setRestitution(0),body);
   owners.set(c.handle,id);sets.active.push(c);sets.strips.push({vertices:Float32Array.from(vertices),indices:Uint32Array.from(indices),n,friction:Math.abs(offset)===guard?.02:.35});solids.push({type:'mesh',id,color,vertices,indices,body});
  }
  // Source-style open ladder rungs remain below rolling surfaces.
  for(let i=Math.max(1,Math.round(n/8));i<n;i+=Math.max(1,Math.round(n/8))){const p=path(i/n);const a=Math.atan2(-p.nz,p.nx);
   const notch=(50-p.x)*Math.cos(a)-(30-p.z)*Math.sin(a);
   const shapes=id==='curve'&&Math.abs(i/n-.5)<1e-8?[
    {size:[34,2.5,3],x:0,y:-2.75},
    {size:[notch+14,.5,3],x:(notch-20)/2,y:-4.25},
    {size:[14-notch,.5,3],x:(notch+20)/2,y:-4.25}
   ]:[{size:[34,3,3],x:0,y:-3}];
   for(const sh of shapes){const P=[p.x+sh.x*Math.cos(a),p.y+sh.y,p.z-sh.x*Math.sin(a)],q={x:0,y:Math.sin(a/2),z:0,w:Math.cos(a/2)};
    const c=world.createCollider(RAPIER.ColliderDesc.cuboid(...sh.size.map(n=>n/2)).setTranslation(...P).setRotation(q).setFriction(.25),body);
    owners.set(c.handle,id);solids.push({type:'rung-shape',id,color,size:sh.size,local:P,quat:q,body});
   }
  }
 }
 rail('upstream','#e9a333',t=>({x:-180+(180-gap)*t,y:required+curveDrop/2+(180*(1-t)>=30?drop/165*(180*(1-t)-15):drop/165*(180*(1-t))**2/60),z:0,nx:0,nz:1}),24);
 rail('curve','#a53ba2',t=>{const a=-Math.PI/2+t*Math.PI/2;return{x:80*Math.cos(a),y:middle+curveDrop*(.5-t),z:80+80*Math.sin(a),nx:-Math.cos(a),nz:-Math.sin(a)};},64);
 rail('hill','#59b771',t=>({x:80,y:required+hillHeight*Math.sin(Math.PI*t)**2,z:80+160*t,nx:-1,nz:0}),64);
 rail('downstream','#4bb6d2',t=>{const u=t<.375?t/.375:(t-.625)/.375,y=t<.375?required-bayDepth*(.5-.5*Math.cos(Math.PI*u)):t>.625?required-bayDepth+(bayDepth+exitRise)*(.5-.5*Math.cos(Math.PI*u)):required-bayDepth;return{x:80,y,z:240+240*t,nx:-1,nz:0};},96);
 // Post body stands inside the curve. It is excluded from wheel path by geometry.
 for(let i=0;i<middle/G.unit;i++)box('support-unit-'+i,[19,19.8,19],[50,5.5+i*20,30]);
 for(let i=0;i<required/G.unit;i++)box('hill-support-'+i,[19,19.8,19],[80,5.5+i*20,240]);
 for(let i=0;i<2;i++)box('support-unit-'+(middle/G.unit+i),[19,19.8,19],[180,5.5,180+i*40]);
 // The fixed start cradle follows the descending rail underside. A flat cap
 // overlapped the ramp's trailing edge and blocked otherwise separating lifts.
 {
  const vertices=[];
  for(const top of [false,true])for(const x of [-189.5,-170.5])for(const z of [-9.5,9.5])vertices.push(x,top?required+curveDrop/2+drop/165*(-x-15)-3.1:-4.5,z);
  const indices=[0,2,1,1,2,3,4,5,6,5,7,6,0,4,2,2,4,6,1,3,5,3,7,5,0,1,4,1,5,4,2,6,3,3,6,7];
  const body=world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
  const c=world.createCollider(RAPIER.ColliderDesc.convexHull(Float32Array.from(vertices)).setFriction(.25).setRestitution(0),body);owners.set(c.handle,'start-post');
  solids.push({type:'mesh',id:'start-post',color:'#242a2e',vertices,indices,body});
 }
 box('finish-post',[19,required+exitRise,19],[80,(required+exitRise)/2-4.5,480]);
 const car={wheels:[]};const start=-150,slope=-Math.atan(drop/165),sy=required+curveDrop/2+drop/165*(-start-15);
 car.body=world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(start,sy+wheelRadius+2,0).setRotation(quatZ(slope)).setCcdEnabled(true).setLinearDamping(0).setAngularDamping(0));
 const chassis=world.createCollider(RAPIER.ColliderDesc.cuboid(13,3,6.5).setTranslation(0,3,0).setMass(.012).setFriction(.02),car.body);owners.set(chassis.handle,'car-body');
 if(capture)for(const x of [-axleSpacing/2,axleSpacing/2])for(const side of [-1]){
  for(const [size,pos]of [[[2,22.5,1],[x,-1.25,side*24]],[[2,1,14],[x,-13,side*19.5]]]){
   const c=world.createCollider(RAPIER.ColliderDesc.cuboid(...size.map(n=>n/2)).setTranslation(...pos).setMass(.00005).setFriction(.02),car.body);owners.set(c.handle,'car-capture');
  }
  for(const [size,pos]of [[[2,2,30],[x,9,side*11]],[[2,4,2],[x,7,0]]]){
   const c=world.createCollider(RAPIER.ColliderDesc.cuboid(...size.map(n=>n/2)).setTranslation(...pos).setDensity(0).setFriction(.02),car.body);owners.set(c.handle,'car-capture');
  }
 }

 for(const x of [-axleSpacing/2,axleSpacing/2])for(const z of [-12,12]){
  const local=[x,0,z],p=[start+x*Math.cos(slope),sy+wheelRadius+2+x*Math.sin(slope),z];
  const b=world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(...p).setRotation(quatZ(slope)).setCcdEnabled(true).setLinearDamping(0).setAngularDamping(.005));
  const c=world.createCollider(RAPIER.ColliderDesc.ball(wheelRadius).setRotation({x:Math.SQRT1_2,y:0,z:0,w:Math.SQRT1_2}).setMass(.0005).setFriction(wheelFriction).setFrictionCombineRule(RAPIER.CoefficientCombineRule.Min).setRestitution(0),b);
  owners.set(c.handle,'wheel');
  const j=world.createImpulseJoint(RAPIER.JointData.revolute(v(...local),v(),v(0,0,1)),car.body,b,true);j.setContactsEnabled(false);car.wheels.push({b,c});
 }
 // Replace only collision shapes when a rail's motion mode changes. Rigid bodies,
 // rendered geometry, reached poses and velocities are preserved. Keeping a disabled
 // concave mesh on a moving body still participates in this Rapier CCD path, so the
 // inactive representation is removed rather than merely disabled.
 function syncRailColliders(force=false){for(const [id,sets]of trackCollisionSets){const b=trackBodies.get(id),moving=b.bodyType()!==RAPIER.RigidBodyType.Fixed;if(sets.moving===moving)continue;
  const density=sets.active[0].density();for(const c of sets.active){owners.delete(c.handle);world.removeCollider(c,true);}sets.active=[];
  for(const strip of sets.strips){const descriptors=[];
   if(moving)for(let i=0;i<strip.n;i++)descriptors.push(RAPIER.ColliderDesc.convexHull(strip.vertices.slice(i*12,(i+2)*12)));
   else descriptors.push(RAPIER.ColliderDesc.trimesh(strip.vertices,strip.indices,RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES));
   for(const d of descriptors){const c=world.createCollider(d.setDensity(density).setFriction(strip.friction).setRestitution(0),b);owners.set(c.handle,id);sets.active.push(c);}
  }sets.moving=moving;b.recomputeMassPropertiesFromColliders();colliderRevision++;
 }}
 let time=0,contactLoss=0,maxLoss=0,arrival=false,noWheelLoss=0,maxNoWheelLoss=0,noContactLoss=0,maxNoContactLoss=0;const visited=new Set(),trace=[];let maxYError=0,latest=null;
 function step(){
  syncRailColliders();
  // Uniform passive bearing loss on the four wheel axles, independent of location.
  // Equal and opposite torque dissipates bearing * relativeSpin^2; it cannot steer.
  if(car.body.bodyType()===RAPIER.RigidBodyType.Dynamic)for(const {b}of car.wheels){
   const q=car.body.rotation(),axis=v(2*(q.x*q.z+q.w*q.y),2*(q.y*q.z-q.w*q.x),1-2*(q.x*q.x+q.y*q.y)),a=b.angvel(),c=car.body.angvel(),spin=(a.x-c.x)*axis.x+(a.y-c.y)*axis.y+(a.z-c.z)*axis.z,amount=-bearing*spin*world.timestep,J=v(axis.x*amount,axis.y*amount,axis.z*amount);
   b.applyTorqueImpulse(J,false);car.body.applyTorqueImpulse(v(-J.x,-J.y,-J.z),false);
  }
  world.step();broadphaseRevision=colliderRevision;time+=world.timestep;
  const supports=[],contacts=[];let all=true;
  for(const {b,c} of car.wheels){const hits=[],touch=[];world.contactPairsWith(c,other=>{
   const id=owners.get(other.handle);if(!trackBodies.has(id))return;
   world.contactPair(c,other,(m,flipped)=>{const up=m.normal().y*(flipped?1:-1);let impulse=0;for(let i=0;i<m.numContacts();i++)impulse+=m.contactImpulse(i);for(let i=0;i<m.numSolverContacts();i++)if(up>.7&&m.solverContactDist(i)<.05&&m.solverContactPoint(i).y<b.translation().y){touch.push(id);if(impulse>0)hits.push(id);break;}});
  });supports.push([...new Set(hits)]);contacts.push([...new Set(touch)]);if(!hits.length)all=false;for(const id of hits)visited.add(id);}
  noContactLoss=contacts.some(a=>a.length)?0:noContactLoss+world.timestep;if(time>.04)maxNoContactLoss=Math.max(maxNoContactLoss,noContactLoss);
  noWheelLoss=supports.some(a=>a.length)?0:noWheelLoss+world.timestep;if(time>.04)maxNoWheelLoss=Math.max(maxNoWheelLoss,noWheelLoss);
  contactLoss=all?0:contactLoss+world.timestep;maxLoss=Math.max(maxLoss,contactLoss);
  latest={supports,contacts};
  const p=car.body.translation();if(p.z>330&&p.z<414&&Math.abs(p.x-80)<15&&supports.every(s=>s.includes('downstream')))arrival=true;
  if(Math.round(time*1200)%12===0)trace.push({t:time,p:{...p},q:{...car.body.rotation()},v:{...car.body.linvel()},wheels:car.wheels.map(w=>({...w.b.translation(),q:{...w.b.rotation()},omega:{...w.b.angvel()}})),supports,contacts});
  return p;
 }
 function run(seconds=5){for(let i=0;i<seconds*1200;i++){const p=step();if(arrival||p.y<0&&time>.5)break;}return {required,middle,missing,gap,arrival,time,visited:[...visited],maxLoss,maxNoWheelLoss,maxNoContactLoss,position:{...car.body.translation()},trace,latest};}
 return {world,solids,boardSockets,car,trackBodies,owners,trackCollisionSets,syncRailColliders,step,run,resetAudit(){contactLoss=maxLoss=noWheelLoss=maxNoWheelLoss=noContactLoss=maxNoContactLoss=0;arrival=false;visited.clear();trace.length=0;},get colliderRevision(){return colliderRevision;},get broadphaseRevision(){return broadphaseRevision;},get time(){return time;}};
}
