import * as T from './vendor/three.module.js';
import R from './vendor/rapier.mjs';
await R.init();
export {T};
export const D=Math.PI/180,V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),Q=()=>new T.Quaternion(),rot=(a,d)=>Q().setFromAxisAngle(V(...{x:[1,0,0],y:[0,1,0],z:[0,0,1]}[a]),d*D),clone=p=>JSON.parse(JSON.stringify(p));
const red=0xc8342e,blue=0x2466ad,silver=0xabb4bc,dark=0x202b36;
const definitions=[],nodes={},shapeCache=new Map();
const node=(id,parent,p,joint=null)=>nodes[id]={id,parent,p:V(...p),joint};
node('torso',null,[0,0,0]);node('head','torso',[0,78,0],{type:'slide',axis:'y',range:[0,19]});node('cap','torso',[0,91,-13.3],{type:'hinge',axis:'x',range:[-280,10]});
node('fold','torso',[0,54,0],{type:'hinge',axis:'x',range:[-15,100]});node('waist','fold',[0,0,0],{type:'hinge',axis:'y',range:[-190,190]});node('pelvis','waist',[0,0,0]);
for(const s of [-1,1]){
 node('shoulder'+s,'torso',[s*17,81,0],{type:'ball'});node('elbow'+s,'shoulder'+s,[0,-15,0],{type:'ball'});node('fist'+s,'elbow'+s,[0,-20,4.7],{type:'hinge',axis:'x',range:[-10,100]});
 node('wheelpanel'+s,'torso',[s*13,55,-5],{type:'hinge',axis:'x',range:[-10,190]});
 node('hip'+s,'pelvis',[s*8,-4,0],{type:'ball'});node('knee'+s,'hip'+s,[0,-18,0],{type:'ball'});
}
const add=(n,id,kind,p,size,color,extra={})=>{const d={n,id:n+'-'+id,kind,p:V(...p),q:Q(),size,color,...extra};definitions.push(d);return d;};
const box=(n,id,p,h,color,bevel=.3)=>add(n,id,'box',p,h,color,{bevel});
const ball=(n,id,p,r,color,bearingFor=[])=>add(n,id,'ball',p,[r],color,{bearingFor});
const cylinder=(n,id,p,r,h,color,axis='y',extra={})=>{const d=add(n,id,'cylinder',p,[r,h],color,extra);d.q=axis==='x'?rot('z',90):axis==='z'?rot('x',90):Q();return d;};
// Convex sectors preserve a real through-hole in a thin rectangular wall.
function plateHole(n,id,x0,x1,y0,y1,cx,cy,r,z0,z1,color,orientation=null){
 const aa=new Set(Array.from({length:20},(_,i)=>i*Math.PI/10));for(const x of[x0,x1])for(const y of[y0,y1])aa.add((Math.atan2(y-cy,x-cx)+Math.PI*2)%(Math.PI*2));const angles=[...aa].sort((a,b)=>a-b);
 const ray=a=>{const co=Math.cos(a),si=Math.sin(a),ts=[];if(co>1e-8)ts.push((x1-cx)/co);if(co<-1e-8)ts.push((x0-cx)/co);if(si>1e-8)ts.push((y1-cy)/si);if(si<-1e-8)ts.push((y0-cy)/si);const t=Math.min(...ts);return[cx+t*co,cy+t*si];};
 for(let i=0;i<angles.length;i++){const a=angles[i],b=angles[(i+1)%angles.length],poly=[[cx+r*Math.cos(a),cy+r*Math.sin(a)],ray(a),ray(b),[cx+r*Math.cos(b),cy+r*Math.sin(b)]],verts=[];for(const z of[z0,z1])for(const [x,y]of poly)verts.push(x,y,z);const indices=[0,2,1,0,3,2,4,5,6,4,6,7];for(let j=0;j<4;j++){const k=(j+1)%4;indices.push(j,k,4+k,j,4+k,4+j);}const d=add(n,id+i,'convex',[0,0,0],[],color,{verts,indices});if(orientation)d.q=orientation;}
}
// Cab is a shell with a genuine head cavity; it is never a merged lower chassis.
box('torso','chest',[0,82,10.5],[12,8,1.5],red,.7);box('torso','abdomen',[0,64,10],[9.7,10,1.6],red,.6);box('torso','bottom-grille',[0,64,12.2],[5.3,7,.8],silver,.4);
for(const s of[-1,1]){box('torso','window'+s,[s*5.7,82,12.2],[4.8,5.5,.35],0x96dbe4,.45);box('torso','frame'+s,[s*8,73,7.2],[1,15,1.1],red,.2);box('torso','head-guide'+s,[s*6.2,81,1],[.5,8,3],0x808991,.15);box('torso','cab-side'+s,[s*11.1,82,7],[.9,8,2],red,.4);box('torso','headlight'+s,[s*8,56,12.2],[2,1.15,.5],0xffedbe,.3);cylinder('torso','shoulder-bearing'+s,[s*13,81,0],2.4,3.5,silver,'x',{bearingFor:['shoulder'+s]});}
box('torso','bridge',[0,67,7.2],[9,1,1.1],red,.2);box('torso','rear-engine',[0,78,-9.7],[5.8,6,1.5],silver,.5);for(const s of[-1,1]){box('torso','engine-column'+s,[s*7.5,78,-9.5],[1.4,6,2.2],silver,.3);for(let y=74;y<=83;y+=2)box('torso','engine-rib'+s+'-'+y,[s*7.5,y,-11.9],[1.7,.4,.35],0x697885,.2);}for(let y=59;y<=69;y+=1.4)box('torso','grille'+y,[0,y,13.1],[4.7,.25,.25],0x647482,.15);
box('head','helmet',[0,0,0],[4.5,5.8,3.7],blue,.8);box('head','neck',[0,-7,0],[1.9,2,1.9],silver,.4);box('head','mask',[0,-1.4,3.8],[3.0,2.35,.8],silver,.45);for(const s of[-1,1]){box('head','ear'+s,[s*4.65,1,0],[.7,5.3,1.1],blue,.25);box('head','eye'+s,[s*1.65,1.8,4.0],[1.2,.55,.35],0x8fe6f0,.15);}
box('cap','panel',[0,0,11.65],[9,.85,11.65],red,.5);cylinder('torso','cap-bearing',[0,91,-13.3],1.8,8,silver,'x',{bearingFor:['cap']});
box('pelvis','belt',[0,-1,0],[5.7,2.3,4],silver,.6);box('pelvis','crotch',[0,-4,0],[2.5,3,3],silver,.5);cylinder('torso','fold-bearing',[0,54,0],2.4,6.8,silver,'x',{bearingFor:['fold','waist','pelvis']});
for(const s of[-1,1]){
 const a='shoulder'+s,f='elbow'+s,h='fist'+s,t='hip'+s,l='knee'+s,w='wheelpanel'+s;
 ball(a,'joint',[0,0,0],2.5,silver,['torso']);box(a,'shoulder',[s*2.6,.5,-4],[4.3,7.3,8.7],red,.65);box(a,'shaft',[0,-10,0],[1.7,4.5,1.7],silver,.3);ball(a,'elbow-ball',[0,-15,0],2.7,red,[f]);cylinder(a,'stack',[s*6.9,5,-1],.9,5,silver,'y');
 box(f,'cheekL',[-5.7,-11.8,0],[.55,8.2,4.5],red,.35);box(f,'cheekR',[5.7,-11.8,0],[.55,8.2,4.5],red,.35);box(f,'front',[0,-11.8,4.1],[5.2,8.2,.45],red,.25);
 box(f,'socket',[0,-3.0,0],[4.3,.5,3.5],red,.3);plateHole(f,'port',-5.2,5.2,-20,-3.8,s*3,-14,1.8,-4.6,-3.8,red);
 // Fingers/thumbs remain one rigid fist on its native folding hinge.
 box(h,'palm',[0,-4,-2.3],[4.15,2.8,2.5],blue,.6);box(h,'thumb',[s*4.0,-3.3,-.8],[.8,1.4,1.3],blue,.4);for(let j=0;j<3;j++)box(h,'finger'+j,[-2.7+j*2.5,-5.2,.2],[1,1.6,.4],blue,.25);cylinder(h,'wrist',[0,0,0],1.8,3.9,blue,'x',{bearingFor:[f]});
 ball('pelvis','hip-bearing'+s,[s*8,-4,0],3.2,silver,[t]);box(t,'thigh',[0,-8.9,0],[4.7,6.6,5.2],silver,.6);box(t,'hip-stem',[0,-2,0],[2.1,3,2.1],silver,.3);ball(t,'knee-ball',[0,-18,0],3.1,silver,[l]);cylinder(t,'peg',[s*3.5,-10,7],1.3,1.8,silver,'z');
 // Shin backs are hollow; foot is a fixed part of the lower leg, not a new ankle.
 box(l,'front',[0,-13,5.8],[7.8,13,.65],blue,.4);box(l,'outer-wall',[s*7.3,-13,0],[.5,13,5.2],blue,.3);
 if(s===1){box(l,'inner-wall',[-7.3,-13,0],[.5,13,5.2],blue,.3);box(l,'join-tab',[-8.25,-16,0],[.75,.9,.9],blue,.15);}else{
  box(l,'inner-top',[7.3,-7.15,0],[.5,7.15,5.2],blue,.3);box(l,'inner-bottom',[7.3,-21.85,0],[.5,4.15,5.2],blue,.3);box(l,'inner-front',[7.3,-16,3.45],[.5,1.7,1.75],blue,.2);box(l,'inner-back',[7.3,-16,-3.45],[.5,1.7,1.75],blue,.2);
 }
 box(l,'foot',[0,-26.5,2.5],[7.8,1.4,7.4],blue,.55);box(l,'knee-socket',[0,-2.7,0],[5,.6,3.4],blue,.3);
 for(let j=0;j<4;j++)box(l,'vent'+j,[0,-9-j*3.1,6.6],[5.7,.7,.5],silver,.25);
 for(const yy of[-8,-20]){cylinder(l,'wheel'+yy,[s*10,yy,-6],6.9,1.65,dark,'x');cylinder(l,'hub'+yy,[s*11.7,yy,-6],3.5,.2,silver,'x');}
 // The wheel-bearing panel moves only about its cab-mounted transverse hinge.
 box(w,'plate',[s*2.5,-6.5,4.2],[2.5,7.6,1],red,.45);box(w,'fender',[s*2.5,1.3,5],[2,.8,7.2],red,.35);box(w,'mount',[s*1.7,-.5,1.8],[1.6,1.6,3.3],red,.3);cylinder(w,'wheel',[s*5,-7,5],6.9,1.65,dark,'x');cylinder(w,'hub',[s*6.7,-7,5],3.5,.2,silver,'x');cylinder('torso','panel-bearing'+s,[s*13,55,-5],1.2,1.5,silver,'x',{bearingFor:[w]});
}
const quat=arr=>new T.Quaternion().fromArray(arr);
export function robot(){const p={head:19,cap:-270,fold:0,waist:0};for(const s of[-1,1]){p['shoulder'+s]=rot('z',s*15).multiply(rot('x',-8)).toArray();p['elbow'+s]=Q().toArray();p['fist'+s]=0;p['hip'+s]=rot('z',s*5).toArray();p['knee'+s]=Q().toArray();p['wheelpanel'+s]=180;}return p;}
export function vehicle(){const p=robot();p.head=0;p.cap=0;p.fold=90;p.waist=180;for(const s of[-1,1]){const sq=rot('z',-s*Math.asin(2.5/15)/D);p['shoulder'+s]=sq.toArray();p['elbow'+s]=sq.clone().invert().multiply(rot('x',90).multiply(rot('y',180))).toArray();p['fist'+s]=90;p['hip'+s]=Q().toArray();p['knee'+s]=Q().toArray();p['wheelpanel'+s]=0;}return p;}
export function scene(p){const transforms={};for(const n of Object.values(nodes)){const parent=n.parent?transforms[n.parent]:{c:V(),q:Q()},c=n.p.clone().applyQuaternion(parent.q).add(parent.c);let q=Q();if(n.joint){const value=p[n.id];if(n.joint.type==='ball')q=quat(value);else if(n.joint.type==='hinge')q=rot(n.joint.axis,value);else c.add(V(0,value,0).applyQuaternion(parent.q));}transforms[n.id]={c,q:parent.q.clone().multiply(q)};}
 const parts=definitions.map(d=>{const n=transforms[d.n];return {...d,c:d.p.clone().applyQuaternion(n.q).add(n.c),q:n.q.clone().multiply(d.q)};});return {parts,transforms};}
export function manipulate(p,id,ax,delta){const n=nodes[id],out=clone(p);if(!n?.joint)return {pose:out,error:'请选择可以转动的关节。'};const j=n.joint;if(j.type==='ball')out[id]=quat(p[id]).multiply(rot(ax,delta)).normalize().toArray();else{if(j.axis!==ax)return{pose:out,error:'这个部件只沿所显示的轴运动。'};out[id]=Math.max(j.range[0],Math.min(j.range[1],p[id]+delta));}return{pose:out};}
function physical(d){let sh=shapeCache.get(d.id);if(sh)return sh;if(d.kind==='box'){const r=d.bevel??0;sh=r?new R.RoundCuboid(...d.size.map(x=>Math.max(.01,x-r)),r):new R.Cuboid(...d.size);}else if(d.kind==='ball')sh=new R.Ball(d.size[0]);else if(d.kind==='cylinder')sh=new R.Cylinder(d.size[1],d.size[0]);else sh=new R.ConvexPolyhedron(new Float32Array(d.verts));shapeCache.set(d.id,sh);return sh;}
const radii=new Map();const radius=d=>{if(radii.has(d.id))return radii.get(d.id);const r=d.kind==='box'?Math.hypot(...d.size):d.kind==='ball'?d.size[0]:d.kind==='cylinder'?Math.hypot(...d.size):Math.max(...Array.from({length:d.verts.length/3},(_,i)=>Math.hypot(...d.verts.slice(i*3,i*3+3))));radii.set(d.id,r);return r;};
function ignored(a,b){return a.n===b.n||(a.bearingFor??[]).includes(b.n)||(b.bearingFor??[]).includes(a.n);}
export function contacts(p){const {parts}=scene(p),bad=[];for(let i=0;i<parts.length;i++)for(let j=i+1;j<parts.length;j++){const a=parts[i],b=parts[j];if(ignored(a,b)||a.c.distanceTo(b.c)>radius(a)+radius(b)+.05)continue;const c=physical(a).contactShape(a.c,a.q,physical(b),b.c,b.q,.05);if(c&&c.distance<-.002)bad.push({a:a.id,b:b.id,depth:-c.distance});}bad.sort((a,b)=>b.depth-a.depth);return{clear:!bad.length,deepest:bad[0]?.depth??0,contacts:bad.slice(0,16)};}
export function interpolate(a,b,t){const p=clone(a);for(const [id,n]of Object.entries(nodes))if(n.joint)p[id]=n.joint.type==='ball'?quat(a[id]).slerp(quat(b[id]),t).toArray():a[id]+(b[id]-a[id])*t;return p;}
export function sweep(a,b,{surfaceStep=.18}={}){let bound=0;for(const [id,n]of Object.entries(nodes))if(n.joint){const d=n.joint.type==='ball'?quat(a[id]).angleTo(quat(b[id])):Math.abs(a[id]-b[id])*(n.joint.type==='slide'?1:D);bound+=d*(n.joint.type==='slide'?1:['fold','waist'].includes(id)?75:id.startsWith('shoulder')?49:id.startsWith('hip')?58:id.startsWith('knee')?38:33);}const count=Math.max(1,Math.ceil(bound/surfaceStep));let last=clone(a);for(let k=0;k<=count;k++){const p=interpolate(a,b,k/count),c=contacts(p);if(!c.clear)return{clear:false,pose:last,at:k/count,checked:k+1,contact:c};last=p;}return{clear:true,pose:clone(b),checked:count+1,contact:{clear:true,contacts:[]}};}
export const jointInfo=()=>Object.fromEntries(Object.values(nodes).filter(n=>n.joint).map(n=>[n.id,n.joint]));
export function status(p){
 const {transforms:g}=scene(p),head=g.head.c.y>94,fold=Math.abs(p.fold)<16,waist=Math.cos(p.waist*D)>.92;
 // The fixed goal shows the solid forearm fronts and shin grilles facing with
 // the chest. Downward limbs alone also admit a 180-degree axial reversal.
 // Use the anatomical front half-space, preserving the existing bend tolerances.
 const chestFront=V(0,0,1).applyQuaternion(g.torso.q);
 const facesForward=t=>V(0,0,1).applyQuaternion(t.q).dot(chestFront)>0;
 const arms=[-1,1].every(s=>{const el=g['elbow'+s],w=g['fist'+s],down=V(0,-1,0).applyQuaternion(el.q);return facesForward(el)&&down.y<-.55&&w.c.y<g['shoulder'+s].c.y-20&&Math.abs(p['fist'+s])<35;});
 const legs=[-1,1].every(s=>{const knee=g['knee'+s],foot=V(0,-27,2.5).applyQuaternion(knee.q).add(knee.c);return facesForward(knee)&&foot.y<g['hip'+s].c.y-38&&V(0,-1,0).applyQuaternion(knee.q).y<-.65;});
 const feet=[-1,1].map(s=>V(0,-26.5,2.5).applyQuaternion(g['knee'+s].q).add(g['knee'+s].c));
 const separate=feet[0].distanceTo(feet[1])>20,cap=V(0,0,1).applyQuaternion(g.cap.q).y<-.5&&V(0,0,11.65).applyQuaternion(g.cap.q).add(g.cap.c).z<-10,wheels=[-1,1].every(s=>{const t=g['wheelpanel'+s],c=V(s*5,-7,5).applyQuaternion(t.q).add(t.c);return c.y>57&&c.z<-5;});
 const clear=contacts(p).clear;
 return{success:clear&&head&&cap&&wheels&&fold&&waist&&arms&&legs&&separate,clear,head,cap,wheels,fold,waist,arms,legs,separate};
}
