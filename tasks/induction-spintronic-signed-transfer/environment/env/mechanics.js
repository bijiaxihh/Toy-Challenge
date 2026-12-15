// Independent constrained shaft model. Each row is one native junction:
// lower chain travel = middle travel + upper travel (radii 3:2:1).
export const ports={"P0":[0,12,11],"P1":[12,4,13],"P2":[13,6,8],"N0":[0,14,3],"N1":[14,5,7],"Ap":[4,1,9],"Am":[5,1,8],"Bp":[6,2,10],"Bm":[7,2,9],"Rp":[3,10,11]};
const edges=15,capEdges=[1,2,3],switchEdges=[0,4,5,6,7,8,9,10,11,12,13,14],C=.08;
export const M=Object.values(ports).map(p=>{const r=Array(edges).fill(0);r[p[0]]=1;r[p[1]]=-1;r[p[2]]=-1;return r;});
function nullspace(rows){const a=rows.map(r=>r.slice()),p=[];let n=0;for(let c=0;c<edges;c++){let k=n;for(let j=n;j<a.length;j++)if(Math.abs(a[j][c])>Math.abs(a[k]?.[c]??0))k=j;if(!a[k]||Math.abs(a[k][c])<1e-9)continue;[a[n],a[k]]=[a[k],a[n]];const d=a[n][c];a[n]=a[n].map(x=>x/d);for(let j=0;j<a.length;j++)if(j!==n){const f=a[j][c];a[j]=a[j].map((x,i)=>x-f*a[n][i]);}p.push(c);n++;if(n===a.length)break;}const free=Array.from({length:edges},(_,i)=>i).filter(i=>!p.includes(i));return Array.from({length:edges},(_,i)=>free.map(c=>i===c?1:p.includes(i)?-a[p.indexOf(i)][c]:0));}
const spaces=new Map();function space(mask){if(!spaces.has(mask))spaces.set(mask,nullspace([...M,...switchEdges.flatMap((e,j)=>{if(!(mask&(1<<j)))return[];const r=Array(edges).fill(0);r[e]=1;return[r];})]));return spaces.get(mask);}
function solve(a,b){const d=b.length;a=a.map((r,i)=>[...r,b[i]]);for(let i=0;i<d;i++){let k=i;for(let j=i+1;j<d;j++)if(Math.abs(a[j][i])>Math.abs(a[k][i]))k=j;[a[i],a[k]]=[a[k],a[i]];const v=a[i][i];for(let c=i;c<=d;c++)a[i][c]/=v;for(let r=0;r<d;r++)if(r!==i){const f=a[r][i];for(let c=i;c<=d;c++)a[r][c]-=f*a[i][c];}}return a.map(r=>r[d]);}
// The constrained velocity is affine in source torque. Spend at most the
// reservoir's available energy in this step; back-driving pays the same work
// back into it. A full reservoir dissipates excess incoming work at its limit.
export function finiteSourceStep(a,fullRhs,source,energy,dt){
 const dot=(x,y)=>x.reduce((s,v,i)=>s+v*y[i],0),full=solve(a,fullRhs),qFull=dot(source,full);
 let torque=6,velocity=full;
 if(6*qFull*dt>energy){
  const response=solve(a,source),sigma=dot(source,response),base=qFull-6*sigma,budget=energy/dt;
  if(sigma>0){
   const root=Math.sqrt(base*base+4*sigma*budget);
   torque=base>=0?(budget===0?0:2*budget/(root+base)):(root-base)/(2*sigma);
  }else torque=qFull>0?energy/(qFull*dt):0;
  torque=Math.max(0,Math.min(6,torque));
  velocity=full.map((v,i)=>v+(torque-6)*response[i]);
 }
 return{velocity,torque,work:torque*dot(source,velocity)*dt};
}
export function createMechanics(seed=1){
 let t=0,phase='active',stable=0,energy=20,sourceTorque=6,windTime=-1,windPull=0;const theta=Array(edges).fill(0),q=Array(edges).fill(0),free=[1,1,1,0,1,0,0,0,1,1,1,1],depth=free.slice();
 // Fixed visible wiring; paired-response evidence uses an ordinary source brake intervention.
 const physicalToLogical=Array.from({length:12},(_,i)=>i);
 function tick(dt,setup=false){
  if(windTime>=0){const old=windPull;windTime+=dt;windPull=windTime<.5-1e-10?30*(1-Math.cos(windTime*Math.PI*4)):0;if(windPull>old)energy=Math.min(30,energy+(windPull-old)/6);if(windTime>=.5-1e-10)windTime=-1;}
  for(let j=0;j<switchEdges.length;j++)depth[j]+=Math.sign(free[j]-depth[j])*Math.min(Math.abs(free[j]-depth[j]),dt/0.08);
  const R=Array(edges).fill(.003);R[0]=.12;for(let j=0;j<switchEdges.length;j++)R[switchEdges[j]]+=.035+5000*(1-depth[j])**3;
  const f=Array(edges).fill(0);f[0]=6;for(const e of capEdges)f[e]=-theta[e]/C;
  const locked=depth.reduce((m,x,j)=>m|(x===0?1<<j:0),0),N=space(locked),d=N[0].length;
  const mass=.001;
  const a=Array.from({length:d},(_,i)=>Array.from({length:d},(_,j)=>N.reduce((s,r,e)=>s+r[i]*(mass/dt+R[e])*r[j],0)));
  const b=Array.from({length:d},(_,i)=>N.reduce((s,r,e)=>s+r[i]*(f[e]+mass*q[e]/dt),0)),source=finiteSourceStep(a,b,N[0],energy,dt),nz=source.velocity;sourceTorque=source.torque;
  for(let e=0;e<edges;e++){q[e]=N[e].reduce((s,v,i)=>s+v*nz[i],0);theta[e]+=q[e]*dt;}
  energy=Math.max(0,Math.min(30,energy-source.work));t+=dt;
  const gauges=capEdges.map(e=>theta[e]/C),quiet=Math.max(...q.map(Math.abs))<.012&&windTime<0&&depth.every((x,j)=>x===free[j]);
  const goal=gauges[0]>=1.5&&gauges[0]<=3&&gauges[1]>=-2&&gauges[1]<=-.5&&gauges[2]>=6.5&&gauges[2]<=8.5&&quiet;
  stable=goal?stable+dt:0;if(!setup&&stable>=.75)phase='success';
 }
 // Lawful preparation from zero: charge A/R, share A/B, then series transfer.
 function setup(seconds){for(let i=0;i<Math.round(seconds/.001);i++)tick(.001,true);}
 setup(3);for(const [j,on,seconds]of[[8,0,.25],[0,0,.25],[3,1,1],[1,0,.25],[3,0,.25],[2,0,.25],[4,0,.25],[0,1,.25],[5,1,.25],[6,1,.25],[7,1,1.5],[0,0,1]]){free[j]=on;setup(seconds);}t=0;stable=0;phase='active';
 return{press(physical){free[physicalToLogical[physical]]=1-free[physicalToLogical[physical]];},wind(){if(windTime<0)windTime=0;},advance(dt){for(let r=dt;r>1e-9;){const h=Math.min(.001,r);tick(h);r-=h;}},snapshot(){return{t,phase,stable,energy,sourceTorque,windPull,theta:theta.slice(),q:q.slice(),gauges:capEdges.map(e=>theta[e]/C),free:free.slice(),depth:depth.slice(),physicalToLogical:physicalToLogical.slice(),constraintError:Math.max(...M.map(r=>Math.abs(r.reduce((s,v,i)=>s+v*q[i],0))))};},status(){return{phase,termination:phase==='success'?'All three signed spring tensions are steady in their requested bands':null};},time(){return t;},busy(){return windTime>=0||depth.some((x,j)=>x!==free[j]);}};
}
