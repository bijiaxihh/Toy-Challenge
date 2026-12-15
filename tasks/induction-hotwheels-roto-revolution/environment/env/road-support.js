// Contacts with the visible road triangles. A tyre's contact line may only
// partly overlap a road edge: keep the actual overlap, not an all-width test.
import {SOLIDS} from './solid.js';
const sub=(a,b)=>a.map((v,i)=>v-b[i]),add=(a,b)=>a.map((v,i)=>v+b[i]),mul=(a,k)=>a.map(v=>v*k),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],norm=a=>mul(a,1/(Math.hypot(...a)||1));
const rotate=(p,a)=>[Math.cos(a)*p[0]+Math.sin(a)*p[2],p[1],-Math.sin(a)*p[0]+Math.cos(a)*p[2]];
const triangles=[],grid=new Map(),CELL=32;
for(const solid of SOLIDS){const v=solid.vertices,ix=solid.indices;for(let i=0;i<ix.length;i+=3){const p=ix.slice(i,i+3).map(j=>v.slice(j*3,j*3+3)),e1=sub(p[1],p[0]),e2=sub(p[2],p[0]),normal=norm(cross(e1,e2));if(Math.hypot(...cross(e1,e2))<1e-10)continue;const lo=[0,1,2].map(j=>Math.min(...p.map(q=>q[j]))),hi=[0,1,2].map(j=>Math.max(...p.map(q=>q[j]))),index=triangles.length;triangles.push({points:p,normal});for(let x=Math.floor(lo[0]/CELL);x<=Math.floor(hi[0]/CELL);x++)for(let y=Math.floor(lo[1]/CELL);y<=Math.floor(hi[1]/CELL);y++)for(let z=Math.floor(lo[2]/CELL);z<=Math.floor(hi[2]/CELL);z++){const k=[x,y,z].join(',');if(!grid.has(k))grid.set(k,[]);grid.get(k).push(index);}}}
// Clip a line in a triangle plane; returns the continuous covered tyre width.
function clipLine(p,axis,points,n){let lo=-2.5,hi=2.5;for(let i=0;i<3;i++){const a=points[i],b=points[(i+1)%3],edge=sub(b,a),inward=cross(n,edge),q=dot(inward,sub(p,a)),d=dot(inward,axis);if(Math.abs(d)<1e-12){if(q< -1e-7)return null;continue;}const at=-q/d;if(d>0)lo=Math.max(lo,at);else hi=Math.min(hi,at);if(lo>hi+1e-8)return null;}return[Math.max(-2.5,lo),Math.min(2.5,hi)];}
function clipRect(p,axis,xlo,xhi,zlo,zhi){let lo=-2.5,hi=2.5;for(const[i,a,b]of[[0,xlo,xhi],[2,zlo,zhi]]){if(Math.abs(axis[i])<1e-12){if(p[i]<a-1e-8||p[i]>b+1e-8)return null;continue;}let x=(a-p[i])/axis[i],y=(b-p[i])/axis[i];if(x>y)[x,y]=[y,x];lo=Math.max(lo,x);hi=Math.min(hi,y);if(lo>hi+1e-8)return null;}return[lo,hi];}
export function roadWheelSupport(pose,angle,{minGap=-.6,maxGap=.6,horizontalOnly=false}={}){
 const up=norm(cross(pose.side,pose.t)),wheels=[];
 for(const axle of[-18,18])for(const lateral of[-11.5,11.5]){
  const center=add(pose.p,add(mul(pose.t,axle),add(mul(up,-3.5),mul(pose.side,lateral)))),p=rotate(center,-angle),side=rotate(pose.side,-angle),bodyUp=rotate(up,-angle),contacts=[];
  function addContact(normal,planePoint,interval,surface,local=true){if(!interval)return;const c=local?p:center,axis=local?side:pose.side,radial=norm(sub(normal,mul(axis,dot(normal,axis)))),base=sub(c,mul(radial,5));for(const e of interval[1]-interval[0]>.05?interval:[(interval[0]+interval[1])/2]){const point=add(base,mul(axis,e)),gap=dot(sub(point,planePoint),normal);if(gap<minGap-1e-8||gap>maxGap+1e-8)continue;contacts.push({point:local?rotate(point,angle):point,normal:local?rotate(normal,angle):normal,gap,surface,coverage:interval.slice()});}}
  // Fixed launchers are horizontal; wheel radius is measured vertically,
  // independent of car pitch. Their visible top is y=48.
  if(up[1]>.5){const n=[0,1,0],radial=norm(sub(n,mul(pose.side,dot(n,pose.side)))),base=sub(center,mul(radial,5));for(const sign of[-1,1]){addContact(n,[0,48,0],clipRect(base,pose.side,sign<0?-710:260,sign<0?-260:710,-27,27),'fixed',false);addContact(n,[0,48,0],clipRect(base,pose.side,sign<0?-780:702,sign<0?-702:780,-15,15),'launcher-plate',false);}}
  const radius=9,lo=p.map(v=>v-radius),hi=p.map(v=>v+radius),ids=new Set();for(let x=Math.floor(lo[0]/CELL);x<=Math.floor(hi[0]/CELL);x++)for(let y=Math.floor(lo[1]/CELL);y<=Math.floor(hi[1]/CELL);y++)for(let z=Math.floor(lo[2]/CELL);z<=Math.floor(hi[2]/CELL);z++)for(const k of grid.get([x,y,z].join(','))??[])ids.add(k);
  for(const k of ids){const t=triangles[k],n=t.normal;if(dot(n,bodyUp)<.5||(horizontalOnly&&n[1]<.999999))continue;const radial=norm(sub(n,mul(side,dot(n,side)))),base=sub(p,mul(radial,5)),projected=sub(base,mul(n,dot(sub(base,t.points[0]),n))),projectedSide=sub(side,mul(n,dot(side,n)));addContact(n,t.points[0],clipLine(projected,projectedSide,t.points,n),'rotor');}
  wheels.push({axle,lateral,center,supported:contacts.length>0,contacts});
 }
 return{all:wheels.every(w=>w.supported),any:wheels.some(w=>w.supported),wheels};
}
