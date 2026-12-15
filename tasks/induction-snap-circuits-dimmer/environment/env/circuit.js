// Generic component network. Voltages/charge, not action names, create transients.
// Source: SC300 #256. Semiconductor and battery constants are disclosed approximations.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function solve(a,b){
 const n=b.length,m=a.map((r,i)=>[...r,b[i]]);
 for(let k=0;k<n;k++){
  let p=k;for(let i=k+1;i<n;i++)if(Math.abs(m[i][k])>Math.abs(m[p][k]))p=i;
  if(Math.abs(m[p][k])<1e-18)throw Error('Singular circuit');[m[k],m[p]]=[m[p],m[k]];
  const d=m[k][k];for(let j=k;j<=n;j++)m[k][j]/=d;
  for(let i=0;i<n;i++)if(i!==k){const s=m[i][k];if(s)for(let j=k;j<=n;j++)m[i][j]-=s*m[k][j];}
 }
 return m.map(r=>r[n]);
}
export class Network{
 constructor(parts){this.parts=parts;this.voltages={};this.capacitors=Object.fromEntries(parts.filter(p=>p.type==='cap').map(p=>[p.id,0]));this.currents={};this.maxResidual=0;this.time=0;}
 step(edges,closed,dt){
  const ids=[...new Set(this.parts.flatMap(p=>p.pins))],parent=Object.fromEntries(ids.map(x=>[x,x]));
  const find=x=>parent[x]===x?x:(parent[x]=find(parent[x]));
  const join=(a,b)=>{if(parent[a]!==undefined&&parent[b]!==undefined)parent[find(a)]=find(b);};
  edges.forEach(([a,b])=>join(a,b));
  for(const p of this.parts)if(p.type==='wire'||p.type==='switch'&&closed[p.id])p.pins.slice(1).forEach(b=>join(p.pins[0],b));
  const roots=[...new Set(ids.map(find))],index=Object.fromEntries(roots.map((r,i)=>[r,i])),node=x=>index[find(x)],n=roots.length;
  const a=Array.from({length:n},()=>Array(n).fill(0)),rhs=Array(n).fill(0);
  for(let i=0;i<n;i++)a[i][i]=1e-8; // physical leakage / floating-network regularization
  function resistor(i,j,g,drive=0){if(i===j)return;a[i][i]+=g;a[j][j]+=g;a[i][j]-=g;a[j][i]-=g;rhs[i]+=drive;rhs[j]-=drive;}
  const nonlinear=[];
  for(const p of this.parts){
   const k=p.pins.map(node),[i,j]=k;
   if(p.type==='resistor')resistor(i,j,1/p.resistance);
   if(p.type==='battery')resistor(i,j,1/.35,p.voltage/.35);
   if(p.type==='cap'){const g=p.capacitance/(dt+p.capacitance*1);resistor(i,j,g,g*this.capacitors[p.id]);}
   if(p.type==='led'||p.type==='pnp')nonlinear.push({p,k});
  }
  let v=roots.map(r=>{const members=ids.filter(x=>find(x)===r);return members.reduce((s,x)=>s+(this.voltages[x]??0),0)/members.length;});
  const semiconductor=(p,k,v)=>{
   if(p.type==='led'){
    const d=v[k[0]]-v[k[1]]-1.75,g=d>0?.1:1e-10,i=d>0?d*.1:0;
    return {currents:[i,-i],jac:[[g,-g],[-g,g]],output:i};
   }
   const [e,b,c]=k,vt=.026,is=1e-13,af=(p.beta??100)/((p.beta??100)+1),ar=.5;
   const ef=Math.exp(clamp((v[e]-v[b])/vt,-40,40)),er=Math.exp(clamp((v[c]-v[b])/vt,-40,40));
   const f=is*(ef-1),r=is*(er-1),gf=is*ef/vt,gr=is*er/vt;
   return {currents:[f-ar*r,-(1-af)*f-(1-ar)*r,r-af*f],
    jac:[[gf,-gf+ar*gr,-ar*gr],[-(1-af)*gf,(1-af)*gf+(1-ar)*gr,-(1-ar)*gr],[-af*gf,af*gf-gr,gr]],output:af*f-r};
  };
  let residual=Infinity;
  for(let iter=0;iter<90;iter++){
   const jac=a.map(r=>r.slice()),f=a.map((r,i)=>r.reduce((s,g,j)=>s+g*v[j],-rhs[i]));
   for(const {p,k}of nonlinear){const z=semiconductor(p,k,v);for(let i=0;i<k.length;i++){f[k[i]]+=z.currents[i];for(let j=0;j<k.length;j++)jac[k[i]][k[j]]+=z.jac[i][j];}}
   residual=Math.max(...f.map(Math.abs));if(residual<1e-8)break;
   const dv=solve(jac,f.map(x=>-x)),scale=Math.min(1,.25/Math.max(...dv.map(Math.abs),1e-15));v=v.map((x,i)=>x+scale*dv[i]);
  }
  if(!Number.isFinite(residual)||residual>1e-4)throw Error(`Circuit failed to converge: ${residual}`);
  this.maxResidual=Math.max(this.maxResidual,residual);ids.forEach(x=>this.voltages[x]=v[node(x)]);
  for(const p of this.parts){const k=p.pins.map(node),dv=v[k[0]]-v[k[1]];
   if(p.type==='cap'){const i=(dv-this.capacitors[p.id])/(1+dt/p.capacitance);this.capacitors[p.id]+=i*dt/p.capacitance;this.currents[p.id]=i;}
   else if(p.type==='resistor')this.currents[p.id]=dv/p.resistance;
   else if(p.type==='battery')this.currents[p.id]=(p.voltage-dv)/.35;
   else if(p.type==='led'||p.type==='pnp')this.currents[p.id]=semiconductor(p,k,v).output;
   else this.currents[p.id]=0;
  }
  this.time+=dt;return this.currents;
 }
 advance(edges,closed,dt){let left=dt;while(left>1e-10){const h=Math.min(.005,left);this.step(edges,closed,h);left-=h;}return this.currents;}
 snapshot(){return{time:this.time,voltages:{...this.voltages},capacitors:{...this.capacitors},currents:{...this.currents},maxResidual:this.maxResidual};}
}

export function sourceNetwork(where='switch'){
 const parts=[{id:'B1a',type:'battery',voltage:3,pins:['p','m']},{id:'B1b',type:'battery',voltage:3,pins:['m','g']},
  {id:'R1',type:'resistor',resistance:100,pins:['p','a']},{id:'D1',type:'led',pins:['a','e']},
  {id:'Q1',type:'pnp',pins:['e','b','g']},{id:'R2',type:'resistor',resistance:1000,pins:['b','x']},
  {id:'R3',type:'resistor',resistance:5100,pins:['x','y']},{id:'S2',type:'switch',pins:['y','g']},
  {id:'C4',type:'cap',capacitance:100e-6,pins:['cp','cn']}];
 const connections={switch:[['cp','y'],['cn','g']],native:[['cp','p'],['cn','x']],equivalent:[['cp','x'],['cn','g']],absent:[]};
 return{parts,edges:connections[where]};
}
