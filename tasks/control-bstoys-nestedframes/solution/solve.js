import {pick,moveTo} from './controller.js';
const plan=[['largeBlue',-150,45.08,-20],['largeGreen',-60,45.08,-20],['smallYellow',-160,45,-20],['mediumPurple',-60,44.15,-20],['mediumYellow',-140,135,-20],['smallBlue',-80,128,-20]];
export default {next(s,c){
 let n=c.step-1;
 for(const [id,x,y,z] of plan){
  const count=id==='mediumPurple'?4:3;if(n>=count){n-=count;continue;}
  if(n===0)return pick(s,id);
  if(id==='mediumPurple'&&n===1)return moveTo(s,id,[-60,46,110],[0,0,0]);
  if(n===count-2)return moveTo(s,id,[x,y,z],[0,0,0]);
  return {action:'release'};
 }
 return n===0?{action:'wait',duration:3}:null;
}};
