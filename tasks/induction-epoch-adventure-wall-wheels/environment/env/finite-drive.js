import {vec,q,position,RAPIER} from './engine.js';

// Fixed before trials in finite-drive-v028/FIXED-MECHANISM-SPEC.json.
// Hidden linkage and hand impedance are unmeasured engineering assumptions.
export function finiteButtonDrive(e,floor,button,ball){
 const L=20,rodMass=.002,sliderMass=.0005,rodIz=2.6716666666666667e-7;
 const forceLimitN=10,stiffnessNPerMm=2,scale=e.config.physicsScale;
 const physical=e.physical,at=v=>vec(...v.map(physical));
 function frictionless(o){o.body.setLinearDamping(0);o.body.setAngularDamping(0);}
 for(const o of[floor,button]){
  frictionless(o);o.body.setEnabledTranslations(false,true,false,true);
  o.body.setEnabledRotations(false,false,false,true);
 }
 const pivot=[18,7,20];
 const anchor=e.object('button-linkage-bearing','#777777',pivot,q(),true);
 const rocker=e.object('button-linkage-rocker','#777777',pivot);
 frictionless(rocker);
 rocker.body.setAdditionalMassProperties(rodMass,vec(),vec(1e-9,rodIz,rodIz).multiplyScalar(scale**2),q(),true);
 const hinge=e.world.createImpulseJoint(RAPIER.JointData.revolute(vec(),vec(),vec(0,0,1)),anchor.body,rocker.body,true);
 hinge.setLimits(0,Math.asin(4/L));
 const sliders=[];
 for(const[side,body]of[[1,floor],[-1,button]]){
  const initial=[pivot[0]+side*L,pivot[1],pivot[2]];
  const slider=e.object('button-linkage-slider-'+side,'#777777',initial);
  frictionless(slider);
  slider.body.setAdditionalMassProperties(sliderMass,vec(),vec(1,1,1).multiplyScalar(8.333333333333334e-11*scale**2),q(),true);
  const bodyAnchor=at(initial).sub(vec().copy(body.body.translation()));
  e.world.createImpulseJoint(RAPIER.JointData.prismatic(bodyAnchor,vec(),vec(1,0,0)),body.body,slider.body,true);
  e.world.createImpulseJoint(RAPIER.JointData.spherical(at([side*L,0,0]),vec()),rocker.body,slider.body,true);
  sliders.push(slider);
 }
 // Preserve the original responsive pair graph: the ball contacts every
 // original solid. Mounted mechanisms did not collide with one another when
 // fixed/kinematic; their bearing/housing overlaps must not become new stops.
 for(const o of e.objects.values())for(const c of o.colliders)c.setCollisionGroups(o===ball?0x0001ffff:0x00020001);
 for(const o of[floor,button,rocker,...sliders])o.body.recomputeMassPropertiesFromColliders();
 const effectiveMass0=floor.body.mass()+button.body.mass()+(2*sliderMass+rodIz/(L/1000)**2);
 const dampingNsPerM=2*Math.sqrt(stiffnessNPerMm*1000*effectiveMass0);
 let requested=0,requestedVelocity=0,forceN=0;
 const actual=()=>7-position(button).y;
 const actualVelocity=()=>-button.body.linvel().y/physical(1);
 function apply(target,velocity){
  requested=target;requestedVelocity=velocity;
  const raw=stiffnessNPerMm*(requested-actual())+dampingNsPerM*(requestedVelocity-actualVelocity())/1000;
  forceN=Math.max(-forceLimitN,Math.min(forceLimitN,raw));
  button.body.addForce(vec(0,-forceN*scale,0),true);
 }
 function snapshot(){
  const r=rocker.body.rotation();
  return{requestedDepthMm:requested,actualDepthMm:actual(),floorTravelMm:position(floor).y,
   requestedVelocityMmPerS:requestedVelocity,actualVelocityMmPerS:actualVelocity(),
   appliedForceN:forceN,forceLimitN,stiffnessNPerMm,dampingNsPerM,effectiveMass0Kg:effectiveMass0,
   rockerAngleRad:2*Math.atan2(r.z,r.w),linkageResidualMm:position(floor).y-actual(),
   sliderPositionsMm:sliders.map(o=>position(o).toArray())};
 }
 // This is the force contribution to the temporal bound, not a claim that
 // constraint/contact accelerations have a global analytic bound.
 const minMass=Math.min(...[floor,button,rocker,...sliders,ball].map(o=>o.body.mass()));
 e.externalAccelerationBoundMm=()=>forceLimitN*1000/minMass;
 return{apply,snapshot,actual,rocker,sliders,hinge,effectiveMass0,dampingNsPerM};
}
