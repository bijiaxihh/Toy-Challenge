import {createArtGoal} from './goal.js';
import goalData from './goal-data.js';
const matchesArtGoal=createArtGoal(goalData);
import {texture} from './native-art.js';
import * as THREE from 'three';
import {pickVisibleEdge} from './edge-picker.js';
import {initial,target,edges,derive,pose,finish,rotation,mv,add,sub,scale,dot,cross,norm,sameAxis,cell} from './mechanism.js';
const W=960,H=720,RAD=Math.PI/180,ID='master-magic-native-view',S=105,N=12;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),clone=x=>structuredClone(x),mid=e=>scale(add(e[0],e[1]),.5);
export default {id:ID,canvas:[W,H],create({canvas,seed=1}){
 const renderer=new THREE.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});renderer.setSize(W,H,false);renderer.setPixelRatio(1);renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.3;
 const scene=new THREE.Scene();scene.background=new THREE.Color('#e6e2d9');scene.add(new THREE.HemisphereLight('#ffffff','#7e898b',2.7));const lamp=new THREE.DirectionalLight('#fff9e9',3.4);lamp.position.set(-150,250,600);scene.add(lamp);const fill=new THREE.DirectionalLight('#dae8ff',2.1);fill.position.set(250,-100,-500);scene.add(fill);
 const camera=new THREE.PerspectiveCamera(39,W/H,1,3000),startView={horizontal:8,vertical:22,distance:900};let view={...startView},s=initial(),phase='active',time=0,anchor=null,driven=null,selected=null,session=null,motion=null;
 const groups={},bodies={},faceMeshes={},pickables=[],ray=new THREE.Raycaster(),materials=[];
 const world=p=>new THREE.Vector3((p[0]-2)*S,(2-p[1])*S,p[2]*S),vec=v=>new THREE.Vector3(v[0],-v[1],v[2]);
 // Native silver/ring artwork supplied as source-derived vectors.
 for(let i=1;i<=N;i++){const g=new THREE.Group();scene.add(g);groups[i]=g;const body=new THREE.Mesh(new THREE.BoxGeometry(.99*S,.99*S,.018*S),new THREE.MeshStandardMaterial({color:'#727b7f',roughness:.3}));body.userData={kind:'panel',index:i};g.add(body);bodies[i]=body;pickables.push(body);
  faceMeshes[i]=[];for(const side of [1,-1]){const tx=texture(i,side),mat=new THREE.MeshStandardMaterial({map:tx,roughness:.44,metalness:.03,side:THREE.FrontSide});materials.push(mat);const geo=new THREE.PlaneGeometry(.985*S,.985*S),m=new THREE.Mesh(geo,mat);m.position.z=side*.010*S;if(side<0)m.rotation.y=Math.PI;m.userData={kind:'panel',index:i};g.add(m);pickables.push(m);faceMeshes[i].push(m);
   const slope=-1*(i%2?1:-1)*side;for(const b of [-.75,-.25,.25,.75]){const pts=[];for(const x of [-.5,.5]){const y=slope*x+b;if(y>=-.5&&y<=.5)pts.push([x,y]);}for(const y of [-.5,.5]){const x=(y-b)/slope;if(x>-.5&&x<.5)pts.push([x,y]);}if(pts.length===2){const geo=new THREE.BufferGeometry().setFromPoints(pts.map(([x,y])=>new THREE.Vector3(x*S,-y*S,side*.011*S)));const l=new THREE.Line(geo,new THREE.LineBasicMaterial({color:'#c3c3b4',transparent:true,opacity:.5}));g.add(l);}}
  }
 }
 const gripRing=(color)=>{const g=new THREE.Mesh(new THREE.TorusGeometry(10,2,8,40),new THREE.MeshBasicMaterial({color,depthTest:true}));scene.add(g);return g;};const anchorMark=gripRing('#f6e6a0'),driveMark=gripRing('#d4edff');
 const edgeLine=new THREE.Line(new THREE.BufferGeometry(),new THREE.LineBasicMaterial({color:'#f7f1b1',depthTest:false}));edgeLine.renderOrder=10;scene.add(edgeLine);
 function displayed(i){let p=[...s.c[i]];if(session){const base=session.base,pile=base.stacks[cell(base.c[i])]??[i],z=pile.indexOf(i)*.024;if(session.info.group.includes(i)){const Q=rotation(sub(session.axis[1],session.axis[0]),session.angle);p=add(p,mv(Q,[0,0,z]));}else p[2]+=z;}else p[2]+=(s.stacks[cell(s.c[i])]??[i]).indexOf(i)*.024;return p;}
 function sync(){const a=view.horizontal*RAD,b=view.vertical*RAD,r=view.distance;camera.position.set(r*Math.sin(a)*Math.cos(b),r*Math.sin(b),r*Math.cos(a)*Math.cos(b));camera.lookAt(0,0,0);camera.updateMatrixWorld();for(let i=1;i<=N;i++){groups[i].position.copy(world(displayed(i)));const R=s.R[i],M=new THREE.Matrix4().set(R[0][0],-R[0][1],R[0][2],0,-R[1][0],R[1][1],-R[1][2],0,R[2][0],-R[2][1],R[2][2],0,0,0,0,1);groups[i].quaternion.setFromRotationMatrix(M);}
  for(const[mark,id]of[[anchorMark,anchor],[driveMark,driven]]){mark.visible=id!==null;if(id!==null){mark.position.copy(world(displayed(id)));const n=vec(mv(s.R[id],[0,0,1]));if(n.dot(camera.position.clone().sub(mark.position))<0)n.negate();mark.position.addScaledVector(n,.021*S);mark.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),n);}}
  edgeLine.visible=!!selected;if(selected){const e=edges(s,driven)[selected.edge],offset=sub(displayed(driven),s.c[driven]);edgeLine.geometry.setFromPoints(e.map(p=>world(add(p,offset))));}scene.updateMatrixWorld(true);
 }
 function hit(x,y){sync();ray.setFromCamera(new THREE.Vector2(x*2-1,1-y*2),camera);const h=ray.intersectObjects(pickables,false)[0];return h?{index:h.object.userData.index,point:h.point}:null;}
 function pixel(p){const v=p.clone().project(camera);return{x:(v.x+1)*W/2,y:(1-v.y)*H/2};}
 function visiblePoint(i,edge=null){sync();let positions=[];const c=displayed(i),normal=mv(s.R[i],[0,0,1]);for(const side of [1,-1]){const local=edge===null?[[0,0,side*.012]]:[[-.5,0,0],[.5,0,0],[0,-.5,0],[0,.5,0]];if(edge===null){for(const[u,v]of[[0,0],[.18,.18],[-.18,.18],[.18,-.18]])positions.push(world(add(c,mv(s.R[i],[u,v,side*.012]))));}else{const e=edges(s,i)[edge],m=mid(e),inside=add(scale(m,.93),scale(s.c[i],.07));positions.push(world(add(add(inside,sub(c,s.c[i])),scale(normal,side*.012))));}}
  for(const p of positions){const q=pixel(p);const h=hit(q.x/W,q.y/H);if(h?.index===i)return q;}return null;
 }
 function solved(){return matchesArtGoal(s,session);}
 function schedule(kind,duration,extra){motion={kind,duration,elapsed:0,...extra};}
 sync();
 return{continueOpen(degrees,signBasis){
   if(motion)return{accepted:false,error:'The manipulation is still moving.'};
   if(!session)return{accepted:false,error:'There is no open physical hinge.'};
   if(anchor===null||driven===null||anchor===driven||!session.info.group.includes(driven)||session.info.group.includes(anchor))return{accepted:false,error:'Continue or reverse the open fold with these grips.'};
   if(!edges(s,driven).some(e=>sameAxis(e,session.axis)))return{accepted:false,error:'The gripped panel does not meet the open hinge.'};
   if(!Number.isFinite(degrees)||Math.abs(degrees)>180||![-1,1].includes(signBasis))return{accepted:false,error:'Invalid open-hinge angle.'};
   if(Math.abs(degrees)<1e-9)return{accepted:true};
   const delta=degrees*RAD*signBasis,to=session.angle+delta;
   if(Math.abs(to)>Math.PI+1e-7||to*session.sign<-1e-7)return{accepted:false,error:'Finish this fold at the next flat position before continuing.'};
   schedule('fold',Math.max(.12,Math.abs(delta)/4),{from:session.angle,to});return{accepted:true};
  },submit(a){if(motion)return{accepted:false,error:'The manipulation is still moving.'};if(a.action==='look'||a.action==='front'){const to=a.action==='front'?{...startView}:{horizontal:view.horizontal+(a.horizontal??0),vertical:clamp(view.vertical+(a.vertical??0),-80,80),distance:clamp(view.distance-(a.zoom??0),450,1250)};schedule('camera',.25,{from:{...view},to});return{accepted:true};}
  if(a.action==='release'){anchor=null;driven=null;selected=null;return{accepted:true};}
  if(a.action==='hold'||a.action==='grip'){const h=hit(a.x,a.y);if(!h)return{accepted:false,error:'Choose a visible panel surface.'};if(a.action==='hold')anchor=h.index;else{driven=h.index;selected=null;}return{accepted:true};}
  if(a.action==='edge'){if(driven===null)return{accepted:false,error:'Grip a panel first.'};sync();const es=edges(s,driven),offset=sub(displayed(driven),s.c[driven]),best=pickVisibleEdge({x:a.x*W,y:a.y*H,width:W,height:H,segments:es.map(e=>e.map(p=>world(add(p,offset)))),center:world(displayed(driven)),normal:vec(mv(s.R[driven],[0,0,1])),camera,pickables,driven,panelSize:S});if(best===null)return{accepted:false,error:'Choose near a visible edge of the gripped panel.'};const axis=es[best],u=sub(axis[1],axis[0]),velocity=cross(u,sub(s.c[driven],mid(axis))),cam=[camera.position.x/S,-camera.position.y/S,camera.position.z/S],toward=dot(velocity,sub(cam,s.c[driven]))>=0?1:-1;selected={edge:best,toward};return{accepted:true};}
  if(a.action==='fold'){if(anchor===null||driven===null||anchor===driven||!selected)return{accepted:false,error:'Hold one panel, grip another, and select its edge.'};if(!Number.isFinite(a.degrees)||Math.abs(a.degrees)>180)return{accepted:false,error:'Use a relative fold angle between -180 and 180 degrees.'};if(Math.abs(a.degrees)<1e-9)return{accepted:true};const axis=edges(s,driven)[selected.edge];let delta=a.degrees*RAD*selected.toward;
   if(session){if(!sameAxis(axis,session.axis)||!session.info.group.includes(driven)||session.info.group.includes(anchor))return{accepted:false,error:'Continue or reverse the open fold with these grips.'};if(dot(sub(axis[1],axis[0]),sub(session.axis[1],session.axis[0]))<0)delta=-delta;const to=session.angle+delta;if(Math.abs(to)>Math.PI+1e-7||to*session.sign<-1e-7)return{accepted:false,error:'Finish this fold at the next flat position before continuing.'};schedule('fold',Math.max(.12,Math.abs(delta)/4),{from:session.angle,to});return{accepted:true};}
   const info=derive(s,driven,axis,Math.sign(delta),anchor);if(!info.ok)return{accepted:false,error:info.error};session={base:clone(s),axis:clone(axis),info,angle:0,sign:Math.sign(delta)};schedule('fold',Math.max(.12,Math.abs(delta)/4),{from:0,to:delta});return{accepted:true};}
  return{accepted:false,error:'Unknown action.'};},
 advance(dt){time+=dt;if(motion){motion.elapsed=Math.min(motion.duration,motion.elapsed+dt);const f=motion.elapsed/motion.duration;if(motion.kind==='camera')for(const k of['horizontal','vertical','distance'])view[k]=motion.from[k]+(motion.to[k]-motion.from[k])*f;if(motion.kind==='fold'){session.angle=motion.from+(motion.to-motion.from)*f;s=pose(session.base,session.axis,session.info.group,session.angle);}if(f>=1-1e-10){if(motion.kind==='fold'&&(Math.abs(session.angle)<1e-8||Math.abs(Math.abs(session.angle)-Math.PI)<1e-8)){s=finish(session.base,session.axis,session.info,session.angle);session=null;selected=null;}motion=null;}}sync();if(!motion&&solved())phase='success';},busy(){return!!motion;},time(){return time;},observe(){return{feedback:{},text:null};},status(){return{phase,termination:phase==='success'?'success':null};},
 snapshot(){sync();return{seed,phase,time,state:clone(s),view:{...view},anchor,driven,selected,session:session?clone(session):null,motion:motion?clone(motion):null,objects:Object.fromEntries(Array.from({length:N},(_,k)=>[k+1,{pixel:visiblePoint(k+1),edges:edges(s,k+1).map((_,e)=>visiblePoint(k+1,e))}]))};},render(){sync();renderer.render(scene,camera);},controls:{buttons:[{label:'Front',action:{action:'front'}},{label:'Release',action:{action:'release'}}]},gesture(e){if(e.type==='orbit')return{action:'look',horizontal:e.dx*180,vertical:e.dy*120};if(e.type==='zoom')return{action:'look',zoom:-e.delta*.15};if(e.type==='pick')return{action:anchor===null?'hold':driven===null?'grip':'edge',x:e.x,y:e.y};return null;},destroy(){scene.traverse(o=>{o.geometry?.dispose();if(o.material)for(const m of Array.isArray(o.material)?o.material:[o.material]){m.map?.dispose();m.dispose();}});renderer.dispose();}};
}};
