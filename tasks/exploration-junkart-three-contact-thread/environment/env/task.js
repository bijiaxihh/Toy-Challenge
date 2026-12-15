import {engine,THREE,vec,q,position,rotation,localOf} from './engine.js';
import {circle,offset,plate,hull,boundaryInside,section} from './geometry.js';

const ID='spatial-align-junkart-three-contact-thread';
const SIZE={plate:42,depth:3,hole:4.5,holeY:-10,rod:60,radius:3.25,bevel:.25};

export default {id:ID,canvas:[960,720],async create({canvas,seed}){
 const e=await engine(canvas,{physicsScale:1000,physicsStep:1/3840,solverIterations:64,contactFrequency:600,
  softCcdPrediction:2,maxPenetrationMm:.5,auditInterval:1/60,translation:50,rotation:90,moveTime:1,
  catchup:.3,releaseTime:.5,stableTime:.8,normalizedPick:true,handForce:4,handTorque:.015,handFrequency:45,handStiffness:120,handAngularStiffness:.02,
  density:600,friction:.45,tableX:360,tableZ:300,cameraTarget:[0,22,20],distance:360,elevation:35,azimuth:22,
  pickable:['base','rod']});
 const paper=[];
 for(const [number,label,z] of [[4,'TOUCH 3 PARTS',-15],[6,'FIT / PASS THROUGH',30]]){
  const c=document.createElement('canvas');c.width=400;c.height=560;const ctx=c.getContext('2d');
  ctx.fillStyle='#faf6d7';ctx.fillRect(0,0,400,560);ctx.strokeStyle='#303846';ctx.lineWidth=10;ctx.strokeRect(8,8,384,544);
  ctx.fillStyle='#263e51';ctx.font='bold 135px sans-serif';ctx.textAlign='center';ctx.fillText(String(number),200,165);
  // Keep the native score numerals and pictograms, without added rule text.
  if(number===4){for(const [x,y,col]of[[80,330,'#008eac'],[165,290,'#bbc2c3'],[250,340,'#75b82f']]){ctx.fillStyle=col;ctx.fillRect(x,y,65,65);}ctx.strokeStyle='#ef731a';ctx.lineWidth=22;ctx.beginPath();ctx.moveTo(50,320);ctx.lineTo(335,365);ctx.stroke();}
  else{ctx.fillStyle='#008eac';ctx.fillRect(120,245,160,160);ctx.fillStyle='#faf6d7';ctx.beginPath();ctx.arc(200,325,27,0,2*Math.PI);ctx.fill();ctx.strokeStyle='#ef731a';ctx.lineWidth=22;ctx.beginPath();ctx.moveTo(80,385);ctx.lineTo(200,325);ctx.stroke();ctx.beginPath();ctx.moveTo(245,303);ctx.lineTo(330,260);ctx.stroke();}
  const texture=new THREE.CanvasTexture(c),material=new THREE.MeshStandardMaterial({map:texture,roughness:.9}),geometry=new THREE.PlaneGeometry(.028,.0392),mesh=new THREE.Mesh(geometry,material);
  mesh.rotation.x=-Math.PI/2;mesh.position.set(-.07,.0001,z/1000);mesh.receiveShadow=true;e.scene.add(mesh);paper.push(texture,material,geometry);
 }
 const base=e.object('base','#232527',[0,5.03,0]);e.box(base,[70,10,70]);
 const plates=[['blue','#008eac',-2,-19,12],['grey','#bbc2c3',4,0,-10],['green','#75b82f',-2,19,8]].map(([id,color,x,z,yaw])=>{
  const o=e.object(id,color,[x,31.07,z],q(90,yaw,0));
  plate(e,o,[[-21,-21],[21,-21],[21,21],[-21,21]],[circle(SIZE.hole).map(([a,b])=>[a,b+SIZE.holeY])],SIZE.depth,SIZE.bevel);
  return o;
 });
 const rod=e.object('rod','#ef731a',[-2,3.3,90],q(90,0,0));
 const profile=[[-30,3],[-29.75,3.25],[29.75,3.25],[30,3]];
 const solid=hull(e,rod,profile.flatMap(([y,r])=>circle(r,48).map(([x,z])=>[x,y,z])));
 const existing=[base,...plates],all=[...existing,rod];
 const transformed=(from,to,points)=>{const rel=rotation(to).invert().multiply(rotation(from)),shift=localOf(to,position(from));return points.map(p=>vec(...p).applyQuaternion(rel).add(shift).toArray());};
 function engagement(p){
  const points=transformed(rod,p,solid.vertices),ys=points.map(v=>v[1]);
  const lo=Math.max(-1.5,Math.min(...ys)),hi=Math.min(1.5,Math.max(...ys));
  // Require finite occupied aperture, not a 2-D crossing or a tangential kiss.
  if(hi-lo<.2)return {engaged:false,depth:Math.max(0,hi-lo),through:false};
  const levels=[lo+.001,hi-.001,-1.25,0,1.25].filter(y=>y>lo&&y<hi);
  for(const y of levels){
   const ps=section(points,solid.edges,y),aperture=offset(p.holes[0],Math.max(0,Math.abs(y)-1.25));
   if(ps.length<3||!boundaryInside(aperture,ps))return {engaged:false,depth:hi-lo,through:false};
  }
  return {engaged:true,depth:hi-lo,through:Math.min(...ys)<=-1.5+.03&&Math.max(...ys)>=1.5-.03};
 }
 function supportGraph(){
  const reached=new Set([e.table]),remaining=new Set(all),edges=[];
  for(let changed=true;changed;){changed=false;for(const o of [...remaining])for(const lower of [...reached])if(e.supports(lower,o)){
   reached.add(o);remaining.delete(o);edges.push([lower.id,o.id]);changed=true;break;
  }}
  return {allSupported:all.every(o=>reached.has(o)),edges};
 }
 function relations(){
  const contacts=existing.filter(p=>e.touching(rod,p,.05)).map(p=>p.id);
  return {contacts,engagements:Object.fromEntries(plates.map(p=>[p.id,engagement(p)])),support:supportGraph(),
   rodOnTable:e.touching(rod,e.table,.03),oldOnTable:plates.filter(p=>e.touching(p,e.table,.03)).map(p=>p.id),handsEmpty:e.empty()};
 }
 let last=-Infinity,cached=false,latest=null;
 e.goal=()=>{
  if(e.interface.status().phase!=='active')return false;
  if(!e.empty()){last=-Infinity;return false;}
  const now=e.interface.time();if(now-last<1/60-1e-10)return cached;
  last=now;latest=relations();
  const throughAll=plates.every(p=>{const aperture=latest.engagements[p.id];return aperture.engaged&&aperture.through;});
  return cached=latest.contacts.length>=3&&throughAll&&latest.support.allSupported&&!latest.rodOnTable&&!latest.oldOnTable.length;
 };
 e.stepHook=(dt,when)=>{if(when!=='after')return;for(const p of plates)if(e.touching(p,e.table,.03)||position(p).y<-25){e.fail('An existing plate fell onto the table.');break;}};
 e.diagnostics=()=>({seed,dimensions:SIZE,relations:relations(),geometry:Object.fromEntries(plates.map(p=>[p.id,p.geometryMass]))});
 e.publicText=()=>e.interface.status().phase==='failed'?'An old plate fell. Reset to try again.':e.empty()?'Hands empty. Place the orange rod to earn both cards.':'Only the active rod and base may be held; the rod may move old plates through contact.';
 const destroy=e.interface.destroy;e.interface.destroy=()=>{paper.forEach(p=>p.dispose());destroy();};
 e.simulate(.5);return e.interface;
}};
