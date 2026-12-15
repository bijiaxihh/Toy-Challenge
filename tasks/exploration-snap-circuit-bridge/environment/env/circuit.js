// Ideal conductive links and two ordinary 30-ohm filament lamps.
// Terminal ownership comes from visible fixed wiring, never bridge identity.
export const NODES=['P','A','B','C','D','N'];
export const COLORS={P:'#d94c43',A:'#e99330',B:'#62a348',C:'#329ccb',D:'#9667b9',N:'#343c45'};
export const X=[-72,-24,24,72],Z=[-52,0,52];
export function wiring(seed){
 if(seed===1)return [['N','A','P','D'],['C','N','B','D'],['B','A','P','C']];
 let state=(Math.imul(seed|0,1664525)+1013904223)>>>0;
 const random=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
 for(let trial=0;trial<4000;trial++){
  const a=[...NODES,...NODES];for(let i=a.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}
  const rows=[a.slice(0,4),a.slice(4,8),a.slice(8,12)];if(rows.some(r=>new Set(r).size<4))continue;
  const plan=bestPlan(rows);if(plan&&plan.changed>=2)return rows;
 }
 throw Error('No valid wiring trainer layout for this seed');
}
export function solveCircuit(edges,power=true,supply=['P','N']){
 const nodes=[...new Set([...NODES,...edges.flat(),...supply])];
 const parent=Object.fromEntries(nodes.map(n=>[n,n]));
 const root=n=>parent[n]===n?n:(parent[n]=root(parent[n]));
 for(const [a,b] of edges)if(a in parent&&b in parent)parent[root(a)]=root(b);
 const p=root(supply[0]),n=root(supply[1]),a=root('A'),b=root('B'),c=root('C'),d=root('D');
 if(!power||p===n)return {currents:[0,0],short:power&&p===n,voltages:{},groups:Object.fromEntries(nodes.map(k=>[k,root(k)]))};
 const loads=[[a,b,30],[c,d,30]],adj={};for(const[u,v]of loads){(adj[u]??=[]).push(v);(adj[v]??=[]).push(u);}
 const reachable=new Set([p,n]);const queue=[p,n];while(queue.length){for(const v of adj[queue.shift()]??[])if(!reachable.has(v)){reachable.add(v);queue.push(v);}}
 const unknown=[...new Set(nodes.map(root))].filter(k=>k!==p&&k!==n&&reachable.has(k));
 const mat=unknown.map(()=>Array(unknown.length+1).fill(0));const voltage={[p]:3,[n]:0};
 for(let i=0;i<unknown.length;i++)for(const[u,v,r]of loads){const k=unknown[i];if(u===v||k!==u&&k!==v)continue;const other=k===u?v:u,g=1/r;mat[i][i]+=g;const j=unknown.indexOf(other);if(j>=0)mat[i][j]-=g;else mat[i][unknown.length]+=g*(voltage[other]??0);}
 for(let col=0;col<unknown.length;col++){let row=col;for(let k=col+1;k<unknown.length;k++)if(Math.abs(mat[k][col])>Math.abs(mat[row][col]))row=k;[mat[row],mat[col]]=[mat[col],mat[row]];const pivot=mat[col][col];if(Math.abs(pivot)<1e-12)continue;for(let j=col;j<=unknown.length;j++)mat[col][j]/=pivot;for(let i=0;i<unknown.length;i++)if(i!==col){const f=mat[i][col];for(let j=col;j<=unknown.length;j++)mat[i][j]-=f*mat[col][j];}}
 unknown.forEach((k,i)=>voltage[k]=mat[i][unknown.length]);
 const currents=loads.map(([u,v,r])=>reachable.has(u)&&reachable.has(v)?Math.abs((voltage[u]??0)-(voltage[v]??0))/r:0);
 return {currents,short:false,voltages:Object.fromEntries(nodes.map(k=>[k,voltage[root(k)]??null])),groups:Object.fromEntries(nodes.map(k=>[k,root(k)]))};
}

export const PLACEMENTS=[
 ...Array.from({length:3},(_,r)=>Array.from({length:3},(_,c)=>({cells:[[r,c],[r,c+1]],center:[(X[c]+X[c+1])/2,17.5,Z[r]],yaw:0}))).flat(),
 ...Array.from({length:2},(_,r)=>Array.from({length:4},(_,c)=>({cells:[[r,c],[r+1,c]],center:[X[c],17.5,(Z[r]+Z[r+1])/2],yaw:90}))).flat()
];
const permutations=[[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]];
const initial=[1,4,7];
export function bestPlan(rows){
 let best=null;
 for(let a=0;a<PLACEMENTS.length;a++)for(let b=a+1;b<PLACEMENTS.length;b++)for(let c=b+1;c<PLACEMENTS.length;c++){
  const slots=[a,b,c],edges=slots.map(i=>PLACEMENTS[i].cells.map(([r,k])=>rows[r][k]));
  if(!solveCircuit(edges,true).currents.every(v=>v>.035))continue;
  for(const perm of permutations){const assigned=perm.map(i=>slots[i]),changed=assigned.filter((s,i)=>s!==initial[i]).length,turns=assigned.filter(s=>PLACEMENTS[s].yaw).length;
   if(!best||changed<best.changed||changed===best.changed&&turns<best.turns)best={assigned,changed,turns,placements:assigned.map(s=>PLACEMENTS[s])};
  }
 }
 return best;
}
