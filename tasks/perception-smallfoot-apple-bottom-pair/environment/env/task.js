import {engine,vec,q,position,rotation,axis,localOf,THREE} from './engine.js';
const ID='spatial-align-smallfoot-apple-bottom-pair';
const circ=(r,n=64)=>Array.from({length:n},(_,i)=>[r*Math.cos(i*2*Math.PI/n),r*Math.sin(i*2*Math.PI/n)]);
// Peripheral colour/height order follows the original exposed-base photograph.
const POST=Array.from({length:6},(_,i)=>{const a=i*Math.PI/3;return{x:28*Math.cos(a),z:28*Math.sin(a),height:10+12*i,color:['#efbd28','#a5d9e4','#efa826','#82ac2f','#bdd75b','#f4d52d'][i]};});
POST.push({x:0,z:0,height:82,color:'#efa29b'});
const HOLE_NORMALS=Array.from({length:24},(_,k)=>[Math.cos((k+.5)*Math.PI/12),Math.sin((k+.5)*Math.PI/12)]);
const RADII=[50,55.5,59,60,59,55.5,49];
function caterpillar(e,o,p){
 const radius=9,levels=[{y:0,r:radius},{y:p.height-radius,r:radius}];
 for(let j=1;j<=8;j++){const a=j*Math.PI/16;levels.push({y:p.height-radius+radius*Math.sin(a),r:radius*Math.cos(a)});}
 const n=32,vertices=levels.flatMap(l=>Array.from({length:n},(_,i)=>[p.x+l.r*Math.cos(i*2*Math.PI/n),3+l.y,p.z+l.r*Math.sin(i*2*Math.PI/n)])),faces=[];
 for(let i=1;i<n-1;i++)faces.push([0,i+1,i]);
 for(let k=0;k<levels.length-1;k++)for(let i=0;i<n;i++){const j=(i+1)%n,a=k*n+i,b=k*n+j,c=(k+1)*n+j,d=(k+1)*n+i;faces.push([a,b,c],[a,c,d]);}
 e.convex(o,vertices,faces.map(f=>[...f].reverse()),[0,0,0],q(),p.color); p.vertices=vertices; p.edges=[...new Map(faces.flatMap(f=>f.map((a,i)=>[a,f[(i+1)%3]])).map(([a,b])=>[`${Math.min(a,b)},${Math.max(a,b)}`,[a,b]])).values()];
 // The stripes/face are paint only, not extra collisions or guidance.
 const material=new THREE.MeshStandardMaterial({color:'#9d712d',transparent:true,opacity:.22,roughness:.8});
 for(let h=8;h<p.height-10;h+=12){const mesh=new THREE.Mesh(new THREE.CylinderGeometry(.00904,.00904,.0015,32,1,true),material);mesh.position.set(p.x/1000,(3+h)/1000,p.z/1000);o.group.add(mesh);}
 for(const dx of [-3.0,3.0]){const eye=new THREE.Mesh(new THREE.SphereGeometry(.0017,8,6),new THREE.MeshStandardMaterial({color:'white'}));eye.position.set((p.x+dx)/1000,(3+p.height-6)/1000,(p.z+8)/1000);o.group.add(eye);const pupil=new THREE.Mesh(new THREE.SphereGeometry(.0008,8,6),new THREE.MeshStandardMaterial({color:'#252222'}));pupil.position.copy(eye.position);pupil.position.z+=.0014;o.group.add(pupil);}
}
function decorate(o,r){
 for(const mesh of o.group.children){if(mesh.geometry?.type==='ExtrudeGeometry'){const g=mesh.geometry,ps=g.attributes.position;g.clearGroups();for(let i=0;i<ps.count;i+=3){const outer=Math.max(...[i,i+1,i+2].map(j=>ps.getZ(j)))-Math.min(...[i,i+1,i+2].map(j=>ps.getZ(j)))>.001&&[i,i+1,i+2].every(j=>Math.hypot(ps.getX(j),ps.getY(j))>r/1000-.0001);g.addGroup(i,3,outer?1:0);}mesh.material=[o.material,new THREE.MeshStandardMaterial({color:'#d92d36',roughness:.55})];}}
 // Same original orientation cue on each slice; no marker on the bare base.
 for(const side of [-1,1])for(let i=0;i<6;i++){
  const a=i*Math.PI/3+.28,shape=new THREE.Shape();shape.moveTo(0,-.004);shape.bezierCurveTo(.003,-.001,.003,.003,0,.004);shape.bezierCurveTo(-.003,.003,-.003,-.001,0,-.004);
  const mesh=new THREE.Mesh(new THREE.ShapeGeometry(shape),new THREE.MeshBasicMaterial({color:i===0?'#563323':'#aa714b',side:THREE.DoubleSide}));mesh.rotation.x=-Math.PI/2;mesh.rotation.z=-a;mesh.position.set(.015*Math.cos(a),side*.00603,.015*Math.sin(a));o.group.add(mesh);
 }
}
export default{id:ID,canvas:[960,720],async create({canvas,seed}){
 const ids=['base',...RADII.map((_,i)=>'slice'+i),'cap'];
 const e=await engine(canvas,{physicsScale:1000,physicsStep:1/1920,solverIterations:48,contactFrequency:120,softCcdPrediction:5,maxPenetrationMm:.7,auditInterval:1/30,
  translation:100,rotation:90,moveTime:1,catchup:.4,releaseTime:.5,stableTime:.8,normalizedPick:true,handForce:8,handTorque:.04,handFrequency:45,density:600,friction:.45,
  tableX:900,tableZ:650,cameraTarget:[0,30,5],distance:850,elevation:52,azimuth:6,pickable:ids});
 const base=e.object('base','#cf2932',[0,3.04,0]);e.cylinder(base,48,6);for(const p of POST)caterpillar(e,base,p);
 const slices=[];
 for(let i=0;i<7;i++){
  const initial=i<2?[i===0?-150:150,6.04,115]:[-310+(i-2)*150,6.04,-180];
  const s=e.object('slice'+i,'#dfc49a',initial,q(0,i===0?24:i===1?-19:13*i,0));
  const holes=POST.filter((_,j)=>j>=i).map(p=>({x:p.x,y:-p.z,r:10.5}));
  e.perforated(s,circ(RADII[i]),holes,12,[0,0,0],q(-90,0,0));decorate(s,RADII[i]);s.holes=holes;s.radius=RADII[i];slices.push(s);
 }
 const cap=e.object('cap','#d92d36',[305,.04,145]);
 // Curved original apple lid. An analytic flat underside supports it naturally;
 // the upper collision silhouette is the same sampled ellipsoidal dome as drawn.
 e.cylinder(cap,49,.8,[0,.4,0]);
 const cn=64,cv=Array.from({length:8},(_,j)=>{const t=j*Math.PI/16;return Array.from({length:cn},(_,i)=>{const a=i*2*Math.PI/cn;return[49*Math.cos(t)*Math.cos(a),.6+8.4*Math.sin(t),49*Math.cos(t)*Math.sin(a)];});}).flat(),cf=[];
 for(let i=1;i<cn-1;i++)cf.push([0,i+1,i]);
 for(let j=0;j<7;j++)for(let i=0;i<cn;i++){const a=j*cn+i,b=j*cn+(i+1)%cn,c=b+cn,d=a+cn;cf.push([a,b,c],[a,c,d]);}
 cv.push([0,9,0]);for(let i=0;i<cn;i++)cf.push([7*cn+i,7*cn+(i+1)%cn,cv.length-1]);
 e.convex(cap,cv,cf.map(f=>[...f].reverse()));e.cylinder(cap,4.5,6,[0,11.5,0],q(),'#b47738');
 const leafShape=new THREE.Shape();leafShape.moveTo(0,0);leafShape.quadraticCurveTo(.032,-.013,.043,.006);leafShape.quadraticCurveTo(.02,.013,0,0);const leaf=new THREE.Mesh(new THREE.ShapeGeometry(leafShape),new THREE.MeshStandardMaterial({color:'#77a92d',side:THREE.DoubleSide,roughness:1}));leaf.rotation.x=-Math.PI/2;leaf.position.y=.0093;cap.group.add(leaf);
 // Finite-post cross sections through each actual plate, including recessed heads.
 function occupancy(s,layer){
  const relative=rotation(s).invert().multiply(rotation(base)),translation=localOf(s,position(base));
  return POST.map((p,index)=>{
   const ps=p.vertices.map(v=>vec(...v).applyQuaternion(relative).add(translation)),ys=ps.map(v=>v.y);
   if(Math.max(...ys)<-6+.05)return index<layer;
   if(Math.min(...ys)>6-.05)return false;
   const points=ps.filter(v=>v.y>=-6+.03&&v.y<=6-.03);
   for(const y of [-6+.03,6-.03])for(const [ia,ib] of p.edges){const a=ps[ia],b=ps[ib];if((a.y-y)*(b.y-y)<0)points.push(a.clone().lerp(b,(y-a.y)/(b.y-a.y)));}
   return points.length>0&&s.holes.some(h=>points.every(P=>HOLE_NORMALS.every(([nx,nz])=>(P.x-h.x)*nx+(P.z+h.y)*nz<=h.r*Math.cos(Math.PI/24)+.03)));
  });
 }
 // Seating concerns local toy surfaces; bearing can follow any real inventory
 // contact chain under gravity, including a turned or indirectly supported base.
 function faceGaps(upper,lower,lowerRadius,lowerHoles,lowerThickness){
  const referenceUp=axis(base,vec(0,1,0)),upperSign=axis(upper,vec(0,1,0)).dot(referenceUp)>=0?1:-1,lowerSign=axis(lower,vec(0,1,0)).dot(referenceUp)>=0?1:-1;
  const gaps=[];
  // The r45 annulus is real solid wood on both requested slices, outside all
  // post apertures. Only points overlapping the actual lower wood face count.
  for(let i=0;i<48;i++){
   const a=i*Math.PI/24,P=localOf(lower,position(upper).add(axis(upper,vec(45*Math.cos(a),-6*upperSign,45*Math.sin(a)))));
   const inOutline=Array.from({length:64},(_,k)=>{const n=(k+.5)*Math.PI/32;return P.x*Math.cos(n)+P.z*Math.sin(n)<=lowerRadius*Math.cos(Math.PI/64)+.03;}).every(Boolean);
   const inHole=lowerHoles.some(h=>HOLE_NORMALS.every(([nx,nz])=>(P.x-h.x)*nx+(P.z+h.y)*nz<=h.r*Math.cos(Math.PI/24)));
   if(inOutline&&!inHole)gaps.push(lowerSign*P.y-lowerThickness/2);
  }
  return gaps;
 }
 function seating(){
  const first=faceGaps(slices[0],base,48,[],6),second=faceGaps(slices[1],slices[0],50,slices[0].holes,12);
  return {first,second};
 }
 function seated(gaps){
  if(!e.touching({colliders:base.colliders.slice(0,3)},slices[0],.05)||!e.touching(slices[0],slices[1],.05))return false;
  gaps??=seating();return [gaps.first,gaps.second].every(v=>v.length>=3&&Math.max(...v)<=1.2);
 }
 function supported(){
  const reached=new Set([e.table]),remaining=new Set([base,...slices,cap]);
  for(let changed=true;changed;){changed=false;for(const upper of [...remaining])if([...reached].some(lower=>e.supports(lower,upper))){reached.add(upper);remaining.delete(upper);changed=true;}}
  return [base,slices[0],slices[1]].every(o=>reached.has(o));
 }
 function relations(){const a=slices[0],b=slices[1],pa=localOf(base,position(a)),pb=localOf(base,position(b));return{
  baseOnTable:e.supports(e.table,base),firstOnBase:e.supports(base,a),secondOnFirst:e.supports(a,b),
  fullySeated:seated(),seatingFaceGaps:seating(),supportedFromTable:supported(),
  firstNearBase:Math.abs(pa.y-9)<1.4,secondNearFirst:Math.abs(pb.y-pa.y-12)<1.4,
  firstPostOccupancy:occupancy(a,0),secondPostOccupancy:occupancy(b,1)};}
 // Natural completion is the released assembly maintaining its real fit and
 // bearing for0.8s. World-space motion is not an extra assembly requirement.
 // Relations are sampled at60Hz; hand release is checked every solver step.
 // Private diagnostics retain speed distributions and a short relation trace,
 // so an accepted assembly cannot hide a numerical-motion issue from review.
 let lastGoalTime=-Infinity,cachedGoal=false,releasedTrace=null;
 const targets=[base,slices[0],slices[1]],linearBins=[.1,.5,1,2,5,10,Infinity],angularBins=[.001,.01,.05,.08,.2,1,Infinity];
 const goalTrace={samples:0,seatingRejected:0,occupancyRejected:0,supportRejected:0,lastReason:'initial'};
 e.goal=()=>{
  if(!e.empty()){lastGoalTime=-Infinity;cachedGoal=false;releasedTrace=null;goalTrace.lastReason='held';return false;}
  const now=e.interface.time();
  releasedTrace??={start:now,end:now,solverSamples:0,formerQuietRejected:0,speeds:targets.map(o=>({id:o.id,maxLinear:0,maxAngular:0,sumLinear:0,sumAngular:0,linearHistogram:linearBins.map(()=>0),angularHistogram:angularBins.map(()=>0)})),frames:[]};
  releasedTrace.end=now;releasedTrace.solverSamples++;
  let formerQuiet=true;
  targets.forEach((o,i)=>{const v=e.speed(o),s=releasedTrace.speeds[i];s.maxLinear=Math.max(s.maxLinear,v.linear);s.maxAngular=Math.max(s.maxAngular,v.angular);s.sumLinear+=v.linear;s.sumAngular+=v.angular;s.linearHistogram[linearBins.findIndex(b=>v.linear<=b)]++;s.angularHistogram[angularBins.findIndex(b=>v.angular<=b)]++;if(v.linear>=2||v.angular>=.08)formerQuiet=false;});
  if(!formerQuiet)releasedTrace.formerQuietRejected++;
  if(now-lastGoalTime<1/60-1e-10)return cachedGoal;
  lastGoalTime=now;goalTrace.samples++;
  const gaps=seating(),fit=seated(gaps),occupied=fit&&occupancy(slices[0],0).every(Boolean)&&occupancy(slices[1],1).every(Boolean),bearing=occupied&&supported();
  if(!fit){goalTrace.seatingRejected++;goalTrace.lastReason='not-seated';}
  else if(!occupied){goalTrace.occupancyRejected++;goalTrace.lastReason='post-fit';}
  else if(!bearing){goalTrace.supportRejected++;goalTrace.lastReason='support';}
  else goalTrace.lastReason='complete';
  cachedGoal=Boolean(bearing);
  releasedTrace.frames.push({time:now,complete:cachedGoal,reason:goalTrace.lastReason,base:position(base).toArray(),first:localOf(base,position(slices[0])).toArray(),second:localOf(base,position(slices[1])).toArray(),faceGaps:[gaps.first,gaps.second].map(v=>[Math.min(...v),Math.max(...v)])});
  if(releasedTrace.frames.length>600)releasedTrace.frames.shift();
  return cachedGoal;
 };
 e.diagnostics=()=>({seed,relations:relations(),goalTrace:{...goalTrace},releasedTrace});e.publicText=()=>e.empty()?'Hands empty. Seat the seven-hole slice, then the six-hole slice.':'A wooden piece is held. Collisions can block the requested move.';
 e.simulate(.5);return e.interface;
}};
