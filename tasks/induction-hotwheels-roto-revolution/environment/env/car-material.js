// Actual rendered box/64-sided tyre material, with SAT normals and depth.
const add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),mul=(a,k)=>a.map(v=>v*k),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],length=a=>Math.hypot(...a),norm=a=>mul(a,1/(length(a)||1));
const XYZ=[[1,0,0],[0,1,0],[0,0,1]];
export function createCarMaterial(definitions){
 const material=definitions.map((part,index)=>{
  if(part.kind==='box')return{name:index,vertices:[-1,1].flatMap(x=>[-1,1].flatMap(y=>[-1,1].map(z=>part.p.map((p,i)=>p+[x,y,z][i]*part.size[i]/2)))),faces:XYZ,edges:XYZ};
  const ring=Array.from({length:64},(_,i)=>{const a=i*2*Math.PI/64;return[part.radius*Math.cos(a),part.radius*Math.sin(a),0];}),edges=ring.map((p,i)=>sub(ring[(i+1)%64],p));
  return{name:index,vertices:[-1,1].flatMap(side=>ring.map(p=>add(part.p,[p[0],p[1],side*part.height/2]))),faces:[XYZ[2],...edges.map(e=>cross(XYZ[2],e))],edges:[XYZ[2],...edges]};
 });
 function parts(pose,onlyName=null){
  const axes=[pose.t,norm(cross(pose.side,pose.t)),pose.side],rotate=v=>[0,1,2].map(i=>v[0]*axes[0][i]+v[1]*axes[1][i]+v[2]*axes[2][i]);
  return material.filter(p=>onlyName===null||p.name===onlyName).map(part=>{const vertices=part.vertices.map(v=>add(pose.p,rotate(v)));return{name:part.name,vertices,faces:part.faces.map(rotate),edges:part.edges.map(rotate),low:[0,1,2].map(i=>Math.min(...vertices.map(v=>v[i]))),high:[0,1,2].map(i=>Math.max(...vertices.map(v=>v[i])))};});
 }
 function contact(a,b,options){let deepest=null;for(const A of parts(a))for(const B of parts(b)){const h=partContact(A,B,options);if(h&&(!deepest||h.depth>deepest.depth))deepest=h;}return deepest;}
 return{parts,contact};
}
export function partRange(part,axis){const v=part.vertices.map(p=>dot(p,axis));return[Math.min(...v),Math.max(...v)];}
export function partContact(a,b,{allAxes=false}={}){
 for(let i=0;i<3;i++)if(a.high[i]<=b.low[i]||b.high[i]<=a.low[i])return null;
 let depth=Infinity,normal=null;const candidates=[],tested=[];
 for(let axis of [...a.faces,...b.faces,...a.edges.flatMap(e=>b.edges.map(f=>cross(e,f)))]){
  const magnitude=length(axis);if(magnitude<1e-9)continue;axis=mul(axis,1/magnitude);if(tested.some(n=>Math.abs(dot(n,axis))>1-1e-12))continue;tested.push(axis);
  let aLow=Infinity,aHigh=-Infinity,bLow=Infinity,bHigh=-Infinity;
  for(const p of a.vertices){const q=dot(p,axis);aLow=Math.min(aLow,q);aHigh=Math.max(aHigh,q);}
  for(const p of b.vertices){const q=dot(p,axis);bLow=Math.min(bLow,q);bHigh=Math.max(bHigh,q);}
  const forward=aHigh-bLow,backward=bHigh-aLow;if(forward<=0||backward<=0)return null;
  const gap=Math.min(forward,backward),oriented=forward<=backward?axis:mul(axis,-1);if(allAxes){candidates.push({depth:forward,normal:axis},{depth:backward,normal:mul(axis,-1)});}if(gap<depth){depth=gap;normal=oriented;}
 }
 return{depth,normal,parts:[a.name,b.name],...(allAxes?{candidates}:{})};
}
