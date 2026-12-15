import{engine,vec,q,position,axis,THREE}from'./engine.js';
const GEOM=await(await fetch(new URL('./pieces.json',import.meta.url))).json();
const COLORS={orange:'#eb8b24',yellow:'#e6c929',u:'#e64137',green:'#42a663',roof:'#2b83ba',bar:'#995590',face:'#e6c38d'};
function shape(e,o,id){
 if(GEOM[id]){const g=GEOM[id];for(const p of g.parts)e.convex(o,p.points,p.faces).visible=false;const b=new THREE.BufferGeometry();b.setAttribute('position',new THREE.Float32BufferAttribute(g.points.flat().map(x=>x/1000),3));b.setIndex(g.faces.flat());const n=b.toNonIndexed();n.computeVertexNormals();const m=new THREE.Mesh(n,o.material);m.castShadow=true;m.receiveShadow=true;m.userData.piece=id;o.group.add(m);}
 else e.ring(o,7,id==='green'?36:20,id==='orange'?60:id==='green'?24:36,[0,0,0],q(90),undefined,40);
 if(id==='face'){
  const c=document.createElement('canvas');c.width=128;c.height=128;const t=c.getContext('2d');t.fillStyle='#4f432f';for(const x of[43,85]){t.beginPath();t.ellipse(x,46,4,7,0,0,Math.PI*2);t.fill();}t.lineWidth=4;t.strokeStyle='#4f432f';t.beginPath();t.arc(64,58,23,.15,Math.PI-.15);t.stroke();
  const tx=new THREE.CanvasTexture(c),m=new THREE.Mesh(new THREE.PlaneGeometry(.044,.044),new THREE.MeshBasicMaterial({map:tx,transparent:true}));m.position.z=.0141;m.userData.decoration=true;m.userData.piece=id;o.group.add(m);
 }
}
function drawCard(e,objects,targets){
 const s=new THREE.Scene();s.background=new THREE.Color('#c4dcec');s.add(new THREE.AmbientLight('#fff',3));
 for(const[id,p]of Object.entries(targets)){const c=objects[id].group.clone(true);c.position.set(...p.map(v=>v/1000));c.quaternion.copy(q());c.traverse(m=>{if(m.userData.decoration)m.visible=false;if(m.isMesh)m.material=new THREE.MeshBasicMaterial({color:id==='base'?'#aab8c7':'#202940'});});s.add(c);}
 const cam=new THREE.OrthographicCamera(-.16,.16,.145,-.145,.01,2);cam.position.set(0,.11,1);cam.lookAt(0,.11,0);const rt=new THREE.WebGLRenderTarget(440,400);e.renderer.setRenderTarget(rt);e.renderer.render(s,cam);e.renderer.setRenderTarget(null);
 const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:rt.texture,depthTest:true}));sp.position.set(.225,.23,-.15);sp.scale.set(.198,.18,1);e.scene.add(sp);return()=>{rt.dispose();sp.material.dispose();};
}
export default{id:'perception-smartgames-day-night',canvas:[960,720],async create({canvas,seed}){
 const e=await engine(canvas,{physicsScale:1000,physicsStep:1/960,solverIterations:32,contactFrequency:100,softCcdPrediction:2,maxPenetrationMm:1,auditInterval:1/30,translation:180,rotation:90,moveTime:1,catchup:.3,releaseTime:.8,stableTime:.7,normalizedPick:true,handForce:5,handTorque:.06,handFrequency:40,density:600,friction:.6,tableX:750,tableZ:500,cameraTarget:[15,105,0],distance:850,elevation:25,azimuth:8});
 const o={},poses={orange:[-90,44,0],yellow:[0,32,0],u:[0,90,0],green:[90,26,0],roof:[-160,24,130],bar:[-30,12,140],face:[120,23,130]};
 o.base=e.object('base','#e4c48f',[0,7,0],q(),true);e.box(o.base,[276,14,68]);for(const[x,h]of[[-90,110],[0,170],[90,65]])e.cylinder(o.base,4.5,h,[x,7+h/2,0]);
 for(const[id,p]of Object.entries(poses)){o[id]=e.object(id,COLORS[id],p);shape(e,o[id],id);}
 const swap=seed%2===0,targets={base:[0,7,0],orange:poses.orange,yellow:poses.yellow,u:poses.u,green:poses.green,bar:[0,142,0],roof:swap?[0,178,0]:[-90,98,0],face:swap?[-90,97,0]:[0,177,0]};
 const dispose=drawCard(e,o,targets);
 function supported(a,b){return e.supports(a,b,.3)||a.colliders.some(c=>b.colliders.some(d=>{const h=c.contactCollider(d,.3);return h&&h.distance<=.3&&h.normal1.y>.8;}));}
 function relations(){return Object.fromEntries(['orange','yellow','u','green','bar','roof','face'].map(id=>[id,{distance:position(o[id]).distanceTo(vec(...targets[id])),up:['roof','u'].includes(id)?axis(o[id],vec(0,1,0)).y:Math.abs(axis(o[id],vec(0,1,0)).y),profile:['bar','roof','face','u'].includes(id)?Math.abs(axis(o[id],vec(0,0,1)).z):1,support:supported(o[['orange','yellow','green'].includes(id)?'base':id==='u'?'yellow':id==='bar'?'u':targets[id][0]===-90?'orange':'bar'],o[id])}]));}
 e.goal=()=>e.empty()&&e.quiet(Object.values(o),3,.1)&&Object.values(relations()).every(r=>r.distance<6&&r.up>.99&&r.profile>.98&&r.support);
 e.diagnostics=()=>({targetSwap:swap,relations:relations()});e.publicText=()=>null;e.simulate(1.5);const destroy=e.interface.destroy;e.interface.destroy=()=>{dispose();destroy();};return e.interface;
}};
