import {engine,vec,q,axis,position,rotation,localPoint,THREE} from './engine.js';
import {convexParts} from './convex-parts.js';
const cfg=await(await fetch(new URL('./config.json',import.meta.url))).json();
export default{id:cfg.id,canvas:[960,720],async create({canvas,seed}){
 const e=await engine(canvas,{physicsScale:1000,contactFrequency:800,solverIterations:48,physicsStep:1/1920,softCcdPrediction:5,maxPenetrationMm:.7,translation:100,rotation:120,moveTime:.6,catchup:.25,releaseTime:.4,waitTime:1,normalizedPick:true,distance:560,tableX:500,tableZ:450,cameraTarget:[0,25,0],handForce:5,handTorque:.03,density:600,friction:.5,stableTime:1,pickable:cfg.pieces.map(p=>p[0])});
 const colors=['#218b52','#62ac50','#bad34b','#ecc844'];
 function bird(o){
  // Photo-traced wooden silhouette; 36 x 25 x 10 mm is an explicit estimate.
  const points=[[-18,6],[-14,10],[-7,12],[0,16],[2,22],[7,25],[12,23],[15,18],[18,16],[13,14],[10,5],[7,0],[-10,0],[-14,3]].map(([x,y])=>new THREE.Vector2(x,y-12));
  const tris=THREE.ShapeUtils.triangulateShape(points,[]);
  for(const ids of convexParts(tris,points)){
   const n=ids.length,vertices=[-5,5].flatMap(z=>ids.map(i=>[points[i].x,points[i].y,z]));const faces=[];
   for(let i=1;i<n-1;i++){faces.push([0,i+1,i],[n,n+i,n+i+1]);}
   for(let i=0;i<n;i++){const j=(i+1)%n;faces.push([i,j,j+n],[i,j+n,i+n]);}e.convex(o,vertices,faces);
  }
  for(const z of [-5.02,5.02]){const eye=new THREE.Mesh(new THREE.CircleGeometry(.0011,16),new THREE.MeshBasicMaterial({color:'#29231e',side:THREE.DoubleSide}));eye.position.set(.008,.008,z/1000);o.group.add(eye);}
 }
 const pieces=cfg.pieces.map(([id,length,p,yaw],i)=>{const shift=((seed*17)%11)-5;const o=e.object(id,id.startsWith('bird')?'#d85d44':id==='trunk'?'#d0ae7b':colors[i%4],[p[0]+shift,p[1],p[2]-shift],q(0,yaw+((seed*7)%9)-4,0));o.length=length;o.kind=id.startsWith('bird')?'bird':id==='trunk'?'trunk':'branch';if(length>0)e.box(o,[length,10,20]);else if(length<0)e.cylinder(o,12,60);else bird(o);return o;});
 function support(lower,upper){
  for(const a of lower.colliders)for(const b of upper.colliders){const h=a.contactCollider(b,e.physical(.03));if(h&&h.distance<=e.physical(.03)&&h.normal1.y>.1&&vec().copy(h.point1).sub(vec().copy(upper.body.worldCom())).dot(vec().copy(h.normal1))<=e.physical(.03))return true;}return false;
 }
 // Horizontal means the branch long axis is horizontal. Either broad or
 // narrow long face may bear load; current support and free stability decide.
 const flat=o=>Math.abs(axis(o,vec(1,0,0)).y)<Math.sin(20*Math.PI/180);
 const upright=o=>Math.abs(axis(o,vec(1,0,0)).y)>.94;
 function projected(o,d){const c=position(o).dot(d),r=Math.abs(axis(o,vec(1,0,0)).dot(d))*o.length/2+Math.abs(axis(o,vec(0,1,0)).dot(d))*5+Math.abs(axis(o,vec(0,0,1)).dot(d))*10;return[c-r,c+r];}
 function gap(a,b,d){const aa=projected(a,d),bb=projected(b,d);return Math.max(bb[0]-aa[1],aa[0]-bb[1]);}
 function parallelSeparated(a,b){const u=axis(a,vec(1,0,0)),v=axis(b,vec(1,0,0));const d=vec(-u.z,0,u.x).normalize();return Math.abs(u.dot(v))>.94&&gap(a,b,d)>.1;}
 function crossedAxes(a,b){
  const u=axis(a,vec(1,0,0)),v=axis(b,vec(1,0,0)),d=position(b).sub(position(a)),det=u.x*v.z-u.z*v.x;
  if(Math.abs(det)<1e-6)return false;
  const ta=(d.x*v.z-d.z*v.x)/det,tb=(d.x*u.z-d.z*u.x)/det;
  return Math.abs(ta)<=a.length/2+.03&&Math.abs(tb)<=b.length/2+.03;
 }
 // Convex horizontal footprints. A bird may straddle the main-branch edge:
 // its actual flat sole must have a supported area on the short branch that
 // lies outside the main branch. Its centre need not cross that boundary.
 function hull(points){
  const pts=points.map(p=>[p.x,p.z]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
  const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  const low=[],high=[];for(const p of pts){while(low.length>1&&cross(low.at(-2),low.at(-1),p)<=1e-9)low.pop();low.push(p);}for(const p of [...pts].reverse()){while(high.length>1&&cross(high.at(-2),high.at(-1),p)<=1e-9)high.pop();high.push(p);}return low.slice(0,-1).concat(high.slice(0,-1));
 }
 function footprint(o){return hull([-o.length/2,o.length/2].flatMap(x=>[-5,5].flatMap(y=>[-10,10].map(z=>localPoint(o,vec(x,y,z))))));}
 function clipped(subject,clip,margin=0){
  let out=subject;for(let i=0;i<clip.length;i++){const a=clip[i],b=clip[(i+1)%clip.length],offset=margin*Math.hypot(b[0]-a[0],b[1]-a[1]),side=p=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0])+offset;const input=out;out=[];for(let j=0;j<input.length;j++){const p=input[j],r=input[(j+1)%input.length],sp=side(p),sr=side(r);if(sp>=0)out.push(p);if((sp<0)!==(sr<0)){const t=sp/(sp-sr);out.push([p[0]+t*(r[0]-p[0]),p[1]+t*(r[1]-p[1])]);}}if(!out.length)break;}return out;
 }
 const area=poly=>Math.abs(poly.reduce((sum,p,i)=>{const n=poly[(i+1)%poly.length];return sum+p[0]*n[1]-p[1]*n[0];},0))/2;
 function exposedFoot(b,branch,base){
  const sole=hull([-10,7].flatMap(x=>[-5,5].map(z=>localPoint(b,vec(x,-12,z))))),supported=clipped(sole,footprint(branch));
  // Treat a 0.1 mm band around the main footprint as its numerical boundary.
  // A settled edge sliver must not create a new exposed support relation.
  // Real sole straddles remain valid: neither the bird centre nor its whole
  // sole is required to cross the edge. The final area epsilon is numerical.
  return area(supported)-area(clipped(supported,footprint(base),.1))>.1;
 }
 function relations(){
  const bars=pieces.filter(o=>o.kind==='branch'),birds=pieces.filter(o=>o.kind==='bird');const table=bars.filter(o=>support(e.table,o));const contacts=[];for(const a of pieces)for(const b of pieces)if(a!==b&&support(a,b))contacts.push([a.id,b.id]);
  if(cfg.kind==='grid'){
   const low=table,high=bars.filter(o=>!low.includes(o));const four=low.length===2&&high.length===2&&low.every(a=>high.every(b=>support(a,b)));const crossed=four&&low.every(a=>high.every(b=>Math.abs(axis(a,vec(1,0,0)).dot(axis(b,vec(1,0,0))))<.7));
   const open=four&&parallelSeparated(...low)&&parallelSeparated(...high);return{kind:cfg.kind,table:table.map(o=>o.id),contacts,fourContacts:four,crossed,open,flat:bars.every(flat),complete:four&&crossed&&open&&bars.every(flat)};
  }
  if(cfg.kind==='portico'){
   const pillars=bars.filter(o=>o.length===60),beam=bars.find(o=>o.length===150),b=birds[0];const columnFeet=pillars.every(o=>support(e.table,o)),standing=pillars.every(upright),roof=pillars.every(o=>support(o,beam))&&!support(e.table,beam),birdOnRoof=support(beam,b)&&!support(e.table,b)&&axis(b,vec(0,1,0)).y>.94;
   const direction=position(pillars[1]).sub(position(pillars[0]));direction.y=0;direction.normalize();const opening=gap(pillars[0],pillars[1],direction)>.1;return{kind:cfg.kind,table:table.map(o=>o.id),contacts,columnFeet,standing,roof,birdOnRoof,opening,flat:flat(beam),complete:columnFeet&&standing&&roof&&birdOnRoof&&opening&&flat(beam)};
  }
  const trunk=pieces.find(o=>o.kind==='trunk');
  if(trunk){
   const foot=support(e.table,trunk)&&Math.abs(axis(trunk,vec(0,1,0)).y)>.94,free=bars.every(o=>!support(e.table,o))&&birds.every(o=>!support(e.table,o)&&axis(o,vec(0,1,0)).y>.94);
   const flatBars=bars.every(flat),main=bars.find(o=>o.length===150),mainOnTrunk=support(trunk,main);
   const outerBird=(b,bar,base)=>{
    // Intersect the branch's horizontal centreline with the support's actual
    // projected solid footprint. All broad/narrow faces contribute; no
    // local thickness axis is privileged when a branch stands on edge.
    const d=axis(bar,vec(1,0,0));d.y=0;d.normalize();
    const origin=position(bar).sub(position(base)),t=position(b).sub(position(bar)).dot(d);
    let lo=-Infinity,hi=Infinity;
    if(base.kind==='trunk'){
     const bb=origin.x*d.x+origin.z*d.z,c=origin.x*origin.x+origin.z*origin.z-144,disc=bb*bb-c;
     if(disc<0)return false;lo=-bb-Math.sqrt(disc);hi=-bb+Math.sqrt(disc);
    }else{
     const u=axis(base,vec(1,0,0)),v=axis(base,vec(0,1,0)),w=axis(base,vec(0,0,1)),pts=[];
     for(const x of [-base.length/2,base.length/2])for(const y of [-5,5])for(const z of [-10,10]){const h=u.clone().multiplyScalar(x).addScaledVector(v,y).addScaledVector(w,z);pts.push([h.x,h.z]);}
     pts.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
     const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
     const lower=[],upper=[];for(const h of pts){while(lower.length>=2&&cross(lower.at(-2),lower.at(-1),h)<=1e-9)lower.pop();lower.push(h);}for(const h of [...pts].reverse()){while(upper.length>=2&&cross(upper.at(-2),upper.at(-1),h)<=1e-9)upper.pop();upper.push(h);}const poly=lower.slice(0,-1).concat(upper.slice(0,-1));
     for(let i=0;i<poly.length;i++){
      const a=poly[i],b=poly[(i+1)%poly.length],ex=b[0]-a[0],ez=b[1]-a[1],c=ex*(origin.z-a[1])-ez*(origin.x-a[0]),v=ex*d.z-ez*d.x;
      if(Math.abs(v)<1e-9){if(c<-.03)return false;continue;}
      const bound=-c/v;if(v>0)lo=Math.max(lo,bound);else hi=Math.min(hi,bound);
     }
    }
    return lo<=hi&&(t<lo-.1||t>hi+.1);
   };
   if(cfg.kind==='crossbranches'){
    const candidates=bars.map(low=>{const high=bars.find(o=>o!==low);return{low:low.id,high:high.id,chain:support(trunk,low)&&support(low,high),crossed:crossedAxes(low,high),birds:birds.some(a=>{const b=birds.find(x=>x!==a);return support(low,a)&&support(high,b)&&outerBird(a,low,trunk)&&outerBird(b,high,low);})};});
    return{kind:cfg.kind,contacts,foot,free,flat:flatBars,candidates,complete:foot&&free&&flatBars&&candidates.some(c=>c.chain&&c.crossed&&c.birds)};
   }
   if(cfg.kind==='forked'){
    const side=bars.filter(o=>o!==main),fork=side.every(o=>support(main,o)&&crossedAxes(main,o));
    const u=axis(main,vec(1,0,0)),crossings=side.map(o=>{const v=axis(o,vec(1,0,0)),d=position(o).sub(position(main)),det=u.x*v.z-u.z*v.x;if(Math.abs(det)<1e-6)return null;return position(main).addScaledVector(u,(d.x*v.z-d.z*v.x)/det);});
    // Opposite sides refer to the real crossing positions, including near-root
    // forks. The public target does not require either crossing outside a
    // 12 mm radius. Actual solid contacts and free stability decide feasibility.
    const horizontal=u.clone().setY(0).normalize(),offsets=crossings.map(p=>p?p.clone().sub(position(trunk)).dot(horizontal):0),separate=crossings.every(Boolean)&&offsets[0]*offsets[1]<0;
    const birdOnSide=side.some(o=>support(o,birds[0])&&exposedFoot(birds[0],o,main));return{kind:cfg.kind,contacts,foot,free,flat:flatBars,mainOnTrunk,fork,separate,birdOnSide,complete:foot&&free&&flatBars&&mainOnTrunk&&fork&&separate&&birdOnSide};
   }
   if(cfg.kind==='counterweight'){
    const counter=bars.find(o=>o!==main),b=birds[0],loads=support(main,counter)&&support(main,b);const u=axis(main,vec(1,0,0)),x=position(counter).sub(position(trunk)).dot(u),y=position(b).sub(position(trunk)).dot(u),opposite=x*y<0&&Math.abs(x)>12&&Math.abs(y)>12;
    return{kind:cfg.kind,contacts,foot,free,flat:flatBars,mainOnTrunk,loads,opposite,complete:foot&&free&&flatBars&&mainOnTrunk&&loads&&opposite};
   }
  }
  return{complete:false};
 }
 e.goal=()=>e.empty()&&e.quiet(pieces)&&relations().complete;
 e.diagnostics=()=>({seed,relations:relations(),pieceDimensions:Object.fromEntries(pieces.map(o=>[o.id,o.kind==='trunk'?[24,60,24]:o.length>0?[o.length,10,20]:[36,25,10]]))});
 e.publicText=()=>e.empty()?'Both hands are empty. Build the complete freestanding structure.':'A wooden piece is held.';
 e.simulate(.5);return e.interface;
}};
