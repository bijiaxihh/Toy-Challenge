import * as THREE from '/shell/vendor/three.module.js';
import {geometry,box,add,overlap,sweepDrawer,drawerContact} from './geometry.js';
const ID='exploration-interlocking-drawers';
export default {id:ID,canvas:[1060,780],create({seed,canvas}){
 const renderer=new THREE.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});renderer.setSize(1060,780,false);renderer.setPixelRatio(1);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.toneMapping=THREE.ACESFilmicToneMapping;
 const scene=new THREE.Scene();scene.background=new THREE.Color('#f1eee7');scene.add(new THREE.HemisphereLight('#fffaf0','#c7c5b8',2.5));const light=new THREE.DirectionalLight('#ffffff',2.6);light.position.set(-180,350,220);light.castShadow=true;light.shadow.mapSize.set(2048,2048);Object.assign(light.shadow.camera,{left:-350,right:350,top:350,bottom:-350,near:1,far:1000});light.shadow.bias=-.00025;scene.add(light);
 const camera=new THREE.PerspectiveCamera(36,1060/780,1,2500),view={azimuth:22,elevation:24,distance:670},target=new THREE.Vector3(15,38,70);const rad=d=>d*Math.PI/180;
 function updateCamera(){const a=rad(view.azimuth),e=rad(view.elevation);camera.position.set(target.x+view.distance*Math.sin(a)*Math.cos(e),target.y+view.distance*Math.sin(e),target.z+view.distance*Math.cos(a)*Math.cos(e));camera.lookAt(target);camera.updateMatrixWorld();}
 const mats=new Map();function material(c){if(!mats.has(c))mats.set(c,new THREE.MeshStandardMaterial({color:c,roughness:.68,metalness:c==='#b2afa0'?.38:0}));return mats.get(c);}
 const table=new THREE.Mesh(new THREE.BoxGeometry(750,10,720),material('#e4d5bb'));table.position.set(0,-10,70);table.receiveShadow=true;scene.add(table);
 const groups={fixed:new THREE.Group(),front:new THREE.Group(),side:new THREE.Group()};for(const g of Object.values(groups))scene.add(g);
 const initial=geometry(seed);for(const key of ['fixed','front','side'])for(const b of initial[key]){const m=new THREE.Mesh(new THREE.BoxGeometry(...b.s),material(b.color));m.position.set(...b.c);m.userData.id=b.id;m.userData.group=key;m.castShadow=m.receiveShadow=true;groups[key].add(m);const edge=new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry),new THREE.LineBasicMaterial({color:b.color==='#b2afa0'?'#78786c':'#9b7956',transparent:true,opacity:.3}));if(b.id!=='top')m.add(edge);}
 const tokenMesh=new THREE.Mesh(new THREE.BoxGeometry(20,20,20),material('#ee982e'));tokenMesh.castShadow=tokenMesh.receiveShadow=true;tokenMesh.userData.group='token';scene.add(tokenMesh);
 const marker=new THREE.Mesh(new THREE.SphereGeometry(2.5,12,8),new THREE.MeshBasicMaterial({color:'#fff4c9'}));scene.add(marker);
 let q=20,s=0,token=[0,65,-5],velocity=[0,0,0],held=null,pending=null,time=0,phase='active',stable=0,count=0,lastContact=null;const events=[];
 const solids=()=>{const g=geometry(seed,q,s);return [...g.fixed,...g.front,...g.side,box('table',[0,-10,70],[750,10,720],'')];};
 function tokenContact(c){const b=box('token',c,[20,20,20],'');return solids().find(x=>overlap(b,x))||null;}
 function tokenSupported(){const b=box('token',[token[0],token[1]-.06,token[2]],[20,20,20],'');return solids().find(x=>overlap(b,x))||null;}
 function canGripToken(){// A finite 16 mm fingertip approaches vertically from outside the cabinet.
  const ss=solids();for(let y=token[1]+20;y<=155;y+=1){const hand=box('fingers',[token[0],y,token[2]],[16,16,16],'');if(ss.some(x=>overlap(hand,x)))return false;}return true;
 }
 function transferToken(delta){const n=Math.max(1,Math.ceil(Math.hypot(...delta)/.2));for(let i=0;i<n;i++){const c=add(token,delta.map(v=>v/n)),hit=tokenContact(c);if(hit){let lo=0,hi=1;const from=[...token];for(let k=0;k<18;k++){const mid=(lo+hi)/2,test=add(from,delta.map(v=>v/n*mid));if(tokenContact(test))hi=mid;else lo=mid;}token=add(from,delta.map(v=>v/n*lo));lastContact={a:'token',b:hit.id};return false;}token=c;}return true;}
 function render(){groups.front.position.z=q-20;groups.side.position.x=s;tokenMesh.position.set(...token);marker.visible=held!==null;if(held==='token')marker.position.set(token[0],token[1]+25,token[2]);else if(held==='front')marker.position.set(0,92,113+q);else if(held==='side')marker.position.set(160+s,93,0);updateCamera();renderer.render(scene,camera);}
 function submit(a){if(pending)return {accepted:false,error:'busy'};count++;lastContact=null;
  if(a.action==='look'){if(a.azimuth!==undefined)view.azimuth=a.azimuth;if(a.elevation!==undefined)view.elevation=Math.max(-5,Math.min(85,a.elevation));if(a.distance!==undefined)view.distance=Math.max(180,Math.min(1300,a.distance));pending={kind:'wait',left:.25};return {accepted:true};}
  if(a.action==='grip'){if(held)return {accepted:false,error:'release the held object first'};if(a.object==='token'&&!canGripToken()){pending={kind:'wait',left:.25};lastContact={a:'fingers',b:'cabinet'};return {accepted:true};}held=a.object;velocity=[0,0,0];pending={kind:'wait',left:.25};return {accepted:true};}
  if(a.action==='release'){held=null;pending={kind:'wait',left:1};return {accepted:true};}
  if(a.action==='slide'){if(held!=='front'&&held!=='side')return {accepted:false,error:'grip a drawer handle first'};pending={kind:'slide',which:held,delta:a.millimetres,duration:Math.max(.2,Math.abs(a.millimetres)/80),elapsed:0};return {accepted:true};}
  if(a.action==='move'){if(held!=='token')return {accepted:false,error:'grip the token first'};const delta=[a.right||0,a.up||0,a.forward||0];pending={kind:'move',delta,duration:Math.max(.2,Math.hypot(...delta)/140),elapsed:0};return {accepted:true};}
  if(a.action==='wait'){pending={kind:'wait',left:a.seconds};return {accepted:true};}return {accepted:false,error:'unknown action'};
 }
 function advance(dt){let rest=dt;while(rest>1e-9){const h=Math.min(rest,1/240);rest-=h;time+=h;
  if(pending){const p=pending;if(p.kind==='wait'){p.left-=h;if(p.left<=1e-9)pending=null;}else{const before=p.elapsed;p.elapsed=Math.min(p.duration,p.elapsed+h);const f=(p.elapsed-before)/p.duration;
    if(p.kind==='slide'){const oldq=q,support=tokenSupported(),r=sweepDrawer(seed,q,s,p.which,p.delta*f);q=r.q;s=r.s;if(p.which==='front'&&held!=='token'&&support?.id==='front-floor'){const delta=q-oldq;if(!transferToken([0,0,delta])){q=oldq;pending=null;}}if(r.hit){lastContact=r.hit;events.push({time,contact:r.hit,q,s});pending=null;}}
    else if(!transferToken(p.delta.map(v=>v*f)))pending=null;
    if(p.elapsed>=p.duration-1e-9)pending=null;
  }}
  if(held!=='token'){const support=tokenSupported();if(support){velocity=[0,0,0];}else{velocity[1]-=9810*h;if(!transferToken(velocity.map(v=>v*h)))velocity=[0,0,0];}}
  const inCup=Math.abs(token[0]+135)+10<=32+1e-6&&Math.abs(token[2]-205)+10<=32+1e-6&&Math.abs(token[1]-22)<.21&&held!=='token'&&Math.hypot(...velocity)<.01;
  stable=inCup?stable+h:0;if(stable>=.35)phase='success';
 }}
 function pixelOf(c){updateCamera();const v=new THREE.Vector3(...c).project(camera);return {x:(v.x+1)/2,y:(1-v.y)/2};}
 const controls={hint:'右键拖动转动视角。先握住一个把手，再用 ±10 mm 调整；侧抽屉正方向向右，前抽屉正方向向前。也可用下方动作表输入任意位移。',buttons:[{label:'握前抽屉',action:{action:'grip',object:'front'}},{label:'握侧抽屉',action:{action:'grip',object:'side'}},{label:'握橙色块',action:{action:'grip',object:'token'}},{label:'松手',action:{action:'release'}},{label:'抽出 +10 mm',action:{action:'slide',millimetres:10}},{label:'推入 −10 mm',action:{action:'slide',millimetres:-10}},{label:'抬高 20 mm',action:{action:'move',up:20}},{label:'左移 20 mm',action:{action:'move',right:-20}},{label:'前移 20 mm',action:{action:'move',forward:20}},{label:'初始视角',action:{action:'look',azimuth:22,elevation:24,distance:670}}]};
 render();return {submit,advance,busy:()=>!!pending,time:()=>time,observe:()=>({feedback:{},text:null}),status:()=>({phase,termination:phase==='success'?'success':null}),snapshot:()=>({seed,q,s,token,held,velocity,pending,time,phase,stable,count,lastContact,events,view,contacts:{front:drawerContact(seed,q,s,'front'),side:drawerContact(seed,q,s,'side')},gaps:geometry(seed,q,s).gaps,tokenAccessible:canGripToken(),pixels:{token:pixelOf(token),front:pixelOf([0,73,113+q]),side:pixelOf([160+s,67,0])}}),render,controls,
  gesture(a){if(a.type==='orbit')return {action:'look',azimuth:view.azimuth-a.dx*180,elevation:view.elevation+a.dy*100};if(a.type==='zoom')return {action:'look',distance:view.distance+a.delta*.3};if(a.type==='pick'){updateCamera();const ray=new THREE.Raycaster();ray.setFromCamera(new THREE.Vector2(2*a.x-1,1-2*a.y),camera);const hit=ray.intersectObjects(scene.children,true).find(x=>x.object.type==='Mesh');if(hit?.object.userData.group&&hit.object.userData.group!=='fixed')return {action:'grip',object:hit.object.userData.group};}if(a.type==='release')return {action:'release'};if(a.type==='drag'){if(held==='token')return {action:'move',right:a.dx*200,up:-a.dy*200};if(held)return {action:'slide',millimetres:(held==='side'?a.dx:-a.dy)*200};}return null;},
  destroy(){renderer.dispose();scene.traverse(o=>o.geometry?.dispose());for(const m of mats.values())m.dispose();}
 };
}};
