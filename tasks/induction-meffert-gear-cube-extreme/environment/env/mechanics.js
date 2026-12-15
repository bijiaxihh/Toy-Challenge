export const RAD=Math.PI/180,D=19.2,H=28.45,BODY=9.25,ROTOR=8.5,INNER=-2,HOUSING_BORE=8.7,BEARING_BACK=-2.2,AXLE=2.1,AXLE_BORE=2.35,BORE_END=4,SHAFT_END=2;
export const COLOURS=['#ff8b32','#ef373d','#f3dc32','#8fce36','#f7f5e9','#268fe2'];
export const FACE_NAMES=['left','right','lower','upper','back','front'];
export const COLOUR_NAMES=['orange','red','yellow','green','white','blue'];
export const DIRS=[[-1,0,0],[1,0,0],[0,-1,0],[0,1,0],[0,0,-1],[0,0,1]];
export const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
export const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export const norm=a=>{const l=Math.hypot(...a);return a.map(v=>v/l);};
export const mul=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];
export const quat=(n,a)=>[...n.map(v=>v*Math.sin(a/2)),Math.cos(a/2)];
export const apply=(q,v)=>{const t=cross(q.slice(0,3),v).map(x=>2*x),u=cross(q.slice(0,3),t);return v.map((x,i)=>x+q[3]*t[i]+u[i]);};
export const inverse=q=>[-q[0],-q[1],-q[2],q[3]];
export const PIECES=[];
for(const x of[-1,0,1])for(const y of[-1,0,1])for(const z of[-1,0,1]){
 const p=[x,y,z],count=p.filter(Boolean).length;if(!count)continue;
 const kind=count===3?'corner':count===1?'centre':y===0?'plain':'gear';
 const axis=norm(p),faces=p.flatMap((v,k)=>v?[k*2+(v>0?1:0)]:[]);
 const zero=p.indexOf(0),u=[0,0,0];if(zero>=0)u[zero]=1;
 PIECES.push({p,kind,axis,faces,u,v:count===2?cross(axis,u):null});
}
export const rotorQ=(s,i)=>mul(s.parts[i].q,quat(PIECES[i].axis,s.parts[i].spin*RAD));
export const centres=PIECES.map((p,i)=>p.kind==='centre'?i:-1).filter(i=>i>=0);
export function selectedNormal(s,face){
 const colour=COLOUR_NAMES.indexOf(face);
 if(colour>=0)return norm(s.parts[centres.find(i=>PIECES[i].faces[0]===colour)].p);
 const wanted=DIRS[FACE_NAMES.indexOf(face)];if(!wanted)return null;
 const index=centres.reduce((best,i)=>dot(norm(s.parts[i].p),wanted)>dot(norm(s.parts[best].p),wanted)?i:best,centres[0]);
 return norm(s.parts[index].p);
}
export function carrierBox(s,i){
 // The native U base reaches the same edge-cell bounds as a plain carrier.
 // Its bore is internal; the occupied outer box corners support this bound.
 const part=s.parts[i];
 return{c:[...part.p],axes:[[1,0,0],[0,1,0],[0,0,1]].map(a=>apply(part.q,a)),half:BODY};
}
export function housingContains(i,point,margin=0){
 if(Math.max(...point.map(Math.abs))>BODY-margin)return false;
 const axis=PIECES[i].axis,along=dot(point,axis),radial=Math.hypot(...point.map((x,k)=>x-axis[k]*along));
 return along<BEARING_BACK-margin||radial>HOUSING_BORE+margin;
}
export function cutClear(s,n){
 // A face cannot be separated through a rigid carrier. These are the same
 // carrier bounds (the U-shell's bore is internal), not an angle latch.
 for(let i=0;i<PIECES.length;i++){
  const b=carrierBox(s,i),c=dot(b.c,n),r=b.axes.reduce((sum,a)=>sum+b.half*Math.abs(dot(a,n)),0);
  for(const plane of[-D/2,D/2])if(c-r<plane-.015&&c+r>plane+.015)return false;
 }
 return true;
}
function boxesOverlap(a,b){
 const axes=[...a.axes,...b.axes];for(const x of a.axes)for(const y of b.axes){const c=cross(x,y);if(Math.hypot(...c)>1e-7)axes.push(norm(c));}
 const delta=a.c.map((x,k)=>x-b.c[k]);
 for(const n of axes){const radius=b.axes.reduce((v,u)=>v+b.half*Math.abs(dot(u,n)),0)+a.axes.reduce((v,u)=>v+a.half*Math.abs(dot(u,n)),0);if(Math.abs(dot(delta,n))>=radius-.02)return false;}
 return true;
}
export function carrierOverlap(s){const boxes=PIECES.map((_,i)=>carrierBox(s,i));for(let i=0;i<boxes.length;i++)for(let j=i+1;j<boxes.length;j++)if(boxesOverlap(boxes[i],boxes[j]))return true;return false;}
export function move(s,face,degrees,contact=true){
 const n=selectedNormal(s,face);if(!n||!Number.isFinite(degrees))return false;
 if(contact&&!cutClear(s,n))return false;
 const ordinary=PIECES.every((p,i)=>p.kind!=='plain'||Math.abs(dot(s.parts[i].p,n))<=D/2);
 const previous=s.parts.map(p=>({p:[...p.p],q:[...p.q],spin:p.spin}));
 for(let i=0;i<PIECES.length;i++){
  const part=s.parts[i],layer=dot(part.p,n),front=layer>D/2,middle=Math.abs(layer)<=D/2;
  const angle=-degrees*RAD*(front?1:middle&&!ordinary?.5:0);
  if(angle){const q=quat(n,angle);part.p=apply(q,part.p);part.q=mul(q,part.q);}
  if(middle&&!ordinary&&PIECES[i].kind==='gear')part.spin+=degrees/3;
 }
 if(contact&&carrierOverlap(s)){s.parts=previous;return false;}
 return true;
}
export function goal(s){
 const normals=Object.fromEntries(centres.map(i=>[PIECES[i].faces[0],norm(s.parts[i].p)]));
 const tolerance=Math.cos(6*RAD);
 for(let i=0;i<PIECES.length;i++)for(const face of PIECES[i].faces){const q=PIECES[i].kind==='gear'?rotorQ(s,i):s.parts[i].q;if(dot(apply(q,DIRS[face]),normals[face])<tolerance)return false;}
 return true;
}
export function solvedState(){return{parts:PIECES.map(p=>({p:p.p.map(v=>v*D),q:[0,0,0,1],spin:0})),time:0,phase:'active',stable:0,view:{azimuth:38,elevation:-12,distance:205}};}
export function initial(seed=1){
 const s=solvedState(),sign=seed===2?-1:1;
 // Jaap phase 2 exchange T, followed by U2 to restore the upper corner frame.
 // Merge T's final U' with U2: DF -> UF -> UB -> DF, with native cog phases.
 for(const[face,angle]of[['right',180],['upper',90],['right',180],['upper',90],['right',180],['upper',90],['right',-180],['upper',90],['right',180],['upper',90],['right',180],['upper',90]])move(s,face,angle*sign,false);
 return s;
}
