import * as THREE from 'three';
import {createSimulation,G,TRACK,FEEDS,CAR_PARTS,BOOSTERS,sample,rotate,norm,cross} from './simulation.js';
import {SOLIDS} from './solid.js';
import {WARMUP} from './warmup.js';
const ID='temporal-timing-hotwheels-roto-revolution';
export default{id:ID,canvas:[960,720],create({canvas,seed}){
 const sim=createSimulation(seed);for(const action of WARMUP){const result=sim.submit(action);if(!result.accepted)throw new Error(result.error);sim.advance(G.interval);if(sim.status().phase!=='active')throw new Error('The recorded natural warmup did not remain active.');}const publicOrigin=sim.state().time;
 const publicState=()=>{const s=sim.state();return{...s,time:s.time-publicOrigin,events:s.events.filter(e=>e.time>=publicOrigin).map(e=>({...e,time:e.time-publicOrigin})),cars:s.cars.map(c=>({...c,entryAt:Number.isFinite(c.entryAt)?c.entryAt-publicOrigin:null}))};};
 const scene=new THREE.Scene();scene.background=new THREE.Color('#ede8dd');
 const renderer=new THREE.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});renderer.setSize(960,720,false);renderer.setPixelRatio(1);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
 scene.add(new THREE.HemisphereLight('#fffef7','#a2947c',2.4));const light=new THREE.DirectionalLight('#fff7e5',3.2);light.position.set(-.8,1.6,1.3);light.castShadow=true;light.shadow.mapSize.set(2048,2048);Object.assign(light.shadow.camera,{left:-1,right:1,top:.7,bottom:-.7,near:.5,far:3.5});light.shadow.normalBias=.002;light.shadow.bias=-.0005;scene.add(light);
 const camera=new THREE.PerspectiveCamera(39,960/720,.01,20);let azimuth=-135,elevation=12,distance=1.85;
 const rotor=new THREE.Group();scene.add(rotor);const cars=new Map(),materials=new Map();
 function material(color){if(!materials.has(color))materials.set(color,new THREE.MeshStandardMaterial({color,roughness:.48,metalness:.03}));return materials.get(color);}
 function box(parent,w,h,d,p,color){const mesh=new THREE.Mesh(new THREE.BoxGeometry(w/1000,h/1000,d/1000),material(color));mesh.position.set(...p.map(v=>v/1000));mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh;}
 function cylinder(parent,r,h,p,color){const mesh=new THREE.Mesh(new THREE.CylinderGeometry(r/1000,r/1000,h/1000,64),material(color));mesh.position.set(...p.map(v=>v/1000));mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh;}
 box(scene,2200,18,1600,[0,-9,0],'#d2bea1');cylinder(scene,G.baseRadius+10,20,[0,10,0],'#42494b');cylinder(scene,35,4,[0,21,0],'#626b68');cylinder(rotor,G.baseRadius,22,[0,33,0],'#777c79');
 // One closed solid floor slab and its true boundary guard. Junctions have no
 // stacked road layers or internal crossing walls; all top faces are at y=48.
 for(const solid of SOLIDS){const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(solid.vertices.map(x=>x/1000),3));geo.setIndex(solid.indices);geo.computeVertexNormals();const mat=material(solid.color).clone();mat.side=THREE.DoubleSide;const mesh=new THREE.Mesh(geo,mat);mesh.name=solid.name;mesh.castShadow=true;mesh.receiveShadow=true;rotor.add(mesh);}
 for(const sign of [-1,1]){
  const length=710-G.baseRadius,center=sign*(710+G.baseRadius)/2;
  box(scene,length,4,54,[center,G.deck-2,0],sign<0?'#c5de2f':'#ed702b');
  for(const z of [-27,27])box(scene,length,7,2.4,[center,G.deck+3.5,z],sign<0?'#c5de2f':'#ed702b');
  box(scene,140,44,85,[sign*733,22,0],'#535d5d');cylinder(scene,37,44,[sign*784,22,0],'#707b79');
  box(scene,20,16,44,[sign*784,52,0],'#f6c81d');box(scene,78,4,30,[sign*741,G.deck-2,0],'#a7afaa');
 }
 // The powered grip rollers are at the three loop entrances. Their finite
 // traction is modeled in simulation.js; the guard has matching cut-outs.
 for(const roller of BOOSTERS){cylinder(rotor,roller.radius,roller.height,roller.p,'#414748');cylinder(rotor,roller.coreRadius,roller.coreHeight,roller.p,'#969c98');}
 const powerButton=cylinder(rotor,13,11,[0,49.5,-150],'#e7442c');
 box(rotor,225,5,5,[0,95,-205],'#d23c27');box(rotor,5,51,5,[-110,69.5,-205],'#686f6b');box(rotor,5,51,5,[110,69.5,-205],'#686f6b');
 function carMesh(id,color){const group=new THREE.Group();for(const part of CAR_PARTS){const tint=part.color==='body'?color:part.color;if(part.kind==='box')box(group,...part.size,part.p,tint);else{const wheel=cylinder(group,part.radius,part.height,part.p,tint);wheel.rotation.x=Math.PI/2;}}scene.add(group);cars.set(id,group);return group;}
 carMesh('blue','#267ed2');carMesh('red','#ef4c37');carMesh('yellow','#f1c42d');carMesh('green','#19b775');
 function cameraUpdate(){const a=azimuth*Math.PI/180,e=elevation*Math.PI/180;camera.position.set(distance*Math.sin(a)*Math.cos(e),distance*Math.sin(e),distance*Math.cos(a)*Math.cos(e));camera.lookAt(0,.12,0);}
 function render(){const s=sim.state();rotor.rotation.y=s.angle;powerButton.material=material(s.power?'#e7442c':'#762f23');
  for(const [id,obj] of cars){const c=s.cars.find(x=>x.id===id);if(c){obj.visible=true;obj.position.set(...c.world.p.map(v=>v/1000));
    const t=new THREE.Vector3(...c.world.t).normalize(),side=c.world.side?new THREE.Vector3(...c.world.side):new THREE.Vector3(-t.z,0,t.x);if(side.length()<.05)side.set(0,0,1);side.normalize();const up=side.clone().cross(t).normalize();const mat=new THREE.Matrix4().makeBasis(t,up,side);obj.quaternion.setFromRotationMatrix(mat);
   }else{const side=id==='green'?'left':'right';obj.visible=(id==='green'||id==='yellow')&&s.loaded[side];obj.position.set(side==='left'?-.710:.710,(G.deck+G.carHeight/2)/1000,0);obj.rotation.set(0,side==='left'?0:Math.PI,0);}}
  cameraUpdate();renderer.render(scene,camera);}
 const controls={hint:'Blue and red are racing; red is finishing its first circuit. Green is at screen right and yellow at screen left in the initial view. The rotation brake is on. Add both cars and complete their first circuits with all four still racing. Each action advances 0.25 seconds.',buttons:[
 {label:'Launch green · A',key:'a',action:{action:'launch',side:'left'}},{label:'Launch yellow · D',key:'d',action:{action:'launch',side:'right'}},
 ...['left','right'].flatMap(side=>[1,2].map(level=>({label:`${side==='left'?'Green':'Yellow'} notch ${level}`,action:{action:'setting',side,level}}))),
 {label:'Stop rotation',action:{action:'brake',on:true}},{label:'Release brake',action:{action:'brake',on:false}},
 {label:'Power off',action:{action:'power',on:false}},{label:'Power on',action:{action:'power',on:true}},{label:'Wait 0.25 s',action:{noop:true}},{label:'Initial view',action:{action:'front'}},{label:'Opposite view',action:{action:'look',azimuth:45,elevation:12}}]};
 render();return{submit(a){if(a.action==='look'){azimuth=a.azimuth;elevation=a.elevation;return{accepted:true,error:null};}if(a.action==='front'){azimuth=-135;elevation=12;return{accepted:true,error:null};}return sim.submit(a);},advance:sim.advance,busy:()=>false,time:()=>sim.state().time-publicOrigin,status:sim.status,
 observe(){const s=sim.state();return{feedback:{power:s.power,rotationBrake:s.brake,leftLoaded:s.loaded.left,rightLoaded:s.loaded.right,leftNotch:s.settings.left,rightNotch:s.settings.right},text:s.reason??'Launch green from the left and yellow from the right. Each newcomer must complete its first full circuit, with all four cars still supported on the track. The original brake, power switch and both spring settings remain available.'};},snapshot:publicState,render,controls,
 gesture(a){if(a.type==='orbit')return{action:'look',azimuth:azimuth+a.dx*.2,elevation:Math.max(8,Math.min(78,elevation+a.dy*.15))};return null;},destroy(){renderer.dispose();}};
}};
