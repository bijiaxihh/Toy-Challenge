import {engine,vec,q,position,axis,rotation,localOf,THREE} from './engine.js';
import {addPlate} from './plate.js';
const G=await(await fetch(new URL('./source-geometry.json',import.meta.url))).json();
const C={R:'#ce3734',Y:'#efc62b',W:'#f5f1dd',B:'#2873c1',K:'#363532'};
const H=42,D=2,R=6;
export default {id:'spatial-support-menara-loaded-floor-lift',canvas:[960,720],async create({canvas,seed}){
 const e=await engine(canvas,{physicsScale:1000,physicsStep:1/1920,solverIterations:64,contactFrequency:120,softCcdPrediction:2,maxPenetrationMm:.7,auditInterval:1/60,
 translation:45,rotation:45,moveTime:1,catchup:.35,releaseTime:.5,stableTime:.6,normalizedPick:true,
 handForce:4,handTorque:.12,handFrequency:90,density:600,friction:.5,tableX:650,tableZ:650,cameraTarget:[-20,62,-20],distance:640,elevation:40,azimuth:20});
 const floors={},columns={},floorInfo={},cargo=[],meshes=[],decor=[];
 function floor(id,shape,x,y,z,yaw=0){
  const src=G[shape],o=e.object(id,'#7d9d60',[x,y,z],q(90,yaw,0));
  meshes.push(addPlate(e,o,src.poly,D,src.holes??[]));floors[id]=o;floorInfo[id]={shape,x,y,z,yaw};
  for(const [c,a,b]of src.bases){
   const g=new THREE.CircleGeometry(.008,32),m=new THREE.MeshStandardMaterial({color:C[c],side:THREE.DoubleSide,roughness:.9});
   const disk=new THREE.Mesh(g,m);disk.position.set(a/1000,b/1000,-.00105);disk.rotation.x=Math.PI;disk.userData.piece=id;o.group.add(disk);decor.push(g,m);
   const ringg=new THREE.RingGeometry(.008,.009,32),ringm=new THREE.MeshStandardMaterial({color:'#d9d4a0',side:THREE.DoubleSide,roughness:.9}),ring=new THREE.Mesh(ringg,ringm);ring.position.copy(disk.position);ring.rotation.x=Math.PI;ring.userData.piece=id;o.group.add(ring);decor.push(ringg,ringm);
  }
  return o;
 }
 function column(id,lower,index,isCargo=false){
  const f=floorInfo[lower],base=G[f.shape].bases[index],[c,a,b]=base;
  const v=vec(a,b,0).applyQuaternion(q(90,f.yaw,0)).add(vec(f.x,f.y,f.z));
  const o=e.object(id,C[c],[v.x,f.y+D/2+H/2+.005,v.z]);e.cylinder(o,R,H);columns[id]=o;o.lower=lower;o.baseIndex=index;o.base=[a,b];if(isCargo)cargo.push(o);return o;
 }
 floor('ground-left','base_left',0,1,0);floor('ground-rear','base_rear',0,1,0);floor('ground-right','base_right',0,1,0);
 for(let i=0;i<3;i++)column('old-'+i,'ground-left',i);
 floor('crescent','crescent',-67,45,-2.5,105);
 for(const i of [0,2,3])column('cargo-'+i,'crescent',i,true);
 for(let i=0;i<3;i++)column('rear-'+i,'ground-rear',i);
 floor('receiver','spiral',8.85,45,-94.88,75);
 for(let i=0;i<3;i++)column('receiving-'+i,'receiver',i);
 // This independently loaded branch is a developmental source approximation.
 // Its present upper plate does not overhang the cargo; see author diagnosis.
 for(let i=0;i<4;i++)column('branch-base-'+i,'ground-right',i);
 floor('branch-one','leaf',61.32,45,23.89,45);
 for(const i of [0,1,3])column('branch-one-'+i,'branch-one',i);
 floor('branch-two','leaf',53.19,89,26.78,75);
 for(const i of [0,1,3])column('branch-two-'+i,'branch-two',i);
 floor('overhang','leaf',45.86,133,33.42,100);
 const receiving=[0,1,2].map(i=>columns['receiving-'+i]);
 const all=[...Object.values(floors),...Object.values(columns)];
 function supported(lo,up){
  if(up.body.worldCom().y<=lo.body.worldCom().y)return false;
  for(const a of lo.colliders){let yes=false;const pairs=[];e.world.contactPairsWith(a,b=>{if(up.colliders.some(c=>c.handle===b.handle))pairs.push(b);});
   for(const b of pairs)e.world.contactPair(a,b,(m,flip)=>{if(m.normal().y*(flip?-1:1)<.25)return;for(let i=0;i<m.numSolverContacts();i++)if(m.solverContactDist(i)<=e.physical(.15)&&m.solverContactDist(i)>=e.physical(-.4))yes=true;});if(yes)return true;
  }return false;
 }
 function onBase(c){const f=floors[c.lower],p=localOf(f,position(c)),up=axis(c,vec(0,1,0)),n=axis(f,vec(0,0,-1));return {gap:Math.abs(p.z)-D/2-H/2,offset:Math.hypot(p.x-c.base[0],p.y-c.base[1]),upright:up.dot(n)};}
 let collapsed=null,separatedCargo=null,ready=false,lastCheck=-1,relationsCache=null;
 const supportedFeet=new Map(cargo.map(c=>[c.id,vec(c.base[0],c.base[1],-D/2)]));
 let nextRelationCheck=0;
 function relations(){if(relationsCache&&Math.abs(e.interface.time()-lastCheck)<.008)return relationsCache;lastCheck=e.interface.time();return relationsCache={receiving:receiving.filter(c=>supported(c,floors.crescent)).map(c=>c.id),cargo:cargo.map(c=>({id:c.id,supported:supported(floors.crescent,c),...onBase(c)}))};}
 e.stepHook=(_dt,stage)=>{if(stage!=='after'||collapsed||separatedCargo||!ready)return;
  for(const c of Object.values(columns)){
   const f=floors[c.lower],n=axis(f,vec(0,0,-1)),height=position(c).sub(position(f)).dot(n);
   // Actual lying down/falling below its loaded floor. Transient contact loss,
   // modest rocking or moving away from a painted centre does not fail a card.
   if(height<8){collapsed=`The ${c.id.startsWith('cargo')?'carried column':'temple column'} fell over or fell below its supporting floor.`;break;}
  }
  for(const [id,info]of Object.entries(floorInfo))if(info.y>2&&id!=='crescent'&&position(floors[id]).y<info.y-25){collapsed='A temple floor collapsed.';break;}
  if(collapsed){e.fail(collapsed);return;}
  // Track a single relation: unsupported travel relative to the floor, from
  // the last actual supported foot location. This also detects separate travel
  // above the floor's outline and does not reject a harmless contact gap alone.
  // Half a column height is a deliberately broad, disclosed engineering margin,
  // not a manufacturer measurement or a requirement to match the author's path.
  if(e.elapsed<nextRelationCheck)return;nextRelationCheck=e.elapsed+1/120;
  for(const c of cargo){
   const f=floors.crescent,foot=position(c).addScaledVector(axis(c,vec(0,1,0)),-H/2),local=localOf(f,foot);
   if(supported(f,c)){supportedFeet.set(c.id,local);continue;}
   const from=supportedFeet.get(c.id),travel=local.distanceTo(from);
   if(travel>H/2){
    separatedCargo={id:c.id,time:e.elapsed,footGapMm:-local.z-D/2,unsupportedRelativeTravelMm:travel,lastSupportedFoot:from.toArray(),currentFoot:local.toArray()};
    e.fail('A carried column was transported separately from its floor. Reset to retry the card.');break;
   }
  }
 };
 e.goal=()=>{if(!ready||collapsed||separatedCargo||!e.empty()||!e.quiet(all,2,.06))return false;const r=relations();return r.receiving.length>0&&r.cargo.every(c=>c.supported&&c.upright>.9&&c.offset<=2.5)&&position(floors.crescent).y>70;};
 e.diagnostics=()=>({seed,collapsed,separatedCargo,supportedFeet:Object.fromEntries([...supportedFeet].map(([id,p])=>[id,p.toArray()])),relations:relations(),floorInfo,cargo:cargo.map(c=>c.id),inventory:Object.fromEntries(Object.entries(columns).map(([id,c])=>[id,{lower:c.lower,baseIndex:c.baseIndex}]))});
 e.publicText=()=>separatedCargo?'A carried column left its floor. Reset to try this construction card again.':collapsed?'A column or floor fell. Reset to try this construction card again.':'Move the crescent floor with its two red columns and white column to the free blue, white and black column group one level higher. Keep the cargo standing; let go to finish.';
 e.simulate(2);ready=true;
 const destroy=e.interface.destroy;e.interface.destroy=()=>{meshes.forEach(g=>g.dispose());decor.forEach(g=>g.dispose());destroy();};return e.interface;
}};
