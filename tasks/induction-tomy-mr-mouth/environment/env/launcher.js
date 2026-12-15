import {quatY,quatX,multiply,rotate} from './geometry.js';
export const L=Object.freeze({pivot:{x:0,y:1.1,z:3.2},rest:-.65,cock:-1.12,press:.5,load:{x:0,y:.075,z:-.65}});
export const HAND_PARTS=[
 {id:'hand-palm',shape:'box',size:[.62,.06,.90],position:{x:0,y:0,z:-.45}},
 {id:'finger-edge',shape:'box',size:[.62,.12,.045],position:{x:0,y:.07,z:-.88}},
 ...[-1,1].map(sign=>({id:'side-guide-'+sign,shape:'box',size:[.035,.10,.84],position:{x:sign*.30,y:.06,z:-.45}}))
];
export function launchPose(id){const yaw=quatY(id*Math.PI/2),pivot=rotate(L.pivot,yaw),rotation=multiply(yaw,quatX(L.rest)),r=rotate(L.load,rotation);return{pivot,rotation,position:{x:pivot.x+r.x,y:pivot.y+r.y,z:pivot.z+r.z},yaw};}
export function responseFor(seed){return[{k:3.2,d:.03},{k:4.5,d:.03}][Math.abs(Math.trunc(seed)-1)%2];}
export function makeLauncher(R,world,attach,id){
 const pose=launchPose(id),mount=world.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(...Object.values(pose.pivot)).setRotation(pose.yaw));
 const body=world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(...Object.values(pose.pivot)).setRotation(pose.rotation).setCanSleep(false).setCcdEnabled(true));
 const colliders=HAND_PARTS.map(p=>attach({...p,id:p.id+'-'+id,density:.65},body,'hand'));
 const joint=world.createImpulseJoint(R.JointData.revolute({x:0,y:0,z:0},{x:0,y:0,z:0},{x:1,y:0,z:0}),mount,body,true);joint.setContactsEnabled(false);joint.setLimits(L.cock-.02,L.rest);joint.configureMotorModel(R.MotorModel.ForceBased);joint.configureMotorPosition(L.rest,20,.5);
 return{body,joint,colliders,update(t,pressAt,response){if(pressAt===null){joint.configureMotorPosition(L.rest,20,.5);return;}const age=t-pressAt;if(age<L.press){const u=Math.max(0,age/L.press),e=u*u*(3-2*u);joint.configureMotorPosition(L.rest+(L.cock-L.rest)*e,20,.5);}else joint.configureMotorPosition(L.rest+.1,response.k,response.d);}};
}
