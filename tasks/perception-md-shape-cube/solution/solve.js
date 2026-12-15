import {pick,moveTo} from './controller.js';
const ids=['triangle','clover','square'];
export default {next(s,c){
 const i=Math.floor((c.step-1)/5),phase=(c.step-1)%5;
 if(i>=ids.length)return c.step===16?{action:'wait',duration:1}:null;
 const id=ids[i],p=s.targets[id];
 if(phase===0)return pick(s,id);
 if(phase===1){const a=s.objects[id].position;return {...moveTo(s,id,[a[0],215,a[2]],[0,0,0]),duration:2};}
 if(phase===2)return {...moveTo(s,id,[p[0],215,p[2]],[0,0,0]),duration:2};
 if(phase===3)return {...moveTo(s,id,p,[0,0,0]),duration:2};
 return {action:'release'};
}};
