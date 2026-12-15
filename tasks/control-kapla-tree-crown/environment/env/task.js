import {engine,vec,q,position,rotation,axis,THREE} from './engine.js';
import {treeRelations} from './tree-relations.js';
const G=await(await fetch(new URL('./geometry.json',import.meta.url))).json();
const {L,W,T}=G,deg=x=>x*Math.PI/180;

export default {id:'spatial-support-kapla-tree-crown',canvas:[960,720],async create({canvas,seed}){
 const e=await engine(canvas,{physicsScale:1000,physicsStep:1/1920,solverIterations:64,
  contactFrequency:480,softCcdPrediction:3,maxPenetrationMm:.3,auditInterval:1/60,
  translation:120,rotation:45,moveTime:1,catchup:.35,releaseTime:.35,stableTime:3.01,
  normalizedPick:true,handForce:5,handTorque:.04,handFrequency:45,
  density:G.density_kg_m3,friction:G.friction,tableX:900,tableZ:650,
  cameraTarget:[0,175,30],distance:1000,elevation:20,azimuth:16});
 const objects={},nominal={};
 function plank(id,x,y,z,roll=0,pitch=0){
  const o=e.object(id,'#d8b878',[x,y,z],q(pitch,0,roll));
  e.box(o,[L,T,W]);objects[id]=o;nominal[id]={position:[x,y,z],roll,pitch};return o;
 }
 plank('base',0,T/2,0);
 for(const sign of [-1,1])plank(sign<0?'trunk_left':'trunk_right',sign*T/2,T+L/2,0,90);
 const lowerTop=L+2*T,wingTop=L+3*T,floorTop=L+4*T,postTop=2*L+4*T,lintelTop=2*L+5*T;
 plank('lower_platform',0,L+1.5*T,0);
 for(const sign of [-1,1])plank(sign<0?'wing_left':'wing_right',sign*L/2,L+2.5*T,0);
 plank('square_floor',0,L+3.5*T,0);
 for(const sign of [-1,1])plank(sign<0?'post_left':'post_right',sign*(L-T)/2,floorTop+L/2,0,90);
 plank('lintel',0,postTop+T/2,0);
 const a=deg(65),braceX=L/2+(L*Math.cos(a)+T*Math.sin(a))/2;
 const braceY=wingTop+(L*Math.sin(a)+T*Math.cos(a))/2;
 plank('brace_left',-braceX,braceY,0,65);
 plank('brace_right',braceX,braceY,0,115);
 for(let i=0;i<4;i++)plank(`loose_${i}`,[-210,-70,70,210][i],T/2,180);

 // Expose the manufacturer's actual complete construction as a reference.
 const texture=await new THREE.TextureLoader().loadAsync(new URL('./assets/target.jpg',import.meta.url).href);
 texture.colorSpace=THREE.SRGBColorSpace;
 const cardMaterial=new THREE.SpriteMaterial({map:texture,depthTest:true});
 const card=new THREE.Sprite(cardMaterial);card.position.set(.29,.29,-.15);card.scale.set(.17,.17,1);e.scene.add(card);

 function diagnostic(){
  const contacts={};for(const [id,o]of Object.entries(objects))
   contacts[id]=Object.entries(objects).filter(([other,p])=>other!==id&&e.touching(o,p,.05)).map(([other])=>other);
  const supported=Object.keys(objects).filter(id=>e.supports(e.table,objects[id],.05));
  return {seed,geometry:G,nominal,contacts,tableSupported:supported,
   completionImplemented:true,relations:relations(),quiet:e.quiet(Object.values(objects)),levels:{lowerTop,wingTop,floorTop,postTop,lintelTop}};
 }
 const relations=()=>treeRelations(e,objects,G,{position,axis,vec});
 e.goal=()=>e.empty()&&e.quiet(Object.values(objects))&&relations().complete;
 e.diagnostics=diagnostic;
 e.publicText=()=>e.empty()?'Complete the inner V and peaked roof shown in the reference.':'One or both hands hold a plank.';
 e.simulate(3);
 const destroy=e.interface.destroy;e.interface.destroy=()=>{texture.dispose();cardMaterial.dispose();destroy();};
 return e.interface;
}};
