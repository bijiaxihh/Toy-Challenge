function pick(s,id){const p=s.pixels[id];if(!p)throw new Error(`No visible grab on ${id}`);return{action:'pick',...p};}
export default{next(s,c){
 const parts=Object.keys(s.wheels),central=parts.find(k=>s.wheels[k].spacing===1),east=parts.find(k=>s.wheels[k].spacing===1.8),south=parts.find(k=>s.wheels[k].small===.6);
 const plan=[()=>({action:'look',horizontal:-30,vertical:-70})];
 for(const[id,x,y,z,pitch]of [[central,0,5.9,1,-90],[east,2.4,5.9,1.8,90],[south,0,3.5,1.3,90]]){
  plan.push(()=>pick(s,id),()=>({action:'move',right:(x-s.wheels[id].x)*10,lift:(y-s.wheels[id].y)*10,away:(s.wheels[id].z-7)*10}),()=>({action:'rotate',pitch}),()=>({action:'move',away:(s.wheels[id].z-z)*10}),()=>({action:'release'}));
 }
 plan.push(()=>pick(s,'input'),()=>({action:'rotate',degrees:2160}),()=>({action:'release'}));
 return plan[c.step-1]?.()??null;
}};
