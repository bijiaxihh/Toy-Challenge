// The original two outlets at each fork; only the three-position cam inserts
// and their indicator bands are new. The outer bottom paths share one tray.
const FORKS=[[5,3],[3,4],[4,7],[5,6],[6,7],['left','left'],['left','right'],['right','right']];
const P=[1,3,9,27,81,243,729,2187];
export const LOW=0,HIGH=6560;
export const detent=(state,i)=>Math.floor(state/P[i])%3;
export const indexed=(state,i,next)=>state+(next-detent(state,i))*P[i];
export const encode=positions=>positions.reduce((n,p,i)=>n+P[i]*p,0);
export const positions=state=>P.map((_,i)=>detent(state,i));
const corner=i=>[0,2,5,7].includes(i);
export const colour=(i,p)=>p===1?'G':(corner(i)!==(p===2)?'Y':'B');
export const colours=state=>positions(state).map((p,i)=>colour(i,p)).join('');
export const readFace=face=>encode([...face].map((c,i)=>c==='G'?1:(colour(i,0)===c?0:2)));
// Alternating left- and right-handed intermediate noses. The two end sectors
// open the original two paths; a hit indexes *after* the incoming ball commits.
export function destination(i,p){return FORKS[i][p===1?i%2:p/2];}
export function discreteDrop(state,hole){let i=hole,path=[];for(;;){const p=detent(state,i),next=destination(i,p);path.push(i);state=indexed(state,i,(p+1)%3);if(typeof next==='string')return{state,path,exit:next};i=next;}}
// Custom printed patterns selected from breadth-first search of upright drops.
// Ordered by seeds 1..4. The first three also form binary-colour controls.
const CARDS=['YGBYGYGB','YGGYBYBB','GGBYGGGB','BGYYGYGB'];
export function cardFor(seed){const index=((Math.trunc(Number(seed)||0)-1)%CARDS.length+CARDS.length)%CARDS.length;return readFace(CARDS[index]);}
