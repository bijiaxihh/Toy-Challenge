import {engine,THREE,RAPIER,vec,q,position,rotation,localPoint} from './engine.js';
const COLORS=['#76509c','#1a9ccc','#369847','#ed8a29','#db474f'];
const OUTLINE=[[-35,-17],[-19,-10],[-12,-17],[5,-21],[22,-16],[31,-7],[34,-1],[29,4],[34,11],[22,18],[4,21],[-12,17],[-19,10],[-35,17],[-29,0]];
const TIP=vec(80,0,0),LINE=40,HALF=12;
const BAG={x:235,z:35,width:130,depth:190};
function canvasTexture(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'));const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;}
function faceTexture(index){return canvasTexture(560,352,ctx=>{ctx.scale(8,8);ctx.translate(35,22);ctx.beginPath();OUTLINE.forEach(([x,y],i)=>i?ctx.lineTo(x,-y):ctx.moveTo(x,-y));ctx.closePath();ctx.fillStyle=COLORS[index];ctx.fill();ctx.save();ctx.clip();ctx.strokeStyle='rgba(255,255,255,.3)';ctx.lineWidth=1.4;for(let x=-35;x<10;x+=5){ctx.beginPath();ctx.moveTo(x,-25);ctx.lineTo(x,25);ctx.stroke();}ctx.fillStyle=COLORS[index];ctx.beginPath();ctx.ellipse(4,0,20,15,0,0,Math.PI*2);ctx.fill();ctx.strokeStyle='rgba(0,0,0,.2)';ctx.lineWidth=1;for(let x=-10;x<9;x+=6)for(let y=-7;y<=7;y+=7){ctx.beginPath();ctx.arc(x,y,3,Math.PI*.45,Math.PI*1.55);ctx.stroke();}ctx.fillStyle='#fff6e9';ctx.beginPath();ctx.arc(22,-8,5,0,Math.PI*2);ctx.fill();ctx.fillStyle='#263535';ctx.beginPath();ctx.arc(23,-7,2.8,0,Math.PI*2);ctx.fill();ctx.fillStyle='#fff';ctx.font='bold 12px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(String(index+1),-25,0);ctx.restore();});}
function spinnerTexture(){return canvasTexture(512,512,ctx=>{ctx.translate(256,256);ctx.fillStyle='#20b1ce';ctx.beginPath();ctx.arc(0,0,255,0,Math.PI*2);ctx.fill();for(let i=0;i<6;i++){let a=-Math.PI/2+i*Math.PI/3;ctx.fillStyle=i<5?COLORS[i]:'#b3e2e9';ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,236,a,a+Math.PI/3);ctx.closePath();ctx.fill();ctx.save();ctx.rotate(a+Math.PI/6);ctx.translate(166,0);ctx.rotate(Math.PI/2);ctx.fillStyle='#fff7df';ctx.font='bold 56px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(i<5?String(i+1):'J',0,0);ctx.restore();}for(let i=0;i<36;i++){let a=i*Math.PI/18;ctx.fillStyle='#e5f7e7';ctx.beginPath();ctx.arc(Math.cos(a)*246,Math.sin(a)*246,4,0,Math.PI*2);ctx.fill();}});}
function addPlane(o,texture,width,height,y){const m=new THREE.Mesh(new THREE.PlaneGeometry(width/1000,height/1000),new THREE.MeshStandardMaterial({map:texture,transparent:true,roughness:.8,side:THREE.DoubleSide}));m.rotation.x=-Math.PI/2;m.position.y=y/1000;m.userData.piece=o.id;o.group.add(m);return m;}
export default {id:'perception-md-catch-count',canvas:[960,720],async create({canvas,seed}){
 const e=await engine(canvas,{physicsScale:1000,physicsStep:1/960,solverIterations:32,contactFrequency:100,softCcdPrediction:2,maxPenetrationMm:1,auditInterval:1/30,translation:240,rotation:90,moveTime:1.2,catchup:.5,releaseTime:1.2,waitTime:1,stableTime:.3,normalizedPick:true,handForce:5,handTorque:.08,handFrequency:40,density:600,friction:.6,tableX:740,tableZ:520,cameraTarget:[5,40,0],distance:850,elevation:52,azimuth:0});
 const textures=[],extraGeometry=[],extraMaterials=[];
 const fish=[];
 // Two rows, five colors in deliberately different orders. The paired seeds
 // use exactly these same poses and bodies; only the native spinner changes.
 const layout=[0,3,1,4,2,2,4,0,1,3];
 for(let k=0;k<10;k++){
  const col=layout[k],o=e.object('fish-'+k,COLORS[col],[-170+(k%5)*72,4.1,k<5?-60:45],q());
  e.perforated(o,OUTLINE,[],8,[0,0,0],q(-90,0,0),'#e6cf9d');
  e.cylinder(o,6.6,1.5,[0,4.75,0],q(),'#b5bac0');
  const tx=faceTexture(col);textures.push(tx);const m=addPlane(o,tx,70,44,4.05);extraGeometry.push(m.geometry);extraMaterials.push(m.material);
  o.colorIndex=col;fish.push(o);
 }
 const board=e.object('spinner-board','#ddc895',[-260,5,-165],q(),true);e.cylinder(board,68,10);
 const spinTex=spinnerTexture();textures.push(spinTex);const face=addPlane(board,spinTex,136,136,5.1);extraGeometry.push(face.geometry);extraMaterials.push(face.material);
 // Native worm pointer: round tail, curved body, and distinct eyed head. Its
 // physical pivot is centered on the printed disc, with no text target overlay.
 const pointer=new THREE.Group();pointer.position.set(-.260,.014,-.165);e.scene.add(pointer);
 const yellow=new THREE.MeshStandardMaterial({color:'#edc743',roughness:.6}),black=new THREE.MeshStandardMaterial({color:'#30383c'});extraMaterials.push(yellow,black);
 function sphere(r,x,z,mat=yellow){const g=new THREE.SphereGeometry(r,20,12),m=new THREE.Mesh(g,mat);extraGeometry.push(g);m.position.set(x,.003,z);pointer.add(m);return m;}
 for(let i=0;i<12;i++)sphere(.0045,i*.004-0.008,Math.sin(i*.6)*.003);
 sphere(.0075,.041,0);sphere(.0015,.043,-.004,black).position.y=.0095;sphere(.0015,.043,.004,black).position.y=.0095;sphere(.006,-.012,0);
 const shaft=e.object('rod','#ead4ac',[-250,93,125],q());e.cylinder(shaft,5,180,[0,0,0],q(0,0,90));
 e.cylinder(shaft,8,48,[-66,0,0],q(0,0,90),'#168da9');
 for(const x of[-30,12,53,80])e.cylinder(shaft,6.8,3,[x,0,0],q(0,0,90),'#168da9');
 e.cylinder(shaft,20,8,[-57,-5,10],q(90,0,0),'#e0c799');e.cylinder(shaft,15,9,[-57,-5,10],q(90,0,0),'#189ab7');e.cylinder(shaft,4,11,[-62,4,14],q(90,0,0),'#d2ba8b');
 const rack=e.object('rod-rest','#a89372',[-250,0,125],q(),true);for(const [x,h,w] of[[-86,85,6],[40,88,14]]){e.box(rack,[w,h,28],[x,h/2,0]);e.box(rack,[30,4,36],[x,2,0]);}
 const magnet=e.object('magnet','#1397b6',[-170,41,125],q());e.cylinder(magnet,7,24);e.cylinder(magnet,6.5,.8,[0,-11.6,0],q(),'#a8b3ba');
 // A real unilateral rope constraint; the magnet can swing and cannot stretch
 // beyond LINE. Magnet-to-fish capture uses forces, never a joint or pose write.
 const rope=e.world.createImpulseJoint(RAPIER.JointData.rope(LINE,TIP,vec(0,HALF,0)),shaft.body,magnet.body,true);
 const lineGeometry=new THREE.BufferGeometry().setFromPoints([vec(),vec()]),lineMaterial=new THREE.LineBasicMaterial({color:'#e3e0d5'}),lineMesh=new THREE.Line(lineGeometry,lineMaterial);e.scene.add(lineMesh);extraGeometry.push(lineGeometry);extraMaterials.push(lineMaterial);
 const bag=e.object('bag','#267fba',[BAG.x,0,BAG.z],q(),true);
 e.box(bag,[BAG.width,3,BAG.depth],[0,1.5,0],q(),'#4c9ece');
 for(const x of[-BAG.width/2+3,BAG.width/2-3])e.box(bag,[6,15,BAG.depth],[x,7.5,0]);for(const z of[-BAG.depth/2+3,BAG.depth/2-3])e.box(bag,[BAG.width,15,6],[0,7.5,z]);
 // Two pieces of the storage bag's loose drawstring, cosmetic and noninteractive.
 const rimMaterial=new THREE.LineBasicMaterial({color:'#e5e6d3'});extraMaterials.push(rimMaterial);for(const side of[-1,1]){const pts=[vec(BAG.x/1000+side*.058,.016,(BAG.z-80)/1000),vec(BAG.x/1000+side*.074,.006,(BAG.z-115)/1000),vec(BAG.x/1000+side*.078,.004,(BAG.z-105)/1000)];const g=new THREE.BufferGeometry().setFromPoints(pts);extraGeometry.push(g);e.scene.add(new THREE.Line(g,rimMaterial));}
 const targetColors=seed%2===0?[1,0,4]:[0,4,2];let round=0,spinnerAngle=0,spinnerFrom=0,spinnerTo=0,spinnerTime=2;const caught=new Map(),banked=[],events=[],upwardForce=new Map(),bagStable=new Map();let magnetPeak=0;
 function targetAngle(color){return -(-Math.PI/2+color*Math.PI/3+Math.PI/6);}
 spinnerAngle=targetAngle(targetColors[0]);spinnerTo=spinnerAngle;
 const collected=new Set();
 function startNext(){spinnerFrom=spinnerAngle;spinnerTo=targetAngle(targetColors[round])-Math.PI*6;while(spinnerTo>spinnerFrom-4*Math.PI)spinnerTo-=Math.PI*2;spinnerTime=0;}
 function handHolds(id){return Object.values(e.hands).some(h=>h?.id===id);}
 function inBag(o){const p=position(o);return Math.abs(p.x-BAG.x)<BAG.width/2-32&&Math.abs(p.z-BAG.z)<BAG.depth/2-24&&p.y<22;}
 e.stepHook=(dt,phase)=>{
  if(phase==='before'){
   upwardForce.clear();
   const mp=position(magnet);
   for(const o of fish){const fp=localPoint(o,vec(0,5.5,0)),delta=mp.clone().sub(fp),dist=delta.length();if(dist>34||dist<.05)continue;
    // Finite isotropic attraction between two material pickup sites. Every fish
    // receives exactly the same law regardless of spinner, round or correctness.
    const force=Math.min(.32,.32*Math.exp(-Math.max(0,dist-HALF)/5));magnetPeak=Math.max(magnetPeak,force);
    const f=delta.multiplyScalar(force*1000/dist);upwardForce.set(o.id,f.y/1000);o.body.addForceAtPoint(f,fp,true);magnet.body.addForceAtPoint(f.clone().negate(),mp,true);
   }
  }else{
   const tip=localPoint(shaft,TIP),mtop=localPoint(magnet,vec(0,HALF,0));const attr=lineGeometry.attributes.position;attr.setXYZ(0,tip.x/1000,tip.y/1000,tip.z/1000);attr.setXYZ(1,mtop.x/1000,mtop.y/1000,mtop.z/1000);attr.needsUpdate=true;lineGeometry.computeBoundingSphere();
   if(spinnerTime<1){spinnerTime=Math.min(1,spinnerTime+dt/.6);const u=1-(1-spinnerTime)**3;spinnerAngle=spinnerFrom+(spinnerTo-spinnerFrom)*u;}else spinnerAngle=spinnerTo;pointer.rotation.y=spinnerAngle;
   if(round>=3)return;
   for(const o of fish){if(collected.has(o.id))continue;const suspended=handHolds('rod')&&!handHolds('magnet')&&!handHolds(o.id)&&position(o).y>32&&e.touching(magnet,o,.35)&&!e.supports(e.table,o)&&tip.distanceTo(mtop)>LINE-.8&&(upwardForce.get(o.id)??0)>o.body.mass()*9.81*.85;if(suspended){const old=caught.get(o.id);if(!old||old.round!==round)caught.set(o.id,{round,color:o.colorIndex,first:e.interface?.time()??0,duration:dt});else old.duration+=dt;}}
   for(const o of fish){if(collected.has(o.id))continue;if(handHolds(o.id)||!inBag(o)||!e.quiet([o],7,.4)){bagStable.set(o.id,0);continue;}
    const c=caught.get(o.id);if(!c||c.round!==round||c.duration<.08)continue;
    if(localPoint(magnet,vec(0,-HALF,0)).distanceTo(localPoint(o,vec(0,5.5,0)))<30)continue;
    if(o.colorIndex!==targetColors[round]){events.push({type:'wrong-fish-collected',id:o.id,round,time:e.interface?.time()??0});e.fail('wrong fish collected');return;}
    const duration=(bagStable.get(o.id)??0)+dt;bagStable.set(o.id,duration);if(duration<.15)continue;collected.add(o.id);banked.push(o.id);events.push({type:'fish-collected',id:o.id,round,time:e.interface?.time()??0});round++;if(round<3)startNext();return;
   }
  }
 };
 e.goal=()=>round===3&&banked.every(id=>!handHolds(id)&&inBag(e.objects.get(id))&&e.quiet([e.objects.get(id)],8,.5));
 e.diagnostics=()=>({round,targetColor:targetColors[round]??null,targetColors,banked:[...banked],caught:Object.fromEntries(caught),events:[...events],magnetPeak,spinnerSettled:spinnerTime>=1,ropeLength:localPoint(shaft,TIP).distanceTo(localPoint(magnet,vec(0,HALF,0))),bag:BAG,fishColors:Object.fromEntries(fish.map(o=>[o.id,o.colorIndex]))});
 e.publicText=()=>null;e.simulate(1);
 const render=e.interface.render;e.interface.render=()=>{pointer.rotation.y=spinnerAngle;render();};
 const destroy=e.interface.destroy;e.interface.destroy=()=>{textures.forEach(t=>t.dispose());extraGeometry.forEach(g=>g.dispose());extraMaterials.forEach(m=>m.dispose());destroy();};
 return e.interface;
}};
