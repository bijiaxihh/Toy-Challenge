import {engine,THREE,q,vec,position,rotation} from './engine.js';
import {makeTrack,pillar,saddle,wagon,G} from './geometry.js';
import {evaluateRailway} from './route.js';

const ID='spatial-path-brio-incline-two-joints';
export default {id:ID,canvas:[960,720],async create({canvas,seed}){
 const e=await engine(canvas,{physicsScale:1000,physicsStep:1/1200,solverIterations:24,contactFrequency:360,softCcdPrediction:1,
  maxPenetrationMm:.7,auditInterval:1/60,translation:150,rotation:90,moveTime:1,catchup:.25,releaseTime:.3,waitTime:1,
  stableTime:0,normalizedPick:true,handForce:8,handTorque:.15,handFrequency:60,density:650,friction:.4,
  tableX:1050,tableZ:920,cameraTarget:[0,35,35],distance:1300,maxViewDistance:2200,elevation:48,azimuth:12});
 const tracks=[],supports=[],targets={},R=G.radius,L=G.straight;
 function addArc(id,cx,cz,start,sweep,h0,rise,plastic=false){
  const mid=start+sweep/2,origin=[R*Math.cos(mid),R*Math.sin(mid)],pos=[cx+origin[0],h0+.12,cz+origin[1]];
  const def={arc:true,radius:R,start,sweep,origin,length:R*sweep,rise,plastic};
  const o=makeTrack(e,id,def,pos);tracks.push(o);targets[id]={position:pos.slice(),quaternion:q().toArray()};return o;
 }
 for(let i=0;i<4;i++)addArc(`wood-curve-${i}`, -L/2,0,Math.PI/2+i*Math.PI/4,Math.PI/4,0,0);
 const backDef={arc:false,length:L,rise:50,plastic:false};
 const incline=makeTrack(e,'wood-incline-loose',backDef,[-70,0,330],q(0,0,-Math.atan2(50,L)*180/Math.PI));
 tracks.push(incline);targets[incline.id]={position:[0,.12,-R],quaternion:q().toArray()};
 // Reset-only placement of a rigid curved track resting naturally on the table.
 let min=Infinity;for(const m of incline.group.children){const a=m.geometry?.attributes?.position;if(!a)continue;for(let i=0;i<a.count;i++){
  const p=vec(a.getX(i)*1000,a.getY(i)*1000,a.getZ(i)*1000).applyQuaternion(m.quaternion).add(m.position.clone().multiplyScalar(1000)).applyQuaternion(rotation(incline));min=Math.min(min,p.y);
 }}
 e.setPose(incline,[-70,-min+.2,330]);
 const red0=addArc('red-ascending-curve',L/2,0,-Math.PI/2,Math.PI/2,50,50,true);
 const red1=addArc('red-descending-curve',L/2,0,0,Math.PI/2,100,-50,true);
 // The second source incline descends along the directed oval. Pairing is
 // based on finite male/socket geometry, not an author-only endpoint label.
 const frontTrack=makeTrack(e,'wood-incline-front',{arc:false,length:L,rise:-50,plastic:false},[0,50.12,R],q(0,180));
 tracks.push(frontTrack);targets[frontTrack.id]={position:[0,50.12,R],quaternion:q(0,180).toArray()};
 function column(id,pos,yaw=0){const o=pillar(e,id,pos);if(yaw)e.setPose(o,pos,q(0,yaw));supports.push(o);return o;}
 column('pillar-high-back',[L/2,0,-R]);column('pillar-high-front',[L/2,0,R]);
 column('pillar-crest-bottom',[L/2+R,0,0],-90);column('pillar-crest-top',[L/2+R,50.12,0],-90);
 for(const [i,theta]of [[0,-Math.PI/4],[1,Math.PI/4]]){
  const x=L/2+R*Math.cos(theta),z=R*Math.sin(theta),yaw=-(theta+Math.PI/2)*180/Math.PI;
  column(`pillar-curve-${i}`,[x,0,z],yaw);supports.push(saddle(e,`red-saddle-${i}`,[x,50.12,z],yaw));
 }
 const vehicle=wagon(e,[-340,11.2,315],q(0,-30));
 const evaluation=evaluateRailway(e,{tracks,supports,incline,vehicle});
 let tracing=false,last=-1,trace=[];
 e.stepHook=(_dt,phase)=>{
  if(phase!=='after'||!tracing)return;
  const sample=e.elapsed-last>=1/60;
  // Once a route begins, every actual physics substep checks its finite path,
  // full joint graph, both hands and all chassis/wheel external bearing.
  if(evaluation.active()||sample)evaluation.update();
  if(sample){last=e.elapsed;trace.push(evaluation.sample());}
 };
 e.goal=()=>evaluation.complete();
 e.publicText=()=>evaluation.complete()?'The restored railway carried the whole wagon across both joints.':'Restore the incline, then drive the four-wheel wagon through both repaired joints.';
 e.diagnostics=()=>({seed,geometry:G,targets,trackDefinitions:tracks.map(o=>({id:o.id,...o.native,ends:o.ends})),railway:evaluation.snapshot(),trace,
  inventory:{tracks:tracks.length,pillars:6,saddles:2,wagon:1,wheels:4}});
 const overlay=new THREE.Scene(),oc=new THREE.OrthographicCamera(0,960,720,0,.1,10);oc.position.z=2;
 const texture=await new THREE.TextureLoader().loadAsync(new URL('./assets/33995-006-63399500-4.webp',import.meta.url).href);texture.colorSpace=THREE.SRGBColorSpace;
 const photo=new THREE.Mesh(new THREE.PlaneGeometry(246,143),new THREE.MeshBasicMaterial({map:texture,depthTest:false}));photo.position.set(825,643,0);overlay.add(photo);
 const render=e.interface.render,destroy=e.interface.destroy;e.interface.render=()=>{render();e.renderer.autoClear=false;e.renderer.clearDepth();e.renderer.render(overlay,oc);e.renderer.autoClear=true;};
 e.interface.destroy=()=>{texture.dispose();photo.geometry.dispose();photo.material.dispose();destroy();};
 globalThis.brioInitialGeometry=tracks.map(o=>({id:o.id,position:position(o).toArray(),quaternion:rotation(o).toArray(),ends:o.ends,
  solids:o.group.children.map(m=>({vertices:Array.from(m.geometry.attributes.position.array,x=>x*1000),position:m.position.clone().multiplyScalar(1000).toArray(),quaternion:m.quaternion.toArray()}))}));
 try{e.simulate(1);}catch(error){
  // Preserve failed reset diagnostics without replacing or masking the fault.
  globalThis.brioFailedReset=e.interface.snapshot();
  e.interface.render();throw error;
 }
 tracing=true;evaluation.update();return e.interface;
}};
