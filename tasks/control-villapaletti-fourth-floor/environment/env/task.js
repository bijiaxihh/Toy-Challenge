import {engine,vec,q,position,axis,THREE} from './engine.js';
const GEO=await (await fetch(new URL('./source-geometry.json',import.meta.url))).json();
const COLOR={R:'#d93940',G:'#77b62d',Y:'#eed32b',B:'#6652b7'};
const LAYERS=[
 {floor:'base',y:4,cols:[['R-C',-130,-60],['G-H',120,30],['G-S1',-100,100],['Y-H',65,120],['Y-S1',20,-105],['B-H',-10,0],['B-S1',-155,40],['B-S2',185,0]]},
 {floor:'blue',y:91,cols:[['G-C',-130,60],['Y-C',90,-35],['R-S3',-50,-35],['G-S2',45,70],['Y-S2',-20,95]]},
 {floor:'green',y:178,cols:[['R-H',-80,0],['R-S1',2,-5],['R-S2',2,12],['B-S3',-120,75]]},
 {floor:'yellow',y:265,cols:[['G-S3',-20,0],['Y-S3',90,0],['B-C',30,12]]}
];
function polygonColumn(e,o,r=8,height=82,n=6){
 const points=[-height/2,height/2].flatMap(y=>Array.from({length:n},(_,i)=>[r*Math.cos(i*2*Math.PI/n),y,r*Math.sin(i*2*Math.PI/n)])),faces=[];
 for(let i=1;i<n-1;i++)faces.push([0,i+1,i],[n,n+i,n+i+1]);
 for(let i=0;i<n;i++){const j=(i+1)%n;faces.push([i,j,j+n],[i,j+n,i+n]);}
 e.convex(o,points,faces);
}
// Exact scanline partition: analytic boxes cover the rectangular interior;
// boundary triangles preserve the source contour without overlap or infill.
function addPlate(e,o,poly,depth){
 const ys=[...new Set(poly.map(p=>p[1]))].sort((a,b)=>a-b),pieces=[];
 function solid(p){
  if(p.length<3)return;
  const n=p.length,points=[-depth/2,depth/2].flatMap(z=>p.map(([x,y])=>[x,y,z])),faces=[];
  for(let i=1;i<n-1;i++)faces.push([0,i+1,i],[n,n+i,n+i+1]);
  for(let i=0;i<n;i++){const j=(i+1)%n;faces.push([i,j,j+n],[i,j+n,i+n]);}
  if(Math.abs(p.reduce((a,v,i)=>{const w=p[(i+1)%n];return a+v[0]*w[1]-w[0]*v[1];},0))<1e-8)return;
  e.convex(o,points,faces).visible=false;
 }
 for(let k=0;k<ys.length-1;k++){
  const lo=ys[k],hi=ys[k+1],mid=(lo+hi)/2;
  const crossing=[];
  for(let i=0;i<poly.length;i++){
   const a=poly[i],b=poly[(i+1)%poly.length];
   if((a[1]>mid)===(b[1]>mid))continue;
   const at=y=>a[0]+(y-a[1])*(b[0]-a[0])/(b[1]-a[1]);crossing.push({mid:at(mid),lo:at(lo),hi:at(hi)});
  }
  crossing.sort((a,b)=>a.mid-b.mid);
  for(let j=0;j<crossing.length;j+=2){
   const L=crossing[j],R=crossing[j+1],left=Math.max(L.lo,L.hi),right=Math.min(R.lo,R.hi);
   if(right-left>1e-7){
    e.box(o,[right-left,hi-lo,depth],[(left+right)/2,mid,0]).visible=false;
    if(Math.abs(L.lo-L.hi)>1e-7)solid([[L.lo,lo],[left,lo],[left,hi],[L.hi,hi]].filter((p,i,a)=>i===0||Math.hypot(p[0]-a[i-1][0],p[1]-a[i-1][1])>1e-8));
    if(Math.abs(R.lo-R.hi)>1e-7)solid([[right,lo],[R.lo,lo],[R.hi,hi],[right,hi]].filter((p,i,a)=>i===0||Math.hypot(p[0]-a[i-1][0],p[1]-a[i-1][1])>1e-8));
   }else solid([[L.lo,lo],[R.lo,lo],[R.hi,hi],[L.hi,hi]]);
  }
 }
 // Exact uniform polygon integrals, independent of collision partition.
 let A=0,X=0,Y=0,XX=0,YY=0,XY=0;
 for(let i=0;i<poly.length;i++){
  const [x,y]=poly[i],[u,v]=poly[(i+1)%poly.length],c=x*v-u*y;
  A+=c/2;X+=(x+u)*c/6;Y+=(y+v)*c/6;XX+=(x*x+x*u+u*u)*c/12;YY+=(y*y+y*v+v*v)*c/12;XY+=(2*x*y+x*v+u*y+2*u*v)*c/24;
 }
 const x=X/A,y=Y/A,xx=XX/A-x*x,yy=YY/A-y*y,xy=XY/A-x*y,m=Math.abs(A)*depth*600/1e9;
 const aa=m*(yy+depth*depth/12),dd=m*(xx+depth*depth/12),bb=-m*xy,spread=Math.hypot((aa-dd)/2,bb),angle=.5*Math.atan2(2*bb,aa-dd);
 for(const c of o.colliders)c.setDensity(0);
 o.body.recomputeMassPropertiesFromColliders();
 o.body.setAdditionalMassProperties(m,vec(x,y,0),vec((aa+dd)/2+spread,(aa+dd)/2-spread,m*(xx+yy)),q(0,0,angle*180/Math.PI),true);
 o.body.recomputeMassPropertiesFromColliders();
 const shape=new THREE.Shape(poly.map(p=>new THREE.Vector2(p[0]/1000,p[1]/1000))),g=new THREE.ExtrudeGeometry(shape,{depth:depth/1000,bevelEnabled:false,steps:1});g.translate(0,0,-depth/2000);
 const mesh=new THREE.Mesh(g,o.material);mesh.castShadow=true;mesh.receiveShadow=true;mesh.userData.piece=o.id;o.group.add(mesh);return g;
}
export default {
 id:'spatial-support-villapaletti-fourth-floor',canvas:[960,720],
 async create({canvas,seed}){
  const e=await engine(canvas,{physicsScale:1000,physicsStep:1/1920,solverIterations:64,contactFrequency:120,softCcdPrediction:5,maxPenetrationMm:.7,auditInterval:1/60,
   translation:140,rotation:90,moveTime:1,catchup:.4,releaseTime:.6,stableTime:1.2,normalizedPick:true,
   handForce:5,handTorque:.03,handFrequency:45,density:600,friction:.5,tableX:1100,tableZ:850,
   cameraTarget:[-65,155,10],distance:1150,elevation:38,azimuth:12,pickable:['orange']});
  // All wooden parts share density. Only the base disk and table are fixed.
  const base=e.object('base','#c9b67a',[26,2,-35],q(),true);e.cylinder(base,240,4);
  const floors={base},plateMeshes=[];
  for(const [id,color,x,y,z] of [['blue','#177da9',0,88.5,0],['green','#79b22d',-12,175.5,0],['yellow','#eed22b',-15,262.5,0],['orange','#e9a335',-350,2.55,210],['red','#d83e44',325,2.55,210]]){
   const o=e.object(id,color,[x,y,z],q(90,0,0));plateMeshes.push(addPlate(e,o,GEO[id],5));floors[id]=o;
  }
  const columns={};
  for(const layer of LAYERS)for(const [id,x,z]of layer.cols){
   const o=e.object(id,COLOR[id[0]],[x,layer.y+41.02,z]);
   if(id.endsWith('H'))polygonColumn(e,o);else e.cylinder(o,id.endsWith('C')?10:5,82);
   columns[id]=o;
  }
  const building=[floors.blue,floors.green,floors.yellow,...Object.values(columns)],top=LAYERS[3].cols.map(([id])=>columns[id]);
  let collapsed=null;
  // Query all finite materials rather than only the solver's cached manifolds.
  // Solver manifold enumeration can omit a geometrically near pair inside
  // the original geometric contact allowance. This is a surface
  // proximity/support-orientation test, not a measurement of reaction force.
  // No target pose, COM window, face selection, or equal load is required.
  function supported(lower,upper){
   if(upper.body.worldCom().y<=lower.body.worldCom().y)return false;
   for(const a of lower.colliders)for(const b of upper.colliders){
    const hit=a.contactCollider(b,e.physical(.12));
    if(hit&&hit.normal1.y>=.35&&hit.distance<=e.physical(.12)&&hit.distance>=e.physical(-.3))return true;
   }
   return false;
  }
  function relations(){
   const columnFeet=Object.fromEntries(LAYERS.flatMap(l=>l.cols.map(([id])=>[id,supported(floors[l.floor],columns[id])])));
   const floorHeads={blue:LAYERS[0].cols.filter(([id])=>supported(columns[id],floors.blue)).map(([id])=>id),green:LAYERS[1].cols.filter(([id])=>supported(columns[id],floors.green)).map(([id])=>id),yellow:LAYERS[2].cols.filter(([id])=>supported(columns[id],floors.yellow)).map(([id])=>id),orange:top.filter(c=>supported(c,floors.orange)).map(c=>c.id)};
   return {columnFeet,floorHeads};
  }
  function checkCollapse(){
   for(const l of LAYERS){
    const floor=floors[l.floor],normal=axis(floor,l.floor==='base'?vec(0,1,0):vec(0,0,-1));if(normal.y<0)normal.negate();
    for(const [id]of l.cols){
     // Measure against the ACTUAL supporting plane, including its motion and
     // tilt. A column standing on a tilted floor is not a fallen column.
     const height=position(columns[id]).sub(position(floor)).dot(normal);
     if(height<15)return `${id} lay down or fell below its supporting floor.`;
    }
   }
   for(const [id,min,layer]of [['blue',65,0],['green',140,1],['yellow',220,2]]){
    if(position(floors[id]).y<min&&!LAYERS[layer].cols.some(([col])=>supported(columns[col],floors[id])))return `The ${id} floor lost its supports and fell.`;
   }
   return null;
  }
  e.stepHook=(_dt,stage)=>{if(stage!=='after'||collapsed)return;collapsed=checkCollapse();if(collapsed)e.fail(collapsed);};
  e.goal=()=>{
   if(collapsed||!e.empty()||!e.quiet([...building,floors.orange],3,.08))return false;
   if(top.filter(c=>supported(c,floors.orange)).length<3)return false;
   const r=relations();return Object.values(r.columnFeet).every(Boolean)&&r.floorHeads.orange.length>=3&&['blue','green','yellow'].every(id=>r.floorHeads[id].length>=1);
  };
  e.diagnostics=()=>({seed,collapsed,relations:relations(),inventory:LAYERS,boardMasses:Object.fromEntries(Object.entries(floors).filter(([id])=>id!=='base').map(([id,o])=>[id,o.body.mass()])),topHeight:347});
  e.publicText=()=>collapsed?'The building collapsed. Reset to try again.':e.empty()?'Add the orange floor and let the building support it.':'The orange floor is held. Withdraw both hands to finish.';
  e.simulate(1);
  const destroy=e.interface.destroy;e.interface.destroy=()=>{plateMeshes.forEach(g=>g.dispose());destroy();};
  return e.interface;
 }
};
