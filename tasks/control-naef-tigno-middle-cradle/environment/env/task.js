import {engine,vec,q,position,rotation,axis,THREE} from './engine.js';
import {angle,notch,section,profileHeight as H} from './geometry.js';
import {route} from './route.js';
const ID='spatial-path-naef-tigno-middle-cradle';
export default {id:ID,canvas:[960,720],async create({canvas,seed}){
 const e=await engine(canvas,{physicsScale:1000,physicsStep:1/1920,solverIterations:32,contactFrequency:480,softCcdPrediction:1,maxPenetrationMm:.7,auditInterval:1/60,translation:100,rotation:60,moveTime:1,catchup:.3,releaseTime:.3,waitTime:1,stableTime:.1,normalizedPick:true,handForce:8,handTorque:.15,handFrequency:60,density:650,friction:.45,tableX:1800,tableZ:850,cameraTarget:[0,45,50],distance:1850,maxViewDistance:2600,elevation:42,azimuth:8});
 const turn=Number(seed)===2?q(0,180,0):q();
 const makeObject=e.object;e.object=(id,color,pos=[0,0,0],quat=q(),fixed=false)=>makeObject(id,color,fixed?pos:vec(...pos).applyQuaternion(turn).toArray(),fixed?quat:turn.clone().multiply(quat),fixed);
 const pieces=[],rails=[],cubes=[],initial={},targets={};
 const add=o=>{pieces.push(o);initial[o.id]={position:position(o).toArray(),quaternion:rotation(o).toArray(),kind:o.kind,length:o.length};return o;};
 const lengths=[175,175,225,225,225,225],levels=[5,4,3,2,1,0],heights=levels.map(n=>n?H+(n-1)*section.wall*Math.sqrt(2):section.cube/2).concat([0]);
 const xs=[0];for(let i=0;i<6;i++)xs.push(xs.at(-1)+Math.sqrt(lengths[i]**2-(heights[i+1]-heights[i])**2)+2);
 const offset=(xs[0]+xs.at(-1))/2;for(let i=0;i<xs.length;i++)xs[i]-=offset;
 const inventory=[125,125,125,75,75,75,75,50,50,50,50,25,25,25,25,175,175,125];let cursor=0;
 for(let j=0;j<6;j++){
  for(let k=0;k<levels[j];k++){
   const len=inventory[cursor++],yaw=90;
   const color=len>=125?'#d03a4d':len>=75?'#ef8235':len>=50?'#27b1bd':'#b8dce1';
   add(angle(e,`support-${j}-${k}`,len,[xs[j],H+k*section.wall*Math.sqrt(2)+.12*(k+1),0],q(180,yaw,0),color));
  }
  const target=[xs[j],heights[j]+.12*levels[j]+.25,0];
  targets['cradle-'+j]={position:target,quaternion:q().toArray()};
  const o=add(notch(e,'cradle-'+j,j===3?[15,section.cube/2,210]:target));cubes.push(o);
 }
 for(let j=0;j<6;j++){
  const rise=heights[j+1]-heights[j],slope=Math.asin(rise/lengths[j])*180/Math.PI;
  const target=[(xs[j]+xs[j+1])/2,(heights[j]+heights[j+1])/2+2,0],quat=q(0,0,slope),loose=j===2||j===3;
  targets['rail-'+j]={position:target,quaternion:quat.toArray(),roll:slope};
  const o=add(angle(e,'rail-'+j,lengths[j],loose?[j===2?-245:270,0,210]:target,loose?q():quat,j<2?'#a52c3c':'#c63164'));rails.push(o);
 }
 while(cursor<inventory.length){const len=inventory[cursor++];add(angle(e,'spare-'+cursor,len,[-350+(cursor-16)*350,0,-220],q(),len>=125?'#b92f58':len===25?'#b8dce1':'#27b1bd'));}
 // Remaining two native notched blocks and the second native ball are available.
 for(let j=6;j<8;j++)add(notch(e,'spare-cradle-'+j,[390+(j-6)*55,section.cube/2,-170]));
 const ball=e.object('orange-ball','#ec7b24',[-650,17.5,135]);e.sphere(ball,17.5);ball.body.setLinearDamping(0);ball.body.setAngularDamping(0);ball.colliders[0].setDensity(650/1000**3);ball.colliders[0].setFriction(.3);ball.colliders[0].setRestitution(.08);ball.body.recomputeMassPropertiesFromColliders();
 const extra=e.object('spare-ball','#e98a38',[650,17.5,-150]);e.sphere(extra,17.5);extra.body.setLinearDamping(0);extra.body.setAngularDamping(0);extra.colliders[0].setDensity(650/1000**3);extra.colliders[0].setFriction(.3);extra.colliders[0].setRestitution(.08);extra.body.recomputeMassPropertiesFromColliders();
 for(const t of Object.values(targets)){t.position=vec(...t.position).applyQuaternion(turn).toArray();t.quaternion=turn.clone().multiply(new THREE.Quaternion(...t.quaternion)).toArray();}
 let ready=false,trace=[],lastSample=-1;
 e.stepHook=(_dt,phase)=>{if(!ready||phase!=='after'||e.interface.time()-lastSample<.05)return;lastSample=e.interface.time();const active=evaluation.snapshot().ball===extra.id?extra:ball;trace.push({time:e.interface.time(),ballId:active.id,ball:position(active).toArray(),contacts:pieces.filter(p=>e.touching(active,p,.1)).map(p=>p.id),table:e.touching(active,e.table,.1),hands:{left:e.hands.left?.id??null,right:e.hands.right?.id??null}});};
 const evaluation=route(e,pieces.filter(p=>p.kind==='angle'),pieces,ball,{launch:rails[0],outlet:rails[5],radius:17.5,balls:[ball,extra]});
 e.diagnostics=()=>({seed,developmentGeometryOnly:false,initial,targets,geometry:{...section,profileHeight:H,ballRadius:17.5,lengths,heights,xs},route:evaluation.snapshot(),trace,inventory:{profiles:pieces.filter(p=>p.kind==='angle').length,cubes:pieces.filter(p=>p.kind==='notch').length}});
 const overlay=new THREE.Scene(),oc=new THREE.OrthographicCamera(0,960,720,0,.1,10);oc.position.z=2;
 const texture=await new THREE.TextureLoader().loadAsync(new URL('./assets/official-complete-track.jpg',import.meta.url).href);texture.colorSpace=THREE.SRGBColorSpace;
 const mat=new THREE.MeshBasicMaterial({map:texture,depthTest:false}),geo=new THREE.PlaneGeometry(940,142),photo=new THREE.Mesh(geo,mat);photo.position.set(480,635,0);overlay.add(photo);
 const render=e.interface.render,destroy=e.interface.destroy;e.interface.render=()=>{render();e.renderer.autoClear=false;e.renderer.clearDepth();e.renderer.render(overlay,oc);e.renderer.autoClear=true;};e.interface.destroy=()=>{texture.dispose();geo.dispose();mat.dispose();destroy();};
 e.simulate(2);ready=true;evaluation.start();return e.interface;
}};
