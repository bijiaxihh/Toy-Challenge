import * as T from './vendor/three.module.js';
import {C,TRAIN_PARTS,CAR_PARTS,crossings} from './geometry.js';
export function createView(canvas){
 const renderer=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});renderer.setSize(1120,800,false);renderer.setPixelRatio(1);renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;
 const scene=new T.Scene();scene.background=new T.Color('#e9e3d8');scene.add(new T.HemisphereLight(0xfff6e8,0xa1b4be,2.8));
 const sun=new T.DirectionalLight(0xffffff,3.2);sun.position.set(0,14,9);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-15,right:25,top:14,bottom:-12,near:.1,far:50});sun.shadow.normalBias=.012;scene.add(sun);
 const camera=new T.OrthographicCamera(-12.2,12.2,8.715,-8.715,.1,80);camera.position.set(12.8,32.0,17.0);camera.lookAt(8.2,0,0);
 const mats=new Map(),geos=new Set(),textures=new Set();
 function mat(color){if(!mats.has(color))mats.set(color,new T.MeshStandardMaterial({color,roughness:.58}));return mats.get(color);}
 function mesh(geometry,color,parent=scene){geos.add(geometry);const m=new T.Mesh(geometry,mat(color));m.castShadow=m.receiveShadow=true;parent.add(m);return m;}
 function box(size,color,x=0,y=0,z=0,parent=scene){const m=mesh(new T.BoxGeometry(...size),color,parent);m.position.set(x,y,z);return m;}
 function cylinder(radius,height,color,x,y,z,parent=scene){const m=mesh(new T.CylinderGeometry(radius,radius,height,24),color,parent);m.position.set(x,y,z);return m;}
 function parts(specs,parent,color){for(const p of specs)box(p.size,p.color==='body'?color:p.color==='load'?'#e8ca88':p.color,p.x,p.y,p.z,parent);}
 // Warm wooden board, three roads, and an uninterrupted single railway.
 box([24.5,.28,20.0],'#cfb38c',8.4,-.23,0);box([24.35,.035,19.85],'#e6d1a9',8.4,-.072,0);
 for(const r of crossings()){
  box([1.62,.05,19.9],'#677c80',r.x,-.025,0);
  for(const z of [-5.8,-4.7,-3.6,-2.5,2.5,3.6,4.7,5.8])for(const side of [-1,1])box([.035,.006,.48],'#dfe7d9',r.x+side*.72,.004,z);
  for(const z of [-1.28,1.28])for(let i=0;i<4;i++)box([.15,.008,.22],'#e9dfbf',r.x-.46+i*.30,.008,z);
  for(const side of [-1,1]){
   const z=side*1.14;box([.09,.97,.09],'#f0e5c8',r.x-.96,.49,z);
   const a=box([.62,.11,.07],'#f6e9c8',r.x-.96,.99,z);a.rotation.z=.62;
   const b=box([.62,.11,.07],'#f6e9c8',r.x-.96,.99,z);b.rotation.z=-.62;
   cylinder(.16,.045,'#b59769',r.x-.96,.023,z);
  }
 }
 for(let x=-3.4;x<20.2;x+=.4)box([.16,.06,1.26],'#ad8c65',x,.025,0);
 for(const z of [-.45,.45]){box([24.1,.04,.055],'#9eaaa3',8.4,.065,z);box([24.1,.01,.09],'#d1d5c2',8.4,.085,z);}
 for(let i=0;i<8;i++)box([.11,.01,.14],i%2?'#e9dfc1':'#456879',C.finish,.095,-.49+i*.14);
 // Track-side station and park scenery stay clear of every vehicle path.
 box([2.2,.20,1.5],'#bf9872',18.6,.03,-2.25);box([1.5,.90,.95],'#d1a274',18.6,.58,-2.3);box([1.9,.16,1.35],'#688e90',18.6,1.11,-2.3);
 for(const x of [18.15,19.0])box([.38,.35,.015],'#467284',x,.7,-1.817);
 for(const [x,z] of [[-.6,-3.5],[6.4,-3.9],[12.6,3.8],[19.4,4.6]]){
  cylinder(.10,.60,'#af8761',x,.27,z);const crown=mesh(new T.SphereGeometry(.48,12,8),'#88aa8b');crown.position.set(x,.93,z);
  cylinder(.53,.04,'#c1bc86',x,-.012,z);
 }
 for(const x of [-3.1,19.9])for(const z of [-5.7,5.7])cylinder(.05,.012,'#948267',x,-.041,z);
 const train=new T.Group();scene.add(train);parts(TRAIN_PARTS,train);
 box([.30,.30,.012],'#d8e4d7',-.36,.91,.397,train);box([.30,.30,.012],'#d8e4d7',-.36,.91,-.397,train);
 box([.012,.29,.48],'#4d6b75',-.578,.91,0,train);
 const light=cylinder(.11,.018,'#fff0be',.687,.72,0,train);light.rotation.z=Math.PI/2;
 const hubs=[];
 // Painted circular hubs lie within the physical block-wheel housings.
 for(const p of TRAIN_PARTS.filter(p=>p.id.startsWith('wheel'))){const hub=cylinder(.094,.004,'#dfc994',p.x,p.y,p.z+Math.sign(p.z)*.051,train);hub.rotation.x=Math.PI/2;hubs.push(hub);}
 for(const x of [-1,-1.88])box([.09,.453,.735],'#f2ddac',x,.725,0,train);
 const carPools=new Map();
 function roadCar(info){const g=new T.Group();scene.add(g);parts(CAR_PARTS,g,info.color);
  box([.60,.25,.013],'#456d7b',0,.84,.747,g);for(const side of [-1,1]){box([.013,.25,.44],'#456d7b',side*.406,.84,.39,g);box([.14,.08,.012],'#fff0ba',side*.25,.54,.748,g);}
  for(const p of CAR_PARTS.filter(p=>p.id.startsWith('wheel'))){const hub=cylinder(.085,.004,'#d6c099',p.x+Math.sign(p.x)*.051,p.y,p.z,g);hub.rotation.z=Math.PI/2;}
  return g;
 }
 return {render(s){train.position.x=s.x;for(const h of hubs)h.rotation.y=-s.x/.15;
  // Reassign the bounded road pools from this snapshot, including on replay
  // jumps and resets; a truck missing from the new window must disappear.
  for(const pool of carPools.values())for(const car of pool)car.visible=false;
  const counts=new Map();
  for(const info of s.traffic){
   if(Math.abs(info.z)>=9)continue;
   if(!carPools.has(info.road))carPools.set(info.road,[]);
   const pool=carPools.get(info.road),index=counts.get(info.road)??0;
   const car=pool[index]??(pool[index]=roadCar(info));counts.set(info.road,index+1);
   car.visible=true;car.position.set(info.x,0,info.z);car.rotation.y=info.direction===1?0:Math.PI;
  }
  renderer.render(scene,camera);
 },destroy(){for(const g of geos)g.dispose();for(const m of mats.values())m.dispose();for(const t of textures)t.dispose();renderer.dispose();}};
}
