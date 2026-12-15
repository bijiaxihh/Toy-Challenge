import {pick,moveTo} from './controller.js';
export default {next(s,c){
 const n=c.step;
 if(n===1)return pick(s,'slice0');
 if(n===2)return {...moveTo(s,'slice0',[-150,116,115],[0,0,0]),duration:2};
 if(n===3)return {...moveTo(s,'slice0',[0,116,0],[0,0,0]),duration:2};
 if(n===4)return {...moveTo(s,'slice0',[0,12.08,0],[0,0,0]),duration:4};
 if(n===5)return {action:'release'};
 if(n===6)return pick(s,'slice1');
 if(n===7)return {...moveTo(s,'slice1',[150,116,115],[0,0,0]),duration:2};
 if(n===8)return {...moveTo(s,'slice1',[0,116,0],[0,0,0]),duration:2};
 if(n===9)return {...moveTo(s,'slice1',[0,24.08,0],[0,0,0]),duration:4};
 if(n===10)return {action:'release'};
 if(n===11)return {action:'wait',duration:3};
 return null;
}};
