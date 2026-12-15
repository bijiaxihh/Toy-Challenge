import {engine,vec,q,position,rotation,localPoint,THREE} from './engine.js';
import {PLACEMENTS,LOOSE} from './geometry.js';
import {CUBE_POINTS,CUBE_FACES} from './cube.js';
const CELL=20,EDGE=20;
// Cup is the original open trihedral support, standing on its corner.
const CUPQ=new THREE.Quaternion().setFromUnitVectors(vec(1,1,1).normalize(),vec(0,1,0));
const CUPORIGIN=vec(-25,22,-20);
const keys=['I','O','T','L','S','C','R','Q'];
const idOf=key=>'white'+(keys.indexOf(key)+1);
const mean=cells=>cells.reduce((a,p)=>a.add(vec(p[0],p[2],p[1])),vec()).multiplyScalar(1/cells.length);
const cupPoint=p=>p.clone().applyQuaternion(CUPQ).add(CUPORIGIN);
function addCard(e){
 const s=new THREE.Scene();s.background=new THREE.Color('#f7f9fb');
 s.add(new THREE.HemisphereLight('#ffffff','#a0a0a0',1.3));const light=new THREE.DirectionalLight('#ffffff',3);light.position.set(.2,.6,.4);s.add(light);
 const group=new THREE.Group(),mat=new THREE.MeshStandardMaterial({color:'#f9f9f5',roughness:.6});
 for(let x=0;x<4;x++)for(let z=0;z<4;z++)for(let y=0;y<2;y++){
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(.0198,.0198,.0198),mat);mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry),new THREE.LineBasicMaterial({color:'#687381'})));mesh.position.set((x-1.5)*.02,(y-.5)*.02,(z-1.5)*.02);group.add(mesh);
 }
 s.add(group);const cam=new THREE.PerspectiveCamera(35,1.5,.001,2);cam.position.set(.17,.16,.18);cam.lookAt(0,0,0);
 const rt=new THREE.WebGLRenderTarget(390,260);e.renderer.setRenderTarget(rt);e.renderer.render(s,cam);e.renderer.setRenderTarget(null);
 const hud=new THREE.Scene(),hc=new THREE.OrthographicCamera(-480,480,360,-360,.1,10);hc.position.z=1;const card=new THREE.Sprite(new THREE.SpriteMaterial({map:rt.texture,depthTest:false,toneMapped:false}));card.position.set(345,265,0);card.scale.set(230,153,1);hud.add(card);const baseRender=e.interface.render;e.interface.render=()=>{baseRender();e.renderer.autoClear=false;e.renderer.clearDepth();e.renderer.render(hud,hc);e.renderer.autoClear=true;};
 return()=>{rt.dispose();mat.dispose();group.children.forEach(m=>m.geometry.dispose());card.material.dispose();};
}
export default {id:'exploration-smartgames-cubiq',canvas:[960,720],async create({canvas,seed}){
 const e=await engine(canvas,{physicsScale:1000,physicsStep:1/960,solverIterations:32,contactFrequency:100,softCcdPrediction:2,maxPenetrationMm:1,auditInterval:1/30,translation:180,rotation:90,moveTime:1,catchup:.3,releaseTime:.8,stableTime:.7,normalizedPick:true,handForce:3,handTorque:.05,handFrequency:40,density:600,friction:.55,tableX:500,tableZ:360,cameraTarget:[0,60,0],distance:460,elevation:18,azimuth:8});
 const base=e.object('base','#16b8cb',[-25,8,-20],q(),true);e.box(base,[105,16,105]);
 const cup=e.object('cup','#bee3ef',CUPORIGIN.toArray(),CUPQ,true);
 cup.material.transparent=true;cup.material.opacity=.18;cup.material.depthWrite=false;cup.material.roughness=.12;
 e.box(cup,[83,2,83],[40,-1,40]);e.box(cup,[2,83,83],[-1,40,40]);e.box(cup,[83,83,2],[40,40,-1]);
 const objects={},locals={},goals={};
 const loosePositions={O:[-145,0,35],R:[-65,0,110],Q:[70,0,100]};
 const looseTurns={O:q(0,90,0),R:q(0,90,0),Q:q(0,-90,0)};
 for(const key of keys){
  const cells=PLACEMENTS[key],m=mean(cells),local=cells.map(p=>vec(p[0],p[2],p[1]).sub(m).multiplyScalar(CELL));
  const target=cupPoint(m.clone().addScalar(.5).multiplyScalar(CELL));
  goals[idOf(key)]={position:target.toArray(),quaternion:CUPQ.toArray()};
  const loose=LOOSE.includes(key),quat=loose?looseTurns[key]:CUPQ;
  let at=target;
  if(loose){const pts=local.map(p=>p.clone().applyQuaternion(quat));const minimum=Math.min(...pts.map(p=>p.y));at=vec(...loosePositions[key]);at.y=EDGE/2-minimum+.1;}
  const o=e.object(idOf(key),'#f5f4ef',at.toArray(),quat);
  for(const p of local){const mesh=e.convex(o,CUBE_POINTS,CUBE_FACES,p.toArray());const outline=new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry),new THREE.LineBasicMaterial({color:'#b4b6b8',transparent:true,opacity:.42}));mesh.add(outline);}
  objects[idOf(key)]=o;locals[idOf(key)]=local;
 }
 const disposeCard=addCard(e);
 const toCup=p=>p.sub(CUPORIGIN).applyQuaternion(CUPQ.clone().invert());
 function relations(){
  const entries=[],deviations={},cells={};let legal=true;
  for(const[id,o]of Object.entries(objects)){
   for(const p of locals[id])entries.push({id,p:toCup(localPoint(o,p))});
   const relative=rotation(o).premultiply(CUPQ.clone().invert());
   const axes=[vec(1,0,0),vec(0,1,0),vec(0,0,1)].map(a=>a.applyQuaternion(relative).toArray());
   if(axes.some(a=>Math.max(...a.map(Math.abs))<.999))legal=false;
   // Actual convex material must remain within the visible three-panel tray.
   for(const cell of locals[id])for(const vertex of CUBE_POINTS){
    const p=toCup(localPoint(o,cell.clone().add(vec(...vertex))));
    if(p.toArray().some(v=>v<-.2||v>81.7))legal=false;
   }
  }
  const minimum=vec(...[0,1,2].map(i=>Math.min(...entries.map(({p})=>p.getComponent(i)))));
  for(const entry of entries)entry.index=entry.p.clone().sub(minimum).multiplyScalar(1/CELL).toArray().map(Math.round);
  // Fit a common lattice origin instead of requiring an invisible absolute pose.
  const fittedOrigin=entries.reduce((sum,{p,index})=>sum.add(p.clone().sub(vec(...index).multiplyScalar(CELL))),vec()).multiplyScalar(1/entries.length);
  const occupied=new Set();
  for(const{id,p,index}of entries){
   const error=p.distanceTo(vec(...index).multiplyScalar(CELL).add(fittedOrigin));
   deviations[id]=Math.max(deviations[id]??0,error);(cells[id]??=[]).push(index);
   const tag=index.join(',');if(occupied.has(tag))legal=false;occupied.add(tag);
   if(error>.8)legal=false;
  }
  const matchingDimensions=[[4,2,4],[4,4,2],[2,4,4]].find(d=>entries.every(({index})=>index.every((v,i)=>v>=0&&v<d[i])))??null;
  return{completeVolume:legal&&occupied.size===32&&!!matchingDimensions,matchingDimensions,fittedOrigin:fittedOrigin.toArray(),maxCellError:Math.max(...Object.values(deviations)),deviations,cells};
 }
 e.goal=()=>e.empty()&&e.quiet(Object.values(objects),2,.06)&&relations().completeVolume;
 e.diagnostics=()=>({...relations(),goalPoses:goals,pieceOrder:LOOSE.map(idOf),cup:{origin:CUPORIGIN.toArray(),quaternion:CUPQ.toArray(),cell:CELL}});
 e.publicText=()=>null;
 e.simulate(2);
 const iface=e.interface;iface.observe=()=>({feedback:{},text:null});const destroy=iface.destroy;iface.destroy=()=>{disposeCard();destroy();};return iface;
}};
