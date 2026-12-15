import {engine,THREE,vec,q,position,rotation,localPoint,axis} from './engine.js';
import {X,Z,NODES,COLORS,wiring,solveCircuit} from './circuit.js';
export default {id:'exploration-snap-circuit-bridge',canvas:[960,720],async create({canvas,seed=1}){
 // Rigid contacts must resist the public hand-force limit even when a bridge is
 // caught beneath the carrier; contact softness must not permit interpenetration.
 const e=await engine(canvas,{physicsScale:1000,physicsStep:1/480,solverIterations:32,contactFrequency:1200,softCcdPrediction:3,maxPenetrationMm:1.2,auditSnapshots:true,translation:200,rotation:120,moveTime:.65,catchup:.3,releaseTime:.55,stableTime:.6,normalizedPick:true,handForce:12,handTorque:.3,handFrequency:75,density:850,friction:.6,tableX:640,tableZ:470,cameraTarget:[0,40,0],distance:650,elevation:15,azimuth:12});
 const rows=wiring(seed),base=e.object('rack','#b9c6c6',[0,0,0],q(),true);e.box(base,[300,10,270],[0,5,0]);
 e.box(base,[270,75,5],[0,47.5,-100],q(),'#395d65');
 for(const x of [-142,142])e.box(base,[8,12,260],[x,16,0],q(),'#8aa5a9');
 const terminals=[],metal=new Map();
 function conductive(o,from,node){for(const c of o.colliders.slice(from))metal.set(c.handle,{node,collider:c});}
 function terminal(id,node,x,z){const o=e.object(id,'#c7cbd0',[x,0,z],q(),true);e.cylinder(o,10,2,[0,15,0]);e.cylinder(o,3,10,[0,21,0]);conductive(o,0,node);terminals.push({id,node,point:vec(x,16,z),object:o});return o;}
 for(let r=0;r<3;r++)for(let c=0;c<4;c++)terminal(`terminal${r}${c}`,rows[r][c],X[c],Z[r]);
 terminal('sourcePositive','P',-112,0);terminal('sourceNegative','N',112,0);
 // Back-of-rack wiring is continuous, visible insulated conductor. The blank
 // front is the actual component mount, not a separately added viewing screen.
 const wire=e.object('fixedWires','#657078',[0,0,0],q(),true);
 function segment(a,b,color,r=1.1){
  const va=vec(...a),vb=vec(...b),d=vb.clone().sub(va),length=d.length();if(length<1e-8)return;
  const turn=new THREE.Quaternion().setFromUnitVectors(vec(0,1,0),d.clone().normalize()),count=Math.ceil(length/45);
  for(let i=0;i<count;i++){const mid=va.clone().lerp(vb,(i+.5)/count);e.cylinder(wire,r,length/count,mid.toArray(),turn,color);}
 }

 const anchors={P:[-114,72,-109],N:[114,72,-109],A:[-90,34,-109],B:[-30,34,-109],C:[30,34,-109],D:[90,34,-109]};
 for(let r=0;r<3;r++)for(let c=0;c<4;c++){
  const n=rows[r][c],x=X[c]+(r-1)*4,depth=-108-r*5,h=11.5;
  segment([X[c],14,Z[r]],[x,h,Z[r]],'#77878b',.85);segment([x,h,Z[r]],[x,h,-104],'#77878b',.85);
  segment([x,h,-104],[x,h,depth],COLORS[n]);const a=anchors[n],bend=[x,a[1]+(c-1.5)*2.8,depth];
  segment([x,h,depth],bend,COLORS[n]);segment(bend,[a[0],a[1],depth],COLORS[n]);segment([a[0],a[1],depth],a,COLORS[n]);
 }
 // Each node is tied to a real battery contact or the exposed two terminals of
 // a lamp. Colors identify visible conductors only, not a hidden truth table.
 const lampMeshes=[];
 for(let i=0;i<2;i++){
  const x=i?66:-66,o=e.object('lamp'+(i+1),'#e5d4b1',[x,0,106],q(),true);e.box(o,[49,20,38],[0,20,0],q(),'#d1b571');e.cylinder(o,15,21,[0,39,0],q(),'#eee9bf');e.cylinder(o,12,7,[0,53,0],q(),'#fff4bd');lampMeshes.push(o.group.children.at(-1));
  e.label(o,String(i+1),[0,72,0],'#39454b',15);
  const nodes=i?['C','D']:['A','B'];
  nodes.forEach((n,j)=>{const side=(i?1:-1)*(125+j*7),end=[x+(j?14:-14),18,106],a=anchors[n];segment(a,[side,a[1],-109],COLORS[n]);segment([side,a[1],-109],[side,13+j*3,120],COLORS[n]);segment([side,13+j*3,120],end,COLORS[n]);});
 }
 for(const[n,x]of[['P',-112],['N',112]]){const a=anchors[n];segment(a,[x,76,-109],COLORS[n]);segment([x,76,-109],[x,76,-124],COLORS[n]);segment([x,76,-124],[x,12,-124],COLORS[n]);segment([x,12,-124],[x,12,0],COLORS[n]);segment([x,12,0],[x,15,0],COLORS[n]);}
 for(const n of NODES){const a=anchors[n];const o=e.object('wireMark'+n,COLORS[n],a,q(),true);e.cylinder(o,3,2,[0,0,0],q(90,0,0));conductive(o,0,n);e.label(o,{P:'+',N:'−',A:'1a',B:'1b',C:'2a',D:'2b'}[n],[0,7,-3],'#29343d',13);}
 const battery=e.object('battery','#d9843f',[0,39.5,0]);e.box(battery,[218,25,150],[0,0,0],q(),'#d9843f');
 e.box(battery,[188,3,126],[0,14,0],q(),'#f5c581');
 for(const x of [-112,112]){e.ring(battery,6.2,10,10,[x,-16,0],q(90,0,0),'#c77e3b',16);const start=battery.colliders.length;e.ring(battery,5.5,10,3,[x,-22,0],q(90,0,0),'#c7cbd0',16);conductive(battery,start,x<0?'supply+':'supply-');}
 e.label(battery,'3 V',[0,25,0],'#382d23',30);
 const bars=[];
 for(let i=0;i<3;i++){
  const o=e.object('bridge'+(i+1),['#3e91bf','#5c9f9a','#6b91b7'][i],[0,17.5,Z[i]]);
  e.box(o,[36,4,10],[0,4,0]);
  for(const x of[-24,24]){const start=o.colliders.length;e.ring(o,5.5,10,3,[x,0,0],q(90,0,0),'#c7cbd0',16);conductive(o,start,o.id);}
  const start=o.colliders.length;e.box(o,[30,1.2,3],[0,6.7,0],q(),'#c7cbd0');conductive(o,start,o.id);bars.push(o);
 }
 let enabled=false,last={edges:[],batteryContacts:[],currents:[0,0],short:false};
 const sw=e.object('switch','#43545b',[0,17,130],q(),true);e.box(sw,[36,13,22]);const lever=e.box(sw,[16,7,16],[enabled?7:-7,10,0],q(),'#efede7');e.label(sw,'I / O',[0,28,0],'#344049',18);
 function circuit(){
  const edges=[],seen=new Set(),touches=[];
  for(const[handle,a]of metal){
   const nearby=[];e.world.contactPairsWith(a.collider,b=>{if(b.handle>handle&&metal.has(b.handle))nearby.push(b);});
   for(const b of nearby){const nb=metal.get(b.handle);if(a.node===nb.node)continue;
    const hit=a.collider.contactCollider(b,e.physical(.08));
    if(!hit||hit.distance>e.physical(.08)||hit.distance<e.physical(-.4))continue;
    const key=[a.node,nb.node].sort().join('|');if(seen.has(key))continue;seen.add(key);edges.push([a.node,nb.node]);touches.push({a:a.node,b:nb.node,distanceMm:hit.distance/e.physical(1)});
   }
  }
  const solved=solveCircuit(edges,enabled,['supply+','supply-']);return last={...solved,edges,touches,enabled};
 }
 e.customSubmit=a=>{if(a.action==='switch'){enabled=!enabled;lever.position.x=(enabled?7:-7)/1000;return{accepted:true,error:null};}return{accepted:false,error:'Unknown action'};};
 e.goal=()=>e.empty()&&last.currents.every(i=>i>.035);
 e.stepHook=(dt,when)=>{if(when!=='after')return;const state=circuit();lampMeshes.forEach((m,i)=>{m.material.emissive=new THREE.Color('#ffb13b');m.material.emissiveIntensity=Math.min(1.5,state.currents[i]*24);});};
 e.diagnostics=()=>({seed,circuit:circuit(),terminalNodes:rows,terminalPoints:terminals.map(t=>({id:t.id,node:t.node,position:t.point.toArray()}))});
 const iface=e.interface;iface.controls.buttons.push({label:'电源开关',action:{action:'switch'}});iface.controls.hint='两手可分别拿住电源和桥条；拖动移动，Alt＋拖动升降，空格松手。右键绕看背面线路；1/2 切换手。目标是两盏灯同时发光并松开双手。';
 const gesture=iface.gesture;iface.gesture=a=>{if(a.type==='pick'&&e.pickPixel(a.x,a.y,true)==='switch')return{action:'switch'};return gesture(a);};
 e.simulate(.5);iface.observe=()=>({feedback:{},text:null});return iface;
}};
