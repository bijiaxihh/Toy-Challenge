import {pick,moveTo,fromBlue} from './controller.js';
import {H,EDGE} from '../env/wedgit-geometry.js';
export default {next(s,c){const C=2*H-EDGE*Math.SQRT2;
 switch(c.step){
 case 1:return pick(s,'blue');
 case 2:return moveTo(s,'blue',[0,8*H,0],[0,0,45]);
 case 3:return moveTo(s,'blue',[0,4*H+.5,0],[0,0,45]);
 case 4:return {action:'release'};
 case 5:return pick(s,'red');
 case 6:return moveTo(s,'red',[0,22*H,0],[-90,45,0]);
 case 7:return fromBlue(s,'red',[0,H,0],[-90,45,0]);
 case 8:return {action:'release'};
 case 9:return pick(s,'green1','left');
 case 10:return fromBlue(s,'green1',[0,4*H,4*H],[-90,45,0],'left');
 case 11:return fromBlue(s,'green1',[0,C,C],[-90,45,0],'left');
 case 12:return pick(s,'green2','right');
 case 13:return fromBlue(s,'green2',[0,4*H-.8,-4*H],[-90,45,0],'right');
 case 14:return fromBlue(s,'green2',[0,C,-C],[-90,45,0],'right');
 case 15:return {action:'release',hand:'left'};
 case 16:return {action:'release',hand:'right'};
 case 17:return pick(s,'blue');
 case 18:return {action:'move',hand:'right',lift:220,roll:90};
 case 19:return moveTo(s,'blue',[H,5*H-EDGE*Math.SQRT2,0],[0,0,135]);
 case 20:return {action:'release'};
 default:return null;
 }
}};
