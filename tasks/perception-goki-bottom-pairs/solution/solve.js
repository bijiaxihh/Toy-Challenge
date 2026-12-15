import {pick,moveTo} from './controller.js';
export default {next(s,c){
 const pieces=['core0','ring0','core1','ring1'],k=Math.floor((c.step-1)/4),phase=(c.step-1)%4;
 if(k>=4)return c.step===17?{action:'wait',duration:3}:null;
 const id=pieces[k],b=s.objects.base.position,level=k<2?13:29;
 const quaternion=s.objects.core0.quaternion,[x,y,z,w]=quaternion,yaw=k===1?Math.atan2(2*(w*y+x*z),1-2*(y*y+x*x))*180/Math.PI:0;
 if(phase===0)return pick(s,id);
 if(phase===1)return {...moveTo(s,id,[b[0],200,b[2]],[0,yaw,0]),duration:3};
 if(phase===2)return {...moveTo(s,id,[b[0],b[1]+level+.08,b[2]],[0,yaw,0]),duration:4};
 return {action:'release'};
}};
