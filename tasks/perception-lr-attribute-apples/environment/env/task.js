import {engine,vec,q,position,rotation} from './engine.js';
import {circle,hull} from './geometry.js';
const ID='perception-lr-attribute-apples';
function apple(e,o,r,worm){
 const rings=[[-r*.82,r*.35],[-r*.6,r*.82],[0,r],[r*.55,r*.94],[r*.82,r*.55]];
 o.appleBody=hull(e,o,rings.flatMap(([y,R])=>circle(R,32).map(([x,z])=>[x,y,z]))).mesh;
 // The convex body's flat 32-gon foot otherwise develops a persistent
 // rocking contact manifold in Rapier. This zero-mass analytic disk lies
 // entirely inside that same hull (radius = polygon inradius), with its
 // lower face exactly coplanar. It changes neither geometry nor inertia.
 e.internalContactDisk(o,r*.35*Math.cos(Math.PI/32),.2,[0,-r*.82+.1,0]);
 e.cylinder(o,r*.12,r*.48,[0,r*1.03,0],q(0,0,-13),'#775036');
 if(worm){for(let j=0;j<4;j++)e.capsule(o,r*.16,0,[0,-r*.15+j*r*.2,r*.97],q(),'#4e9a43');e.capsule(o,r*.25,0,[0,r*.66,r*.97],q(),'#78b556');for(const x of [-.1,.1])e.capsule(o,r*.04,0,[r*x,r*.72,r*1.21],q(),'#142922');}
}
export default {id:ID,canvas:[960,720],async create({canvas,seed}){
 const ids=['large-worm','small-plain','large-plain','small-worm'];
 const e=await engine(canvas,{physicsScale:1000,physicsStep:1/1920,solverIterations:48,softCcdPrediction:3,translation:250,rotation:90,moveTime:1,catchup:.25,releaseTime:1.5,stableTime:.35,normalizedPick:true,handForce:6,handTorque:.08,handFrequency:40,density:500,friction:.55,tableX:760,tableZ:580,cameraTarget:[0,35,20],distance:800,elevation:58,azimuth:7,pickable:ids}),specs=[{r:26,w:true},{r:18,w:false},{r:26,w:false},{r:18,w:true}],coords=[[-165,-25],[-55,-25],[55,-25],[165,-25]],colors=['#d73731','#e1c034','#77b33b','#d73731'],trays=[];
 for(let i=0;i<4;i++){const [x,z]=coords[i],t=e.object('tray-'+i,'#cdb995',[x,0,z],q(),true);e.box(t,[102,5,150],[0,2.5,0]);for(const Z of [-74,74])e.box(t,[102,10,3],[0,10,Z]);for(const X of [-50,50])e.box(t,[3,10,150],[X,10,0]);trays.push(t);const a=specs[i],s=e.object('sample-'+i,['#e2be36','#79ae39','#d93933','#e2be36'][i],[x,5+a.r*.82,z-34],q(),true);apple(e,s,a.r,a.w);}
 const slots=seed%2?[2,0,3,1]:[1,3,0,2],pieces=ids.map((id,i)=>{const a=specs[i],o=e.object(id,colors[i],[-165+slots[i]*110,a.r*.82,150],q());apple(e,o,a.r,a.w);return o;});
 // The sorting bins are open, shallow presentation aids. Keep the complete
 // apple body inside its bin; the native stem and worm may overhang a low rim.
 // Collider 0 is each tray's first box: its actual flat bottom, not its walls.
 const bottoms=trays.map(t=>({colliders:[t.colliders[0]]}));
 const occupied=pieces.map(o=>{const points=[],m=o.appleBody,a=m.geometry.attributes.position;m.updateMatrix();for(let i=0;i<a.count;i++)points.push(vec().fromBufferAttribute(a,i).applyMatrix4(m.matrix).multiplyScalar(1000));return [...new Map(points.map(v=>[v.toArray().map(x=>x.toFixed(4)).join(','),v])).values()];});
 const placement=(o,i)=>{const p=position(o),r=rotation(o),[x,z]=coords[i];return {bottomSupported:e.supports(bottoms[i],o),bodyInside:occupied[i].every(v=>{const w=v.clone().applyQuaternion(r).add(p);return Math.abs(w.x-x)<=49.2&&Math.abs(w.z-z)<=73.2&&w.y>=3.8;})};};
 const fits=(o,i)=>{const v=placement(o,i);return v.bottomSupported&&v.bodyInside;};
 e.goal=()=>e.empty()&&pieces.every(fits)&&e.quiet(pieces,3,.2);
 e.diagnostics=()=>({seed,order:ids,clearance:120,targets:Object.fromEntries(ids.map((id,i)=>[id,[coords[i][0],5+specs[i].r*.82,coords[i][1]+35]])),fits:pieces.map(fits),placement:pieces.map(placement)});
 e.publicText=()=>null;e.simulate(.5);return e.interface;
}};
