// Research approximation: bead-chain PBD rope with finite solid contact.
// No route, wrapping, threading, or success flags alter the dynamics.
export const RADIUS=2.2;
// Normalized rope-bead mass is 1; the unchanged stopper/aglet masses are
// 12.5 and 6 2/3. Each hand can support about 1.46 times the whole rope's
// weight. The common spring deflects about 1.37 mm under that whole weight.
const GRIP_STIFFNESS=2000000,GRIP_MAX_FORCE=4000000;
export const FRONT_HOLES=[[-75,170],[-75,280],[65,280]];
export function rearGeometry(seed=1){
 const turn=seed%2===0,center=[0,220,turn?-65:-70],u=turn?[0,0,-1]:[1,0,0],normal=turn?[1,0,0]:[0,0,1];
 const world=(a,y,n=0)=>center.map((v,k)=>v+u[k]*a+normal[k]*n+(k===1?y-220:0));
 return {center,u,normal,rotation:turn?Math.PI/2:0,width:120,height:170,holes:[world(-30,250),world(30,190)],world};
}
export const HOLE_R=14;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const len=a=>Math.hypot(...a);
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
export function sdfBox(p,c,h){const q=p.map((v,i)=>Math.abs(v-c[i])-h[i]);return Math.hypot(...q.map(v=>Math.max(v,0)))+Math.min(Math.max(...q),0);}
function bx(x,y,z,cx,cy,cz,hx,hy,hz){const a=Math.abs(x-cx)-hx,b=Math.abs(y-cy)-hy,c=Math.abs(z-cz)-hz;return Math.hypot(Math.max(a,0),Math.max(b,0),Math.max(c,0))+Math.min(Math.max(a,b,c),0);}
export function solidSdf(p,seed,large=false){
 const x=p[0],y=p[1],z=p[2],turn=seed%2===0,lx=turn?-(z+65):x,lz=turn?x:z+70;
 let front=bx(x,y,z,0,220,0,110,105,5),back=bx(lx,y,lz,0,220,0,60,85,5);
 {const inside=Math.max(HOLE_R-Math.hypot(x+75,y-170),HOLE_R-Math.hypot(x+75,y-280),HOLE_R-Math.hypot(x-65,y-280)),gap=Math.abs(z)-5;front=inside>0&&gap>0&&Math.abs(x)<=110&&Math.abs(y-220)<=105?Math.hypot(inside,gap):Math.max(front,inside);}
 {const inside=Math.max(HOLE_R-Math.hypot(lx+30,y-250),HOLE_R-Math.hypot(lx-30,y-190)),gap=Math.abs(lz)-5;back=inside>0&&gap>0&&Math.abs(lx)<=60&&Math.abs(y-220)<=85?Math.hypot(inside,gap):Math.max(back,inside);}
 let result=Math.min(front,back,y);
 if(y<140){result=Math.min(result,bx(x,y,z,-95,57.5,0,8,57.5,8),bx(x,y,z,95,57.5,0,8,57.5,8),bx(lx,y,lz,-48,67.5,0,8,67.5,8),bx(lx,y,lz,48,67.5,0,8,67.5,8));}

 return result;
}
function initial(seed){
 const g=rearGeometry(seed),path=[[-75,170,22],[-75,170,-10],[-75,280,-10],[-75,280,10],[65,280,10],[65,280,-10],g.world(30,190,20),g.world(30,190,-20),g.world(30,10,-30)];
 const used=path.slice(1).reduce((s,a,i)=>s+len(sub(a,path[i])),0),remaining=730-used,last=path.at(-1);
 path.push(last.map((v,k)=>v-remaining*g.u[k]));return path;
}
export function createRope(seed=1){
 const path=initial(seed),lengths=path.slice(1).map((p,i)=>len(sub(p,path[i]))),L=lengths.reduce((a,b)=>a+b,0),N=Math.ceil(L/2.8)+1,rest=L/(N-1);
 const p=[],old=[],inv=[];let segment=0,along=0;
 for(let i=0;i<N;i++){const s=i*rest;while(segment<lengths.length-1&&s>along+lengths[segment])along+=lengths[segment++];const f=(s-along)/lengths[segment];p.push(path[segment].map((v,k)=>v+(path[segment+1][k]-v)*f));old.push(p[i].slice());inv.push(i===0?.08:i===N-1?.15:1);}
 let t=0,peakStretch=1,iterationsTotal=0,maxIterations=0;const hands={left:null,right:{index:N-1,target:p[N-1].slice()}};
 function radius(i){return i===0?16:i===N-1?3.5:RADIUS;}
 function collision(i){const a=p[i],r=radius(i),d=solidSdf(a,seed,i===0);if(d>=r)return;
  const e=.02,g=[0,1,2].map(k=>{const l=a.slice(),u=a.slice();l[k]-=e;u[k]+=e;return (solidSdf(u,seed,i===0)-solidSdf(l,seed,i===0))/(2*e);}),n=len(g);
  if(n<1e-7){a[2]+=(a[2]>=0?1:-1)*(r-d);return;}const correction=Math.min(r-d,8);for(let k=0;k<3;k++)a[k]+=g[k]/n*correction;
 }
 function closestSegments(a,b,c,d){
  const u=sub(b,a),v=sub(d,c),w=sub(a,c),dot=(x,y)=>x.reduce((s,z,k)=>s+z*y[k],0),A=dot(u,u),B=dot(u,v),C=dot(v,v),D=dot(u,w),E=dot(v,w),den=A*C-B*B;
  let s=den>1e-10?clamp((B*E-C*D)/den,0,1):0,t=C>1e-10?(B*s+E)/C:0;
  if(t<0){t=0;s=A?clamp(-D/A,0,1):0;}else if(t>1){t=1;s=A?clamp((B-D)/A,0,1):0;}
  const delta=a.map((x,k)=>x+s*u[k]-c[k]-t*v[k]);return {s,t,delta,distance:len(delta)};
 }
 function selfContact(){
  const rr=RADIUS*2,mins=p.slice(0,-1).map((a,i)=>a.map((x,k)=>Math.min(x,p[i+1][k])-rr)),maxs=p.slice(0,-1).map((a,i)=>a.map((x,k)=>Math.max(x,p[i+1][k])));
  for(let i=1;i<N-2;i++)for(let j=i+4;j<N-2;j++){
   if(mins[i][0]>maxs[j][0]||mins[j][0]>maxs[i][0]||mins[i][1]>maxs[j][1]||mins[j][1]>maxs[i][1]||mins[i][2]>maxs[j][2]||mins[j][2]>maxs[i][2])continue;
   const q=closestSegments(p[i],p[i+1],p[j],p[j+1]);if(q.distance>=rr||q.distance<1e-9)continue;
   const weights=[1-q.s,q.s,-(1-q.t),-q.t],ids=[i,i+1,j,j+1],den=ids.reduce((v,id,k)=>v+inv[id]*weights[k]**2,0),c=(rr-q.distance)/(q.distance*den);
   for(let n=0;n<4;n++)for(let k=0;k<3;k++)p[ids[n]][k]+=q.delta[k]*c*inv[ids[n]]*weights[n];
  }
  // Large stopper/aglet contacts use full segment distance, not a small-cell grid.
  for(const end of [0,N-1])for(let j=0;j<N-1;j++){
   if(end===0&&j*rest<radius(0)+2*RADIUS)continue;if(end===N-1&&(N-2-j)*rest<radius(end)+2*RADIUS)continue;
   const a=p[end],b=p[j],d=sub(p[j+1],b),ll=d.reduce((v,x)=>v+x*x,0),f=ll?clamp(sub(a,b).reduce((v,x,k)=>v+x*d[k],0)/ll,0,1):0,q=a.map((x,k)=>x-b[k]-f*d[k]),dist=len(q),r=radius(end)+RADIUS;
   if(dist>=r||dist<1e-9)continue;const den=inv[end]+(1-f)**2*inv[j]+f*f*inv[j+1],c=(r-dist)/(dist*den);
   for(let k=0;k<3;k++){p[end][k]+=q[k]*c*inv[end];p[j][k]-=q[k]*c*(1-f)*inv[j];p[j+1][k]-=q[k]*c*f*inv[j+1];}
  }
 }
 function distances(){
  const mass=p.map((v,i)=>{let n=null,q=v.slice(),best=solidSdf(q,seed,i===0)-radius(i);if(i>0&&i<N-1&&best<rest+.1)for(const j of [i-1,i+1])for(const f of [.25,.5,.75]){const a=v.map((x,k)=>x+(p[j][k]-x)*f),d=solidSdf(a,seed)-RADIUS;if(d<best){best=d;q=a;}}if(best<.04){const e=.02,g=[0,1,2].map(k=>{const l=q.slice(),u=q.slice();l[k]-=e;u[k]+=e;return (solidSdf(u,seed,i===0)-solidSdf(l,seed,i===0))/(2*e);}),s=len(g);if(s>1e-8)n=g.map(x=>x/s);}return n;});
  function weighted(i,v){const n=mass[i],d=n?v.reduce((s,x,k)=>s+x*n[k],0):0;return v.map((x,k)=>inv[i]*(x-(n?.995*d*n[k]:0)));}
  let correction;
  for(let pass=0;pass<2;pass++){
   const a=[],b=[],c=[],rhs=[],dirs=[];
   for(let i=0;i<N-1;i++){const d=sub(p[i+1],p[i]),s=len(d),u=d.map(v=>v/Math.max(s,1e-9));dirs.push(u);const m1=weighted(i,u),m2=weighted(i+1,u);b.push(u.reduce((z,v,k)=>z+v*(m1[k]+m2[k]),0)+1e-8);rhs.push(-(s-rest));}
   for(let i=0;i<N-2;i++){const v=weighted(i+1,dirs[i+1]),off=-dirs[i].reduce((z,x,k)=>z+x*v[k],0);c.push(off);a.push(off);}
   for(let i=1;i<N-1;i++){const f=a[i-1]/b[i-1];b[i]-=f*c[i-1];rhs[i]-=f*rhs[i-1];}
   const q=Array(N-1);q[N-2]=rhs[N-2]/b[N-2];for(let i=N-3;i>=0;i--)q[i]=(rhs[i]-c[i]*q[i+1])/b[i];
   const raw=p.map(()=>[0,0,0]);for(let i=0;i<N-1;i++)for(let k=0;k<3;k++){raw[i][k]-=dirs[i][k]*q[i];raw[i+1][k]+=dirs[i][k]*q[i];}
   if(pass===0){let released=false;for(let i=0;i<N;i++)if(mass[i]&&raw[i].reduce((a,v,k)=>a+v*mass[i][k],0)>1e-7){mass[i]=null;released=true;}if(released)continue;}
   correction=raw.map((v,i)=>weighted(i,v));break;
  }
  for(let i=0;i<N;i++){const d=correction[i],f=Math.min(1,2/Math.max(len(d),1e-9));for(let k=0;k<3;k++)p[i][k]+=d[k]*f;}
 }
 function step(dt){t+=dt;for(let i=0;i<N;i++){const a=p[i],o=old[i],v=a.map((x,k)=>(x-o[k])*.96);old[i]=a.slice();for(let k=0;k<3;k++)a[k]+=v[k];a[1]-=9810*dt*dt;}
  // A compliant point grasp applies the same bounded force at every node.
  // XPBD multipliers accumulate within this physical step, not per iteration.
  const gripLambda={left:[0,0,0],right:[0,0,0]},alpha=1/(GRIP_STIFFNESS*dt*dt),limit=GRIP_MAX_FORCE*dt*dt;
  function solveGrips(){for(const [hand,h]of Object.entries(hands))if(h){
   const a=p[h.index],lambda=gripLambda[hand],w=inv[h.index],candidate=lambda.map((v,k)=>v+(h.target[k]-a[k]-alpha*v)/(w+alpha));
   const scale=Math.min(1,limit/Math.max(len(candidate),1e-12));for(let k=0;k<3;k++)candidate[k]*=scale;
   // The 2 mm trust region limits a numerical correction, not the hand force.
   const delta=sub(candidate,lambda),trust=Math.min(1,2/Math.max(w*len(delta),1e-12));
   for(let k=0;k<3;k++){const change=delta[k]*trust;lambda[k]+=change;a[k]+=w*change;}
  }}
  for(let it=0;it<120;it++){
   solveGrips();
   distances();
   for(let i=0;i<N;i++)collision(i);
   for(let i=0;i<N-1;i++)for(const f of [.25,.5,.75]){const q=p[i].map((v,k)=>v+(p[i+1][k]-v)*f),d=solidSdf(q,seed);if(d>=RADIUS+.015)continue;const e=.02,g=[0,1,2].map(k=>{const l=q.slice(),u=q.slice();l[k]-=e;u[k]+=e;return (solidSdf(u,seed)-solidSdf(l,seed))/(2*e);}),n=len(g);if(n<1e-8)continue;const den=(1-f)**2*inv[i]+f*f*inv[i+1],c=(RADIUS+.015-d)/den;for(let k=0;k<3;k++){p[i][k]+=g[k]/n*c*(1-f)*inv[i];p[i+1][k]+=g[k]/n*c*f*inv[i+1];}}
   for(let i=0;i<N;i++)collision(i);
   if(it%6===4||it>=23)selfContact();
   if(it>=23){const stretch=Math.max(...p.slice(1).map((a,i)=>len(sub(a,p[i]))/rest));if(stretch<1.005||it===119){peakStretch=Math.max(peakStretch,stretch);iterationsTotal+=it+1;maxIterations=Math.max(maxIterations,it+1);break;}}
  }
 }
 function advance(seconds){const steps=Math.ceil(seconds*240),dt=seconds/steps;for(let s=0;s<steps;s++)step(dt);}
 function audit(){let segmentPenetration=0;for(let i=0;i<N-1;i++)for(let f=.02;f<1;f+=.02){const q=p[i].map((v,k)=>v+(p[i+1][k]-v)*f);segmentPenetration=Math.max(segmentPenetration,RADIUS-solidSdf(q,seed));}const maxStretch=Math.max(...p.slice(1).map((a,i)=>len(sub(a,p[i]))/rest));let penetration=0;for(let i=0;i<N;i++)penetration=Math.max(penetration,radius(i)-solidSdf(p[i],seed,i===0));return {maxStretch,peakStretch,iterationsTotal,maxIterations,maxSpeed:Math.max(...p.map((a,i)=>len(sub(a,old[i]))*240)),penetration,segmentPenetration,segmentPenetrationUpperBound:Math.max(0,segmentPenetration)+rest*maxStretch*.01,time:t,length:L,N};}
 function move(hand,delta,duration=1){const h=hands[hand];if(!h)return;const start=p[h.index].slice(),target=start.map((x,k)=>x+delta[k]);const steps=Math.ceil(duration*240),dt=duration/steps;for(let s=1;s<=steps;s++){h.target=start.map((x,k)=>x+(target[k]-x)*s/steps);step(dt);}return p[h.index].slice();}
 return {p,old,inv,hands,rest,L,N,seed,advance,step,move,audit,radius};
}
