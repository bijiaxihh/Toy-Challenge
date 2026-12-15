import {engine,THREE,RAPIER,vec,q,position,rotation,localPoint,axis} from './engine.js';
import {Network} from './circuit.js';
export default {id:'induction-snap-circuits-dimmer',canvas:[960,720],async create({canvas,seed=1}){
 const e=await engine(canvas,{physicsScale:1000,physicsStep:1/240,solverIterations:30,contactFrequency:1000,softCcdPrediction:2,translation:180,rotation:180,moveTime:.14,catchup:.06,releaseTime:.1,waitTime:.25,stableTime:.35,normalizedPick:true,handForce:12,handTorque:.3,handFrequency:85,density:850,friction:.65,tableX:600,tableZ:380,cameraTarget:[-30,8,0],distance:380,elevation:64,azimuth:0});
 const P=25, at=(c,r,y=8)=>[(c-5.5)*P,y,(r-3)*P],objects={},terminals=[],parts=[],snaps=new Map(),blockedUntil={};
 const board=e.object('base','#c6dcda',[0,2,0]);e.box(board,[265,4,190]);
 const pegs=[];for(let r=0;r<7;r++)for(let c=1;c<=10;c++){const p=at(c,r,3);e.cylinder(board,1.8,2,p,q(),'#e5efeb');pegs.push(vec(p[0],4,p[2]));}
 function print(o,text,p,size=22,color='#f5f5dc',angle=0){
  const cv=document.createElement('canvas');cv.width=512;cv.height=96;const t=cv.getContext('2d');t.fillStyle=color;t.textAlign='center';t.textBaseline='middle';t.font='bold 54px sans-serif';t.fillText(text,256,48);
  const m=new THREE.Mesh(new THREE.PlaneGeometry(size/1000,size/5000),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(cv),transparent:true,side:THREE.DoubleSide,depthWrite:false}));m.rotation.x=-Math.PI/2;m.rotation.z=angle;m.position.set(...p.map(x=>x/1000));m.userData.piece=o.id;o.group.add(m);return m;
 }
 for(let r=0;r<7;r++)print(board,String.fromCharCode(65+r),[-123,2.15,(r-3)*P],8,'#b53e32');
 for(let c=1;c<=10;c++)print(board,String(c),[(c-5.5)*P,2.15,-87],8,'#b53e32');
 function snap(o,p,node){const mesh=e.cylinder(o,4,4,p,q(),'#b9c0c2');const z={o,p:vec(...p),node,collider:o.colliders.at(-1),mesh};terminals.push(z);return z;}
 function strip(id,color,coords,label,type,values={},layer=1){
  const pts=coords.map(([c,r])=>at(c,r,8+4*(layer-1))),center=vec(...pts[0]).add(vec(...pts.at(-1))).multiplyScalar(.5),o=e.object(id,color,center.toArray());objects[id]=o;
  const d=vec(...pts.at(-1)).sub(vec(...pts[0])),turn=new THREE.Quaternion().setFromUnitVectors(vec(1,0,0),d.clone().normalize());e.box(o,[d.length()+9,2.5,12],[0,0,0],turn,color);
  const pins=pts.map((p,i)=>{const key=id+':'+i;snap(o,vec(...p).sub(center).toArray(),key);return key;});parts.push({id,type,pins,...values});
  print(o,label,[0,1.35,0],Math.max(18,d.length()-8),type==='resistor'?'#25211a':type==='battery'?'#283b36':'#f2f3df',Math.atan2(-d.z,d.x));return o;
 }
 function wire(id,coords,layer=2){return strip(id,'#345c92',coords,String(coords.length),'wire',{},layer);}
 wire('wInput',[[3,0],[3,1]],3);wire('wSwitchTop',[[1,1],[1,2]]);wire('wSwitchBottom',[[1,4],[1,5]]);
 wire('wReturn',Array.from({length:6},(_,i)=>[i+1,5]),1);wire('wBatteryReturn',[[6,5],[7,5]]);
 wire('wCollector',[[4,4],[4,5]]);wire('wMiddle',[[7,2],[7,3]]);wire('wSupply',[[5,0],[6,0]],2);wire('wSupplyHigh',[[6,0],[7,0]],3);
 for(const[id,c]of[['riserInput',3],['riserSupply',7]]){const o=e.object(id,'#345c92',at(c,0,12));objects[id]=o;e.cylinder(o,5,2.5);snap(o,[0,0,0],id+':0');parts.push({id,type:'wire',pins:[id+':0']});}
 strip('R1','#e0c74a',[[6,0],[6,2]],'R1 100Ω','resistor',{resistance:100});
 strip('R2','#e0c74a',[[3,1],[3,3]],'R2 1kΩ','resistor',{resistance:1000},2);
 strip('R3','#e0c74a',[[1,1],[3,1]],'R3 5.1kΩ','resistor',{resistance:5100});
 const led=strip('D1','#c34138',[[4,2],[6,2]],'D1  ◁|   +','led',{},2);
 // Native positive end is C6; the physical terminal order above is reversed.
 parts.find(p=>p.id==='D1').pins.reverse();
 const lens=e.cylinder(led,2.7,3,[0,3,0],q(),'#4b0908');lens.material.roughness=.23;
 const s2=strip('S2','#419c64',[[1,2],[1,4]],'S2','switch');
 e.box(s2,[10,5,15],[0,4.5,0],q(),'#244938');const button=e.box(s2,[8,3,9],[0,8.5,0],q(),'#242b25');
 for(const[id,r]of[['B1a',0],['B1b',3]]){
  const o=strip(id,'#d3d9ca',[[7,r],[7,r+2]],'B1  +  3V  −','battery',{voltage:3});
  e.box(o,[40,2,57],[27,2,0],q(),'#c9d3c6');
  for(const x of[18,36])e.cylinder(o,7,46,[x,10,0],q(90,0,0),'#d0aa5c');
  for(const z of[-27,27])e.box(o,[40,13,2],[27,8,z],q(),'#b7c3b7');
 }
 const q1=e.object('Q1','#4b9f70',at(3.6,3));objects.Q1=q1;
 const triangle=[[-15,0,0],[10,0,-25],[10,0,25],[-15,2.5,0],[10,2.5,-25],[10,2.5,25]];
 e.convex(q1,triangle,[[0,2,1],[3,4,5],[0,1,4],[0,4,3],[1,2,5],[1,5,4],[2,0,3],[2,3,5]]);
 // Q1 emitter C4, base D3, collector E4; labels and symbol remain native print.
 const qp=[at(4,2),at(3,3),at(4,4)].map((p,i)=>{const id='Q1:'+i;snap(q1,vec(...p).sub(position(q1)).toArray(),id);return id;});
 parts.push({id:'Q1',type:'pnp',pins:qp});
 function trace(o,a,b,color='#eef4de',width=.55){const av=vec(...a),bv=vec(...b),d=bv.clone().sub(av),turn=new THREE.Quaternion().setFromUnitVectors(vec(0,1,0),d.clone().normalize());const mesh=new THREE.Mesh(new THREE.CylinderGeometry(width/1000,width/1000,d.length()/1000,12),new THREE.MeshBasicMaterial({color}));mesh.position.copy(av.add(bv).multiplyScalar(.0005));mesh.quaternion.copy(turn);mesh.userData.piece=o.id;o.group.add(mesh);}
 for(const[a,b]of[[[-13,2.8,0],[-3,2.8,0]],[[-3,2.8,-11],[-3,2.8,11]],[[-3,2.8,-8],[9,2.8,-24]],[[-3,2.8,8],[9,2.8,24]],[[1,2.8,-14],[-2,2.8,-10]],[[-2,2.8,-10],[-1,2.8,-16]]])trace(q1,a,b);
 print(q1,'Q1',[4,2.85,0],11);print(q1,'PNP',[4,2.85,7],12);
 const cap=strip('C4','#469b69',[[1,2],[1,4]],'C4 100µF','cap',{capacitance:100e-6});
 // Off-board capacitor is an ordinary loose kit block resting on its metal ends.
 e.setPose(cap,[-185,2,0]);print(cap,'+',[0,1.4,-18],7);
 const cablePairs=[];
 function clip(id,color,pos,node){const o=e.object(id,color,pos);objects[id]=o;e.box(o,[8,2.5,8]);snap(o,[0,0,0],node);return o;}
 for(const [name,color,z,capPin,boardPoint]of[['red','#b43127',-25,'C4:0',at(1,2,16)],['black','#272d2e',25,'C4:1',at(1,4,16)]]){
  const ca=clip(name+'Cap',color,[-185,6,z],name+':a'),cb=clip(name+'Board',color,boardPoint,name+':b');
  parts.push({id:name+'Lead',type:'wire',pins:[name+':a',name+':b']});
  const length=210;e.world.createImpulseJoint(RAPIER.JointData.rope(e.physical(length),vec(),vec()),ca.body,cb.body,true);
  const body=e.object(name+'Cable',color,[0,0,0],q(),true),mesh=new THREE.Mesh(new THREE.BufferGeometry(),new THREE.MeshStandardMaterial({color,roughness:.7}));mesh.userData.piece=body.id;body.group.add(mesh);cablePairs.push({ca,cb,mesh,length});
 }
 const normal=o=>axis(o,vec(0,1,0)), pairKey=(a,b)=>[a.id,b.id].sort().join('|');
 function latch(a,b,ta=null,tb=null){const key=pairKey(a,b);if((blockedUntil[a.id]??0)>e.interface.time()||(blockedUntil[b.id]??0)>e.interface.time())return;let s=snaps.get(key);if(!s){s={a,b,joint:e.fixedJoint(a,b),contacts:[]};s.joint.setContactsEnabled(false);snaps.set(key,s);}if(ta&&tb&&!s.contacts.some(c=>c[0]===ta&&c[1]===tb))s.contacts.push([ta,tb]);}
 function unlatch(o){for(const[key,s]of snaps)if(s.a===o||s.b===o){e.world.removeImpulseJoint(s.joint,true);snaps.delete(key);}blockedUntil[o.id]=e.interface.time()+.3;}
 function contacts(capture=true){
  const ps=terminals.map(t=>localPoint(t.o,t.p)),out=[];
  for(let i=0;i<terminals.length;i++)for(let j=i+1;j<terminals.length;j++){
   const a=terminals[i],b=terminals[j];if(a.o===b.o||ps[i].distanceToSquared(ps[j])>81)continue;
   const hit=a.collider.contactCollider(b.collider,e.physical(.12));
   if(hit&&hit.distance<=e.physical(.12)&&hit.distance>=e.physical(-.5))out.push([a.node,b.node]);
   if(capture){const n=normal(a.o),d=ps[j].clone().sub(ps[i]),h=d.dot(n),l=d.addScaledVector(n,-h).length();if(Math.abs(Math.abs(h)-4)<.3&&l<.55&&n.dot(normal(b.o))>.997)latch(a.o,b.o,a,b);}
  }
  if(capture){const up=normal(board),bp=pegs.map(p=>localPoint(board,p));for(let i=0;i<terminals.length;i++){const t=terminals[i];if(t.o===board||normal(t.o).dot(up)<.997)continue;for(const b of bp){const d=ps[i].clone().sub(b),h=d.dot(up);if(Math.abs(h-2)<.3&&d.addScaledVector(up,-h).length()<.55){latch(board,t.o);break;}}}}
  // A captured metal snap has compliant spring contact. The rigid latch keeps
  // its faces engaged despite sub-millimetre solver separation; pulling it
  // apart removes the latch. Conductivity still requires nearby aligned metal.
  for(const s of snaps.values())for(const[a,b]of s.contacts){const d=localPoint(b.o,b.p).sub(localPoint(a.o,a.p)),n=normal(a.o),h=d.dot(n);if(Math.abs(Math.abs(h)-4)<.8&&d.addScaledVector(n,-h).length()<.9&&n.dot(normal(b.o))>.97)out.push([a.node,b.node]);}
  const unique=new Map(out.map(a=>[a.slice().sort().join('|'),a]));return [...unique.values()];
 }
 contacts();
 const net=new Network(parts),pressHands={left:false,right:false};const connectionChanges=[];let activeHand='right',electricalClock=0,edges=[],signature='',closed=false;
 function networkSignature(es){const p=Object.fromEntries(parts.flatMap(a=>a.pins).map(x=>[x,x]));const f=x=>p[x]===x?x:(p[x]=f(p[x]));const j=(a,b)=>p[f(a)]=f(b);es.forEach(([a,b])=>j(a,b));parts.filter(a=>a.type==='wire').forEach(a=>a.pins.slice(1).forEach(b=>j(a.pins[0],b)));const groups={};Object.keys(p).forEach(x=>(groups[f(x)]??=[]).push(x));return Object.values(groups).map(a=>a.sort().join(',')).sort().join(';');}
 let priorCurrent=0;let response={signature:null,held:false,age:0,on:null,off:null,complete:false};
 function evidence(dt,i){
  const held=pressHands.left||pressHands.right;
  if(signature!==response.signature){connectionChanges.push({time:e.interface.time(),before:response.signature,after:signature});if(connectionChanges.length>40)connectionChanges.shift();}if(signature!==response.signature)response={signature,held:false,age:0,on:null,off:null,complete:false};
  if(held!==response.held){
   if(held){response.on={samples:[],start:priorCurrent,max:i,qualified:false};response.off=null;response.complete=false;}
   else response.off=response.on?.qualified?{start:i,first:null,min:i,age:0,declined:false}:null;
   response.age=0;response.held=held;
  }
  response.age+=dt;
  if(held&&response.on){const on=response.on;on.max=Math.max(on.max,i);if(response.age>=.2&&response.age<=.3)on.samples.push(i);
   const early=on.samples.length?on.samples.reduce((a,b)=>a+b,0)/on.samples.length:Infinity;
   on.qualified=response.age>=.8&&on.max>.005&&on.max-on.start>.002&&early<on.start+(on.max-on.start)*.85&&i>early+.002;
  }
  if(!held&&response.off){const off=response.off;off.age+=dt;off.min=Math.min(off.min,i);if(off.age>=.24&&off.first===null)off.first=i;
   if(off.first>.002&&off.age>.6&&i<off.first*.8)off.declined=true;
   if(off.declined&&i<Math.min(.0005,off.first*.05))response.complete=true;
  }
  priorCurrent=i;
 }
 function cables(){for(const {ca,cb,mesh,length}of cablePairs){const a=position(ca),b=position(cb),mid=a.clone().lerp(b,.5),d=a.distanceTo(b);mid.y=Math.max(a.y,b.y)+Math.min(30,Math.sqrt(Math.max(0,length*length-d*d))*.12);const path=new THREE.QuadraticBezierCurve3(a.multiplyScalar(.001),mid.multiplyScalar(.001),b.multiplyScalar(.001));mesh.geometry.dispose();mesh.geometry=new THREE.TubeGeometry(path,30,.0012,8,false);}}
 function ledLight(){const i=Math.max(0,net.currents.D1??0);lens.material.color.set('#430605');lens.material.emissive.setRGB(1,.014,.006);lens.material.emissiveIntensity=i/.02*.8;}
 function buttonHit(x,y){e.interface.render();const ray=new THREE.Raycaster();ray.setFromCamera(new THREE.Vector2(x*2-1,1-y*2),e.camera);const h=ray.intersectObjects([...e.objects.values()].map(o=>o.group),true).find(h=>h.object.isMesh&&h.object.visible);return h?.object===button;}
 e.customMove=(a,hand)=>{const h=e.hands[hand];if(h&&(a.lift??0)>.3)unlatch(e.objects.get(h.id));return e.startMove(a,hand);};
 e.stepHook=(dt,when)=>{if(when!=='after')return;electricalClock+=dt;button.position.y=(pressHands.left||pressHands.right?7:8.5)/1000;
  if(electricalClock>=.005-1e-10){edges=contacts();signature=networkSignature(edges);closed=pressHands.left||pressHands.right;net.advance(edges,{S2:closed},electricalClock);evidence(electricalClock,Math.max(0,net.currents.D1??0));electricalClock=0;}ledLight();cables();};
 e.goal=()=>response.complete&&e.empty()&&!closed;
 e.diagnostics=()=>({seed,connectionChanges,circuit:net.snapshot(),edges,response:structuredClone(response),closed,parts,terminals:terminals.map(t=>({node:t.node,object:t.o.id,position:localPoint(t.o,t.p).toArray()})),latches:[...snaps.keys()],button:{pixel:(()=>{const p=e.pixel(s2,vec(0,10,0));return{x:p.x/960,y:p.y/720};})(),accessible:(()=>{const p=e.pixel(s2,vec(0,10,0));return buttonHit(p.x/960,p.y/720);})()}});
 const iface=e.interface,submit=iface.submit,gesture=iface.gesture;
 iface.submit=a=>{const hand=a.hand??activeHand;if(a.action==='hand')activeHand=a.hand;
  if(a.action==='press'){if(e.hands[hand])return{accepted:false,error:'Hand is occupied'};if(!buttonHit(a.x,a.y))return{accepted:false,error:'No exposed button at this point'};const r=e.pick('S2',hand);if(r.accepted)pressHands[hand]=true;return r;}
  if(a.action==='release')pressHands[hand]=false;return submit(a);
 };
 iface.gesture=a=>{if(a.type==='pick'&&buttonHit(a.x,a.y))return{action:'press',x:a.x,y:a.y,hand:activeHand};return gesture(a);};
 iface.controls.hint='Grip a visible part or jumper end. Drag to move; Alt-drag to lift; Shift-drag to rotate. Click S2 to hold its exposed button, then release that hand. Use 1/2 to select a hand.';
 iface.controls.buttons=iface.controls.buttons.filter(b=>!b.action.duration).map(b=>({...b,label:b.action.action==='hand'?(b.action.hand==='left'?'Left hand · 1':'Right hand · 2'):b.action.action==='release'?'Release · Space':b.action.action==='front'?'Initial view':b.action.action==='move'?(b.action.lift>0?'Lift · W':'Lower · S'):`Rotate · ${b.key.toUpperCase()}`}));iface.controls.buttons.push({label:'Wait 0.25 s',action:{action:'wait'}});
 iface.observe=()=>({feedback:{},text:null});
 e.simulate(.25);edges=contacts();net.advance(edges,{S2:false},30);response={signature:null,held:false,age:0,on:null,off:null,complete:false};ledLight();cables();return iface;
}};
