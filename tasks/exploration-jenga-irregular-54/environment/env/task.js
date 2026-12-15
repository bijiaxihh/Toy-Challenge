import {engine,vec,q,position,axis,THREE} from './engine.js';
const rows=await(await fetch(new URL('./layout.json',import.meta.url))).json();
export default {id:'spatial-support-jenga-irregular-54',canvas:[960,720],async create({canvas,seed}){
 const e=await engine(canvas,{physicsScale:1000,physicsStep:1/1920,solverIterations:48,contactFrequency:600,softCcdPrediction:2,maxPenetrationMm:.5,
  density:600,friction:.45,translation:80,rotation:90,moveTime:1,catchup:.3,releaseTime:.5,waitTime:1,stableTime:10,normalizedPick:true,oneHand:true,
  handForce:8,handTorque:.06,handFrequency:45,tableX:520,tableZ:520,cameraTarget:[0,200,0],distance:780,azimuth:24,elevation:20});
 e.world.integrationParameters.numInternalPgsIterations=8;
 e.world.integrationParameters.normalizedAllowedLinearError=.00001;
 const pieces=[],origin=new Map(),extra=[];
 for(const row of rows)for(const slot of row.slots){
  const odd=row.row%2===1,n={L:-25,M:0,R:25,F:25,B:-25}[slot];
  const p=[row.x+(odd?0:n),15*(row.row-.5),row.z+(odd?n:0)],id=`${row.row}${slot}`;
  const o=e.object(id,['#d9b785','#d5ad77','#e0c394'][pieces.length%3],p,q(0,odd?0:90,0));
  e.box(o,[75,15,25]);o.body.setLinearDamping(.03);o.body.setAngularDamping(.04);
  pieces.push(o);origin.set(id,{row:row.row,slot,position:p,odd});
 }
 if(pieces.length!==54)throw Error('The authored game middle must retain all 54 blocks');
 e.canPick=id=>!origin.has(id)?{accepted:false,error:'Select a wooden block.'}:origin.get(id).row>=26?{accepted:false,error:'Choose a block below row 26.'}:null;
 const owner=new Map();for(const o of e.objects.values())for(const c of o.colliders)owner.set(c.handle,o);
 let graph=[],rooted=new Set(),checks=0,nextCheck=0,lost=null,playing=null,placed=null;
 const handled=new Set(),extracted=new Set();
 function bearingEdges(){
  const totals=new Map(),visited=new Set();
  for(const a of pieces)for(const ca of a.colliders){const pairs=[];e.world.contactPairsWith(ca,cb=>{const key=[ca.handle,cb.handle].sort((x,y)=>x-y).join(':');if(!visited.has(key)){visited.add(key);pairs.push(cb);}});
   for(const cb of pairs){const b=owner.get(cb.handle);if(!b)continue;e.world.contactPair(ca,cb,(m,flip)=>{
    const ny=m.normal().y*(flip?-1:1);let J=0;for(let i=0;i<m.numContacts();i++)J+=Math.max(0,m.contactImpulse(i));if(J<=1e-10||Math.abs(ny)<1e-6)return;
    const lo=ny>0?a:b,hi=ny>0?b:a,key=lo.id+'>'+hi.id;totals.set(key,(totals.get(key)??0)+J*Math.abs(ny));
   });}
  }
  return [...totals].filter(([,J])=>J>1e-8).map(([key,J])=>({from:key.split('>')[0],to:key.split('>')[1],upwardImpulse:J/1000}));
 }
 function reach(){const seen=new Set(['table']);for(let i=0;i<54;i++){let changed=false;for(const r of graph)if(seen.has(r.from)&&!seen.has(r.to)){seen.add(r.to);changed=true;}if(!changed)break;}return seen;}
 function onOriginalRow(o){return Math.abs(position(o).y-origin.get(o.id).position[1])<7.5&&rooted.has(o.id);}
 function vacatedOriginalCell(o){
  const info=origin.get(o.id),p=position(o),d=p.clone().sub(vec(...info.position));
  // Bookkeeping only: actual continuous collision still governs every motion.
  return Math.abs(d.y)>15||Math.abs(d.x)>(info.odd?75:25)||Math.abs(d.z)>(info.odd?25:75);
 }
 e.stepHook=(dt,when)=>{
  if(when!=='after'||e.interface.time()<nextCheck||lost)return;nextCheck=e.interface.time()+1/120;checks++;
  graph=bearingEdges();rooted=reach();
  const held=new Set(Object.values(e.hands).filter(Boolean).map(h=>h.id));for(const id of held)handled.add(id);
  if(playing&&onOriginalRow(e.objects.get(playing))&&!vacatedOriginalCell(e.objects.get(playing)))playing=null;
  for(const id of handled){const o=e.objects.get(id);if(vacatedOriginalCell(o)){extracted.add(id);if(!playing)playing=id;}}
  for(const o of pieces){if(o.id===playing||held.has(o.id))continue;const p=position(o),info=origin.get(o.id);
   if(p.y<info.position[1]-15){lost={id:o.id,time:e.interface.time()+dt,reason:'A block other than the played block fell from its level.'};e.fail(lost.reason);break;}
  }
  const top=e.objects.get('27M'),topAxis=axis(top,vec(1,0,0));
  const candidates=pieces.filter(o=>origin.get(o.id).row<26&&extracted.has(o.id)&&rooted.has(o.id)&&
   graph.some(r=>r.to===o.id&&origin.get(r.from)?.row===26)&&Math.abs(axis(o,vec(1,0,0)).dot(topAxis))>=Math.cos(Math.PI/12)&&Math.abs(position(o).y-position(top).y)<7.5);
  placed=candidates.length===1?candidates[0].id:null;
 };
 e.goal=()=>!lost&&e.empty()&&placed!==null&&rooted.has('27M')&&pieces.every(o=>o.id===placed||onOriginalRow(o));
 e.diagnostics=()=>({seed,checks,initialRows:rows,inventory:pieces.map(o=>({id:o.id,...origin.get(o.id)})),handled:[...handled],extracted:[...extracted],playing,placed,lost,loadBearingEdges:graph,supportGraph:[...rooted],resetScope:'54 free wooden blocks; disclosed self-authored natural middle; no hidden settling.'});
 e.publicText=()=>lost?'Another block fell. Reset to retry.':`Choose below 26. Add the same block to row 27, parallel to 27M. Keep hands empty for 10 seconds.${e.empty()?' Hand empty.':''}`;
 const destroy=e.interface.destroy;e.interface.destroy=()=>{extra.forEach(x=>x.dispose());destroy();};
 globalThis.jenga54={e,pieces,origin};e.interface.render();return e.interface;
}};
