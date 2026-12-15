import * as THREE from '/shell/vendor/three.module.js';
import {RAD,D,H,BODY,ROTOR,INNER,HOUSING_BORE,BEARING_BACK,AXLE,AXLE_BORE,COLOURS,FACE_NAMES,DIRS,PIECES,initial,move,goal,carrierBox,carrierOverlap,cutClear,selectedNormal} from './mechanics.js';
import {rotorGeometry,housingGeometry} from './geometry.js';
const ID='induction-meffert-gear-cube-extreme';
export default{id:ID,canvas:[1000,760],create({seed,canvas}){
 const s=initial(seed);let pending=null;
 const renderer=new THREE.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});renderer.setSize(1000,760,false);renderer.setPixelRatio(1);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.toneMapping=THREE.ACESFilmicToneMapping;
 const scene=new THREE.Scene();scene.background=new THREE.Color('#e7e4dc');scene.add(new THREE.HemisphereLight('#ffffff','#c6bdad',1.4));scene.add(new THREE.AmbientLight('#ffffff',.5));
 const sun=new THREE.DirectionalLight('#fff9e9',1.5);sun.position.set(-120,210,170);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-100,right:100,top:100,bottom:-100,near:1,far:600});sun.shadow.bias=-.0002;scene.add(sun);
 const fill=new THREE.DirectionalLight('#e7f0ff',.7);fill.position.set(170,60,-100);scene.add(fill);
 const camera=new THREE.PerspectiveCamera(39,1000/760,.1,1500);
 const black=new THREE.MeshStandardMaterial({color:'#191b1e',roughness:.48}),inner=new THREE.MeshStandardMaterial({color:'#303339',metalness:.15,roughness:.5});
 const colours=COLOURS.map(color=>new THREE.MeshStandardMaterial({color,emissive:color,emissiveIntensity:.12,roughness:.65}));
 const materials=[black,...colours],groups=[],rotors=[],geometries=[];
 const v=a=>new THREE.Vector3(...a);
 const keep=g=>{geometries.push(g);return g;};
 function mesh(geometry,material){const m=new THREE.Mesh(keep(geometry),material);m.castShadow=true;m.receiveShadow=true;return m;}
 for(let i=0;i<PIECES.length;i++){
  const p=PIECES[i],g=new THREE.Group();scene.add(g);groups.push(g);
  if(p.kind==='gear'){
   g.add(mesh(housingGeometry(p),black));
   const shaft=mesh(new THREE.CylinderGeometry(AXLE,AXLE,10,24),inner);shaft.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),v(p.axis));shaft.position.set(...p.axis.map(x=>-3*x));g.add(shaft);
   const rotor=new THREE.Group();rotor.add(mesh(rotorGeometry(p),materials));g.add(rotor);rotors.push(rotor);
  }else{
   g.add(mesh(new THREE.BoxGeometry(BODY*2,BODY*2,BODY*2),black));rotors.push(null);
   for(const face of p.faces){
    const shape=new THREE.Shape(),r=7.4,b=.7;shape.moveTo(-r+b,-r);shape.lineTo(r-b,-r);shape.quadraticCurveTo(r,-r,r,-r+b);shape.lineTo(r,r-b);shape.quadraticCurveTo(r,r,r-b,r);shape.lineTo(-r+b,r);shape.quadraticCurveTo(-r,r,-r,r-b);shape.lineTo(-r,-r+b);shape.quadraticCurveTo(-r,-r,-r+b,-r);
    const label=mesh(new THREE.ShapeGeometry(shape,5),colours[face]);label.position.set(...DIRS[face].map(x=>x*(BODY+.025)));label.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),v(DIRS[face]));g.add(label);
   }
  }
 }
 const hub=mesh(new THREE.SphereGeometry(7,24,16),inner);scene.add(hub);
 const ground=mesh(new THREE.PlaneGeometry(1600,1600),new THREE.MeshStandardMaterial({color:'#c9bca3',roughness:.95}));ground.rotation.x=-Math.PI/2;ground.position.y=-55;scene.add(ground);
 function render(){
  s.parts.forEach((p,i)=>{groups[i].position.set(...p.p);groups[i].quaternion.set(...p.q);if(rotors[i])rotors[i].quaternion.setFromAxisAngle(v(PIECES[i].axis),p.spin*RAD);});
  const a=s.view.azimuth*RAD,e=s.view.elevation*RAD,d=s.view.distance;camera.position.set(d*Math.sin(a)*Math.cos(e),d*Math.sin(e),d*Math.cos(a)*Math.cos(e));camera.lookAt(0,0,0);renderer.render(scene,camera);
 }
 function submit(a){
  if(pending)return{accepted:false,error:'busy'};
  if(a.action==='camera'){s.view.azimuth=a.azimuth;s.view.elevation=a.elevation;if(a.distance!==undefined)s.view.distance=a.distance;pending={kind:'wait',elapsed:0,duration:.2};}
  else if(a.action==='turn'){if(!selectedNormal(s,a.face)||!Number.isFinite(a.degrees))return{accepted:false,error:'invalid face or angle'};pending={kind:'turn',face:a.face,total:a.degrees,elapsed:0,duration:Math.max(.25,Math.abs(a.degrees)/540)};}
  else if(a.action==='wait')pending={kind:'wait',elapsed:0,duration:.25};else return{accepted:false,error:'unknown action'};
  return{accepted:true,error:null};
 }
 function advance(dt){
  let left=dt;while(left>1e-9){const h=Math.min(left,1/120);left-=h;s.time+=h;let changed=false;
   if(pending){const p=pending,d=Math.min(h,p.duration-p.elapsed);p.elapsed+=d;
    if(p.kind==='turn'){const amount=p.total*d/p.duration,accepted=move(s,p.face,amount);changed=accepted&&Math.abs(amount)>1e-10;if(!accepted)pending=null;}
    if(p.elapsed>=p.duration-1e-9)pending=null;
   }
   s.stable=goal(s)&&!changed?s.stable+h:0;if(s.stable>=.2)s.phase='success';
  }
 }
 const controls={hint:'Restore a cube with one solid colour on every side. Inspect and turn its faces.',buttons:[
  ...[['Front',0,20],['Right',90,20],['Back',180,20],['Left',-90,20],['Above',40,70],['Under',-140,-45]].map(([label,azimuth,elevation])=>({label,action:{action:'camera',azimuth,elevation}})),
  ...['right','upper','front'].flatMap(face=>[90,-90].map(degrees=>({label:`${face} ${degrees}°`,action:{action:'turn',face,degrees}}))),{label:'Wait',action:{action:'wait'}}]};
 function gesture(e){if(e.type==='orbit')return{action:'camera',azimuth:Math.max(-360,Math.min(360,s.view.azimuth-e.dx*200)),elevation:Math.max(-85,Math.min(85,s.view.elevation+e.dy*130))};if(e.type==='zoom')return{action:'camera',azimuth:s.view.azimuth,elevation:s.view.elevation,distance:Math.max(110,Math.min(600,s.view.distance+e.delta*.25))};return null;}
 function snapshot(){return{...JSON.parse(JSON.stringify(s)),pending:pending?{...pending}:null,goal:goal(s),carrierOverlap:carrierOverlap(s),turnable:Object.fromEntries(FACE_NAMES.map(f=>[f,cutClear(s,selectedNormal(s,f))]))};}
 render();return{controls,gesture,submit,advance,busy:()=>pending!==null,time:()=>s.time,observe:()=>({feedback:{},text:null}),status:()=>({phase:s.phase,termination:s.phase==='success'?'success':null}),snapshot,render,destroy(){for(const g of geometries)g.dispose();for(const m of materials)m.dispose();inner.dispose();ground.material.dispose();renderer.dispose();}};
}};
