// Private state is used only to locate the visible rod/fish and read the visible
// spinner. Every returned operation belongs to the ordinary public interface.
let fishId=null;
export default {next(s,c){
 if(c.step===1){const p=s.objects.rod.pixel;return{action:'pick',x:p.x/960,y:p.y/720,hand:'right'};}
 if(c.step>19)return null;
 const stage=(c.step-2)%6;
 if(stage===0){fishId=Object.keys(s.fishColors).find(id=>s.fishColors[id]===s.targetColor&&!s.banked.includes(id));const p=s.objects[fishId].position,r=s.objects.rod.position;return{action:'move',hand:'right',right:p[0]-80-r[0],away:r[2]-p[2],lift:122-r[1],duration:1.5};}
 if(stage===1){const r=s.objects.rod.position;return{action:'move',hand:'right',lift:75-r[1],duration:1.2};}
 if(stage===2)return{action:'move',hand:'right',lift:80,duration:1.5};
 if(stage===3){const p=s.objects[fishId].pixel;return{action:'pick',hand:'left',x:p.x/960,y:p.y/720};}
 if(stage===4){const p=s.objects[fishId].position;return{action:'move',hand:'left',right:s.bag.x-p[0],away:p[2]-(s.bag.z+(s.round-1)*50),lift:45-p[1],duration:1.5};}
 return{action:'release',hand:'left'};
}};
