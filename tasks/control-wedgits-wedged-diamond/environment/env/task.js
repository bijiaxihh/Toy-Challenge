import {engine,q,position,rotation,axis,vec,THREE} from './engine.js';
import {addWedgit,H,EDGE} from './wedgit-geometry.js';
import {relationInspector} from './relations.js';
export default {id:'spatial-configuration-wedgits-wedged-diamond',canvas:[960,720],async create({canvas,seed}){
 const e=await engine(canvas,{physicsScale:1000,contactFrequency:800,solverIterations:48,physicsStep:1/1920,softCcdPrediction:5,maxPenetrationMm:.7,translation:100,rotation:120,moveTime:.65,catchup:.5,releaseTime:.5,stableTime:.2,normalizedPick:true,handForce:5,handTorque:.03,density:500,friction:.35,tableX:620,tableZ:520,cameraTarget:[0,140,0],distance:850,elevation:40,azimuth:20,pickable:['yellow','blue','red','green1','green2']});
 const originalGesture=e.interface.gesture;
 e.interface.gesture=a=>{
  if(a.type==='drag'&&a.alt&&a.rotate){
   const s=e.interface.snapshot(),hand=e.interface.observe().feedback.activeHand;
   if(!s.hands[hand])return null;
   const az=s.view.horizontal*Math.PI/180,d=s.view.distance;
   return {action:'move',hand,right:a.dx*d*Math.cos(az),away:a.dx*d*Math.sin(az),lift:-a.dy*d};
  }
  return originalGesture(a);
 };
 e.interface.controls.hint+=' Shift+Alt拖动：同时沿视角水平和竖直移动。';
 const targetTexture=await new THREE.TextureLoader().loadAsync(new URL('./assets/target.png',import.meta.url).href);
 const targetMaterial=new THREE.SpriteMaterial({map:targetTexture,depthTest:true});
 const targetCard=new THREE.Sprite(targetMaterial);targetCard.position.set(-.205,.145,-.175);targetCard.scale.set(.145,.087,1);e.scene.add(targetCard);
 const previousDestroy=e.interface.destroy;e.interface.destroy=()=>{targetTexture.dispose();targetMaterial.dispose();previousDestroy();};
 const definitions=[['yellow','#f3c323',2,[0,0],45],['blue','#1478bd',3,[-155,-70],-8],['red','#e34836',4,[145,-70],12],['green1','#22934d',1,[0,200],-15],['green2','#299b55',1,[0,-200],17]];
 const pieces={};
 for(const [id,color,n,[x,z],yaw] of definitions){const o=e.object(id,color,[x,H-EDGE*Math.SQRT2+.03,z],q(-90,yaw,0));addWedgit(e,o,n);pieces[id]=o;}
 const inspect=relationInspector(e,pieces);
 e.goal=()=>{if(!e.empty())return false;const r=inspect();return r.module&&r.base&&r.handsFree&&r.quiet;};
 e.diagnostics=()=>({seed,relations:inspect(true),geometry:Object.fromEntries(Object.entries(pieces).map(([id,o])=>[id,o.wedgit]))});
 e.publicText=()=>e.empty()?'Build the manufacturer wedged diamond and release both hands.':'A WEDGiTS piece is held.';
 e.simulate(.5);return e.interface;
}};
