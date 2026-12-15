// Private snapshots author PUBLIC actions for feasibility; not model evidence.
function pick(s,id){const p=s.objects[id].pixel;if(!p)throw Error('Not visible: '+id);return {action:'pick',x:p.x/960,y:p.y/720};}
export default {next(s,c){switch(c.decision??c.step){
 case 1:return pick(s,'handwheel');
 case 2:return {action:'rotate',roll:90};
 case 3:return {action:'release'};
 case 4:return {action:'look',horizontal:145,vertical:8};
 case 5:return pick(s,'back-cover');
 case 6:return {action:'rotate',yaw:110,duration:2};
 case 7:return {action:'release'};
 case 8:return pick(s,'sliding-gear');
 case 9:return {action:'move',away:s.axialOffset,duration:2};
 case 10:return {action:'release'};
 case 11:return pick(s,'windmill');
 case 12:return {action:'move',away:s.outputOffset,duration:2};
 case 13:return {action:'release'};
 case 14:return {action:'front'};
 case 15:return pick(s,'handwheel');
 case 16:return {action:'rotate',roll:450,duration:7};
 case 17:return {action:'release'};
 default:return null;
}}};
