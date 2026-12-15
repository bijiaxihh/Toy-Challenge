import {engine,vec,q,position,rotation,THREE} from './engine.js';
import {StabilityWindow} from './stability-window.js';
const G=await(await fetch(new URL('./geometry.json',import.meta.url))).json();
export default {id:'spatial-support-tumi-ishi-seven-stone-tower',canvas:[960,720],async create({canvas,seed}){
 const e=await engine(canvas,{physicsScale:1000,explicitConvexTopology:true,physicsStep:G.physics.physicsStep,solverIterations:G.physics.solverIterations,
  contactFrequency:G.physics.contactFrequency,maxPenetrationMm:G.physics.maxPenetrationMm,softCcdPrediction:2,
  density:600,friction:G.physics.friction,translation:140,rotation:90,moveTime:1,catchup:.3,releaseTime:.6,waitTime:1,stableTime:G.physics.physicsStep,
  normalizedPick:true,handForce:8,handTorque:.12,handFrequency:45,tableX:700,tableZ:600,
  cameraTarget:[0,145,25],distance:930,elevation:24,azimuth:15});
 const stones=[],textures=[];
 function grain(color,index){
  const c=document.createElement('canvas');c.width=256;c.height=256;const ctx=c.getContext('2d');ctx.fillStyle=color;ctx.fillRect(0,0,256,256);
  for(let i=0;i<180;i++){
   const x=i*1.7;ctx.beginPath();for(let y=0;y<=256;y+=4){const dx=3*Math.sin(y*.025+i*.071+index)+1.8*Math.sin(y*.061+i*.019);if(y===0)ctx.moveTo(x+dx,y);else ctx.lineTo(x+dx,y);}
   ctx.strokeStyle=`rgba(43,24,8,${.04+.05*(.5+.5*Math.sin(i*13.7))})`;ctx.lineWidth=.5+(.5+.5*Math.sin(i*7.13));ctx.stroke();
  }
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;textures.push(t);return t;
 }
 for(let i=0;i<G.stones.length;i++){
  const s=G.stones[i],init=G.initial[s.id],o=e.object(s.id,s.color,init.position,new THREE.Quaternion(...init.quaternion));
  o.body.setLinearDamping(G.physics.linearDamping);o.body.setAngularDamping(G.physics.angularDamping);
  const mesh=e.convex(o,s.vertices,s.triangles);o.colliders[0].setDensity(s.density_kg_m3/1e9);o.body.recomputeMassPropertiesFromColliders();
  const ps=mesh.geometry.attributes.position,uv=[];for(let j=0;j<ps.count;j++)uv.push(ps.getX(j)*1000/s.dimensions_estimate_mm[0]+.5,ps.getY(j)*1000/s.dimensions_estimate_mm[1]+.5);
  mesh.geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));mesh.material.map=grain(s.color,i);mesh.material.color.set('#ffffff');mesh.material.roughness=.78;mesh.material.needsUpdate=true;
  stones.push(o);
 }
 let graph=[],chain=[],tableRoots=[];const impulseThreshold=1e-8;
 function carrying(lower,upper){
  if(upper.body.worldCom().y<=lower.body.worldCom().y)return 0;
  let upward=0;
  for(const a of lower.colliders)for(const b of upper.colliders)e.world.contactPair(a,b,(m,flipped)=>{
   const ny=m.normal().y*(flipped?-1:1);if(ny<=0)return;
   for(let k=0;k<m.numContacts();k++)upward+=Math.max(0,m.contactImpulse(k))*ny;
  });return upward;
 }
 function relations(){
  graph=[];tableRoots=[];
  for(const s of stones){const impulse=carrying(e.table,s);if(impulse>impulseThreshold)tableRoots.push(s.id);}
  for(const a of stones)for(const b of stones)if(a!==b){const impulse=carrying(a,b);if(impulse>impulseThreshold)graph.push({lower:a.id,upper:b.id,upwardImpulse:impulse});}
  chain=[];if(tableRoots.length===1){
   const visit=(id,path)=>{if(path.length===7){chain=path;return true;}for(const edge of graph.filter(x=>x.lower===id)){if(!path.includes(edge.upper)&&visit(edge.upper,[...path,edge.upper]))return true;}return false;};visit(tableRoots[0],[tableRoots[0]]);
  }
  return chain.length===7;
 }
 const stability=new StabilityWindow(stones.map(s=>s.id));
 e.stepHook=(dt,when)=>{
  if(when!=='after')return;
  relations();
  const key=e.empty()&&chain.length===7?chain.join('>'):null;
  stability.push(e.interface.time()+dt,key,stones.map(s=>({position:position(s).toArray(),quaternion:rotation(s).toArray()})));
 };
 // The window itself supplies the complete 0.6 s hold. One engine substep
 // recognizes the already-mature window now, without another observation delay.
 e.goal=()=>e.empty()&&chain.length===7&&stability.result.ready;
 const submit=e.interface.submit;e.interface.submit=a=>{
  const result=submit(a);
  if(result.accepted&&a.action==='pick')stability.clear();
  return result;
 };
 e.publicText=()=>e.empty()?'Build one freestanding seven-stone tower.':'One or both hands are holding a stone.';
 e.diagnostics=()=>({seed,carryingEdges:graph,tableRoots,carryingChain:chain,quiet:e.quiet(stones,3,.12),stabilityWindow:stability.result,stabilityCriteria:{duration:.6,translationRangeMm:1.8,rotationRangeBoundRad:.072},initialRegistration:'source001 left four-stone tower, finite facet contact construction only; no hidden stepping',materialApproximation:G.physics});
 globalThis.tumi={e,stones,G};
 const destroy=e.interface.destroy;e.interface.destroy=()=>{textures.forEach(t=>t.dispose());destroy();};
 return e.interface;
}};
