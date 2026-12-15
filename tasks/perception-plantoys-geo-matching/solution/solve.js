import {pick,moveTo} from './controller.js';
export default {next(s,c){
 const ids=s.order,i=Math.floor((c.step-1)/5),phase=(c.step-1)%5;
 if(i>=ids.length)return c.step===ids.length*5+1?{action:'wait',duration:3}:null;
 const id=ids[i],p=s.targets[id],a=s.objects[id].position,h=s.clearance;
 if(phase===0)return pick(s,id);
 if(phase===1)return {...moveTo(s,id,[a[0],h,a[2]],[0,0,0]),duration:2};
 if(phase===2)return {...moveTo(s,id,[p[0],h,p[2]],[0,0,0]),duration:2};
 if(phase===3)return {...moveTo(s,id,p,[0,0,0]),duration:2};
 return {action:'release'};
}};
