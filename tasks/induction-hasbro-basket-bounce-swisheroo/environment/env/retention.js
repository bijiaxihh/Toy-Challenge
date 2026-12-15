// A retained ball may rest on another retained ball rather than the tube wall.
// Only real contacts inside the tube can connect it to the tower.
export function supportedInside(world,balls,towerColliders,inside) {
 const eligible=balls.filter(b=>b.body&&b.released&&inside(b));
 const supported=new Set(),links=new Map(eligible.map(b=>[b,new Set()]));
 function touching(a,b){let yes=false;world.contactPair(a,b,m=>{if(m.numSolverContacts()>0)yes=true;});return yes;}
 for(const b of eligible)if(towerColliders.some(c=>touching(b.collider,c)))supported.add(b);
 for(let i=0;i<eligible.length;i++)for(let j=i+1;j<eligible.length;j++){
  const a=eligible[i],b=eligible[j];if(touching(a.collider,b.collider)){links.get(a).add(b);links.get(b).add(a);}
 }
 const queue=[...supported];
 for(let i=0;i<queue.length;i++)for(const b of links.get(queue[i]))if(!supported.has(b)){supported.add(b);queue.push(b);}
 return supported;
}
