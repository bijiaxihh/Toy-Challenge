import {pick,moveTo} from './controller.js';
export default {next(s,c){
 const n=c.step;
 if(n===1)return pick(s,'orange');
 if(n===2)return {...moveTo(s,'orange',[-350,405,210],[90,0,0]),duration:4};
 if(n===3)return {...moveTo(s,'orange',[10,405,4],[90,0,0]),duration:4};
 if(n===4)return {...moveTo(s,'orange',[10,355,4],[90,0,0]),duration:2};
 if(n===5)return {...moveTo(s,'orange',[10,349.6,4],[90,0,0]),duration:1.5};
 if(n===6)return {action:'release'};
 if(n===7)return {action:'wait',duration:5};
 return null;
}};
