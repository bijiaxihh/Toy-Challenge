// Closed-cover public assembly. No opening condition is part of scoring.
function pick(s,id){const p=s.objects[id].pixel;if(!p)throw Error('No visible surface: '+id);return {action:'pick',hand:'right',x:p.x/960,y:p.y/720};}
function insert(s,id,z){const p=s.objects[id].position,b=s.objects.base.position;return {action:'move',hand:'right',away:p[2]-(b[2]+z),duration:2};}
export default {next(s,c){const raw=c.decision??c.step;if(raw===4)return {action:'look',horizontal:-18,vertical:-48};const n=raw>4?raw-1:raw;
 if(n===1||n===7)return pick(s,'C');
 if(n===2)return insert(s,'C',88);
 if(n===4)return pick(s,'receiver');
 if(n===5)return {action:'move',hand:'right',right:-s.receiverLocal[0],duration:2};
 if(n===10)return pick(s,'A');
 if(n===13)return pick(s,'B');
 if([8,11,14].includes(n))return insert(s,n===8?'C':n===11?'A':'B',1.8);
 if([3,6,9,12,15].includes(n))return {action:'release',hand:'right'};
 return null;
}};
