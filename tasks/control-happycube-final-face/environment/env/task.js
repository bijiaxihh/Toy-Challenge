import {engine,THREE,vec,q,position,rotation,localPoint} from './engine.js';
import {installSweep,boxes,penetration} from './sweep.js';
const masks=await(await fetch(new URL('./pieces.json',import.meta.url))).json();
const layout=await(await fetch(new URL('./layout.json',import.meta.url))).json();
const labels={A:'pear',B:'pineapple',C:'grapes',D:'cherries',E:'banana',F:'apple'};
const reverse=Object.fromEntries(Object.entries(labels).map(([k,v])=>[v,k]));
export default {
 id:'spatial-align-happycube-final-face',canvas:[960,720],
 async create({canvas,seed}){
  const e=await engine(canvas,{physicsScale:1000,physicsStep:1/1920,solverIterations:40,contactFrequency:800,
   maxPenetrationMm:.7,density:120,friction:.7,softCcdPrediction:0,oneHand:true,
   handForce:8,handTorque:.1,handFrequency:60,translation:60,rotation:90,moveTime:1,
   releaseTime:2,waitTime:2,stableTime:.4,tableX:280,tableZ:240,distance:295,elevation:48,azimuth:25,
   cameraTarget:[-10,18,-10],normalizedPick:true,pickable:Object.values(labels)});
  const pieces=[],textures=[],printMaterials=[];
  for(const item of layout){
   const id=item.piece,loose=id==='cherries',rows=masks[id],r=new THREE.Matrix4();
   const m=item.rotation;r.set(m[0][0],m[0][1],m[0][2],0,m[1][0],m[1][1],m[1][2],0,m[2][0],m[2][1],m[2][2],0,0,0,0,1);
   const quat=loose?q(0,30,0):new THREE.Quaternion().setFromRotationMatrix(r);
   const start=loose?[-65,4.6,-55]:item.centerCells.map((v,i)=>v*10+(i===1?24.6:0));
   const o=e.object(id,'#28b6cf',start,quat);o.cells=[];
   const texture=await new THREE.TextureLoader().loadAsync(new URL('./'+id+'.png',import.meta.url).href);texture.colorSpace=THREE.SRGBColorSpace;textures.push(texture);
   const print=new THREE.MeshStandardMaterial({map:texture,roughness:1});printMaterials.push(print);
   for(let z=0;z<5;z++)for(let x=0;x<5;x++)if(rows[z][x]==='1'){
    const c=[(x-2)*10,0,(z-2)*10];o.cells.push(c);
    const mesh=e.box(o,[9.2,9.2,9.2],c),g=mesh.geometry,p=g.attributes.position,n=g.attributes.normal;
    const uv=g.attributes.uv;for(let j=0;j<p.count;j++)uv.setXY(j,(p.getX(j)*1000+c[0]+25)/50,1-(p.getZ(j)*1000+c[2]+25)/50);
    mesh.material=[o.material,print];for(const group of g.groups)group.materialIndex=Math.abs(n.getY(g.index.getX(group.start)))>.9?1:0;
   }
   pieces.push(o);
  }
  function shape(){
   const all=pieces.flatMap(o=>o.cells.map(c=>localPoint(o,vec(...c))));
   const center=all.reduce((v,p)=>v.add(p),vec()).multiplyScalar(1/all.length),inverse=rotation(pieces[0]).invert();
   const occupied=new Set();let residual=0;
   for(const p of all){
    const u=p.clone().sub(center).applyQuaternion(inverse).multiplyScalar(.1),cell=u.toArray().map(Math.round);
    residual=Math.max(residual,u.distanceTo(vec(...cell))*10);
    if(Math.max(...cell.map(Math.abs))!==2||residual>1.8)return {matched:false,residual};
    const key=cell.join(',');if(occupied.has(key))return {matched:false,residual,reason:'duplicate shell cell'};occupied.add(key);
   }
   return {matched:occupied.size===98,residual,cells:occupied.size};
  }
  function supportWitness(lower,upper){
   const upperCom=upper.body.worldCom(),lowerCom=lower.body.worldCom();
   if(upperCom.y<=lowerCom.y)return null;
   for(const a of lower.colliders)for(const b of upper.colliders){
    // Quasi-static moves update collider poses without refreshing native contact
    // manifolds. Require a current finite-shape witness for the SAME pair before
    // accepting its solver support; an old table manifold alone is insufficient.
    const hit=a.contactCollider(b,e.physical(.02));
    if(!hit||hit.distance>e.physical(.02)||hit.normal1.y<=0||hit.point2.y>=upperCom.y)continue;
    let supported=false;
    e.world.contactPair(a,b,(m,flipped)=>{
     if(m.normal().y*(flipped?-1:1)<=0)return;
     for(let i=0;i<m.numSolverContacts();i++)if(m.solverContactDist(i)<=e.physical(.02)&&m.solverContactPoint(i).y<upperCom.y)supported=true;
    });
    if(supported)return {lower:lower.id,upper:upper.id,distanceMm:hit.distance/e.physical(1),normalY:hit.normal1.y,
     point:vec().copy(hit.point2).multiplyScalar(1/e.physical(1)).toArray()};
   }return null;
  }
  function support(){
   const reached=new Set(),edges=[],witnesses=[];
   const connect=(a,b)=>{const w=supportWitness(a,b);if(!w)return false;reached.add(b.id);edges.push([a.id,b.id]);witnesses.push(w);return true;};
   for(const o of pieces)connect(e.table,o);
   for(let i=0;i<6;i++)for(const a of pieces)if(reached.has(a.id))for(const b of pieces)
    if(!reached.has(b.id))connect(a,b);
   return {allSupported:reached.size===6,reached:[...reached],edges,witnesses};
  }
  let audit={at:-1,shape:null,support:null,complete:false};
  e.goal=()=>{
   if(!e.empty())return false;
   const time=e.interface.time();
   if(time-audit.at>=1/120-1e-10){const s=shape(),p=s.matched?support():null;audit={at:time,shape:s,support:p,complete:s.matched&&p?.allSupported};}
   return !!audit.complete&&e.quiet(pieces,1,.03);
  };
  e.stepHook=(dt,when)=>{if(when==='after'&&pieces.some(o=>position(o).y<-20))e.fail('piece fell off table');};
  e.diagnostics=()=>({seed,shape:shape(),support:support(),cellCount:98,
   source:'image reconstruction with official blue fruit masks; hidden historical layout not recovered',
   pieceCells:Object.fromEntries(pieces.map(o=>[o.id,o.cells])),approximation:{pitchMm:10,cellSizeMm:9.2,rigidFoamApproximation:true,independentPieces:true}});
  installSweep(e,pieces);
  const submit=e.interface.submit;
  e.interface.submit=a=>submit(a.action==='pick'?{action:'pick',piece:labels[a.piece]??a.piece}:a);
  const gesture=e.interface.gesture;
  e.interface.gesture=a=>{
   if(a.type==='pick'){const id=e.pickPixel(a.x,a.y,true);if(e.hands.right?.id===id)return {action:'move'};return reverse[id]&&!e.hands.right?{action:'pick',piece:reverse[id]}:null;}
   const action=gesture(a);if(!action)return null;delete action.hand;if(action.action==='hand')return null;
   if(action.action==='wait')delete action.duration;return action;
  };
  e.interface.controls.buttons=e.interface.controls.buttons.filter(b=>b.action.action!=='hand').map(b=>({ ...b,action:b.action.action==='wait'?{action:'wait'}:b.action }));
  e.interface.controls.hint='点击水果面拿住；拖动平移，Alt＋拖动升降，Shift＋拖动旋转。空格放下；右键观察、滚轮缩放。单手准静态移动遇阻停止；放下或等待推进2秒动力学。';
  e.interface.controls.buttons.find(b=>b.action.action==='wait').label='等待 2 秒';
  const destroy=e.interface.destroy;e.interface.destroy=()=>{textures.forEach(t=>t.dispose());printMaterials.forEach(m=>m.dispose());destroy();};
  return e.interface;
 }
};
