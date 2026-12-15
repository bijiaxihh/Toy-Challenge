// Ordinary, collision-checked pick/carry/release operations only.
// The private reference uses projected ball centers, never a port or route macro.
export default{next(s){
 if(s.phase!=='active')return null;
 const n=s.actions,at=id=>s.balls.find(b=>b.id===id)?.p,pick=id=>({action:'pick',...s.pixels[id]});
 if(n<10){const id=n<5?51:52,entry=n<5?4:1,k=n%5,q=at(id);if(k===0)return pick(id);if(k===1)return{action:'move',dy:.9,dz:.9};if(k===2)return{action:'move',dx:(entry-3.5)*1.1-q.x,dy:7.6-q.y,dz:5-q.z};if(k===3)return{action:'move',dz:.344-q.z};return{action:'release'};}
 if(n<14)return{action:'wait'};
 const id=s.outputs[0],q=at(id);if(id===undefined)throw Error('Reference expected the actual output in the collector.');
 if(n===14)return pick(id);
 if(n===15){const lift=(8-(q.y+q.z)*Math.SQRT1_2)*Math.SQRT1_2;return{action:'move',dy:lift,dz:lift};}
 if(n===16)return{action:'move',dx:6-q.x,dy:5.255+3.75*Math.SQRT1_2-q.y,dz:3.145-1.75*Math.SQRT1_2-q.z};
 if(n===17)return{action:'release'};
 return null; // The framework settles the final release without more decisions.
}};
