import {vec,q,position,RAPIER} from './engine.js';

// Image-based hidden transmission approximation, frozen before first trial.
// One finite-force input acts on a rocker. Every output is a physical slider;
// green's three outputs share this one rocker and cannot be switched by ball state.
export function finiteButtonDrive(e,{id,button,outputs,pivot,stroke=4,inputArm=20}){
 const scale=e.config.physicsScale,physical=e.physical,at=v=>vec(...v.map(physical));
 const rodMass=.002,sliderMass=.0005,forceLimitN=10,stiffnessNPerMm=2;
 const longest=Math.max(inputArm,...outputs.map(o=>o.arm));
 const rodIz=rodMass*((longest+inputArm)/1000)**2/12;
 const initialButton=position(button).y,initialOutputs=outputs.map(({object})=>position(object).y);
 function noDamping(o){o.body.setLinearDamping(0);o.body.setAngularDamping(0);}
 for(const o of[button,...outputs.map(o=>o.object)]){
  noDamping(o);o.body.setEnabledTranslations(false,true,false,true);o.body.setEnabledRotations(false,false,false,true);
 }
 const bearing=e.object(id+'-bearing','#777777',pivot,q(),true);
 const rocker=e.object(id+'-rocker','#777777',pivot);
 noDamping(rocker);rocker.body.setAdditionalMassProperties(rodMass,vec(),vec(1e-9,rodIz,rodIz).multiplyScalar(scale**2),q(),true);
 const hinge=e.world.createImpulseJoint(RAPIER.JointData.revolute(vec(),vec(),vec(0,0,1)),bearing.body,rocker.body,true);
 hinge.setLimits(0,Math.asin(stroke/inputArm));
 const members=[{object:button,arm:-inputArm},...outputs],sliders=[];
 for(let i=0;i<members.length;i++){
  const {object,arm}=members[i],initial=[pivot[0]+arm,pivot[1],pivot[2]];
  const slider=e.object(id+'-slider-'+i,'#777777',initial);noDamping(slider);
  slider.body.setAdditionalMassProperties(sliderMass,vec(),vec(1,1,1).multiplyScalar(8.333333333333334e-11*scale**2),q(),true);
  const anchor=at(initial).sub(vec().copy(object.body.translation()));
  e.world.createImpulseJoint(RAPIER.JointData.prismatic(anchor,vec(),vec(1,0,0)),object.body,slider.body,true);
  e.world.createImpulseJoint(RAPIER.JointData.spherical(at([arm,0,0]),vec()),rocker.body,slider.body,true);
  sliders.push(slider);
 }
 for(const o of[button,...outputs.map(o=>o.object),rocker,...sliders])o.body.recomputeMassPropertiesFromColliders();
 const effectiveMass0=button.body.mass()+sliderMass+rodIz/(inputArm/1000)**2+outputs.reduce((m,{object,arm})=>m+(object.body.mass()+sliderMass)*(arm/inputArm)**2,0);
 const dampingNsPerM=2*Math.sqrt(stiffnessNPerMm*1000*effectiveMass0);
 let requested=0,requestedVelocity=0,forceN=0;
 const actual=()=>initialButton-position(button).y;
 const actualVelocity=()=>-button.body.linvel().y/physical(1);
 function apply(target,velocity){
  requested=target;requestedVelocity=velocity;
  const raw=stiffnessNPerMm*(requested-actual())+dampingNsPerM*(requestedVelocity-actualVelocity())/1000;
  forceN=Math.max(-forceLimitN,Math.min(forceLimitN,raw));
  button.body.addForce(vec(0,-forceN*scale,0),true);
 }
 function snapshot(){return{requestedDepthMm:requested,actualDepthMm:actual(),requestedVelocityMmPerS:requestedVelocity,actualVelocityMmPerS:actualVelocity(),appliedForceN:forceN,forceLimitN,stiffnessNPerMm,dampingNsPerM,effectiveMass0Kg:effectiveMass0,outputs:outputs.map(({object,arm},i)=>({id:object.id,travelMm:position(object).y-initialOutputs[i],ratio:arm/inputArm,residualMm:position(object).y-initialOutputs[i]-actual()*arm/inputArm})),rockerAngleRad:2*Math.atan2(rocker.body.rotation().z,rocker.body.rotation().w)};}
 return{apply,snapshot,actual,rocker,sliders,hinge,forceLimitN,minMass:Math.min(...[button,...outputs.map(o=>o.object),rocker,...sliders].map(o=>o.body.mass()))};
}
