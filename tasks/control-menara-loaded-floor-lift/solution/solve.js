import {pick,moveTo} from './controller.js';
export default {next(s,c){
 const n=c.step;
 if(n===1)return pick(s,'crescent');
 if(n===2)return {...moveTo(s,'crescent',[-67,54,-2.5],[90,105,0]),duration:3};
 if(n===3)return {...moveTo(s,'crescent',[-150,54,-2.5],[90,105,0]),duration:4};
 if(n===4)return {...moveTo(s,'crescent',[-150,155,-2.5],[90,105,0]),duration:4};
 if(n===5)return {...moveTo(s,'crescent',[-150,155,-2.5],[90,-10,0]),duration:5};
 if(n===6)return {...moveTo(s,'crescent',[5.8,155,-82],[90,-10,0]),duration:6};
 if(n===7)return {...moveTo(s,'crescent',[5.8,96,-82],[90,-10,0]),duration:4};
 if(n===8)return {...moveTo(s,'crescent',[5.8,89.4,-82],[90,-10,0]),duration:3};
 if(n===9)return {action:'release'};
 if(n===10)return {action:'wait',duration:3};
 return null;
}};
