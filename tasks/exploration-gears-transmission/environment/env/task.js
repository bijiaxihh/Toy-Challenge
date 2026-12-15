import * as T from 'three';
import {initial,graph,translate,rotatePart,spin,gravity,discs,frameBoxes,XY,BIG,SMALL,H as HALF,SHAFTS,FIXED,PARTS,INITIAL_VIEW} from './mechanism.js';
const ID='exploration-gears-transmission',W=1080,H=800,rad=x=>x*Math.PI/180;
export default {id:ID,canvas:[W,H],create({canvas,seed=1}){
 const s=initial(seed),scene=new T.Scene(),geometries=[],materials=[],meshes={},ray=new T.Raycaster();let selectedHand='right';
 scene.background=new T.Color('#e9e6df');
 const renderer=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});renderer.setSize(W,H,false);renderer.setPixelRatio(1);renderer.shadowMap.enabled=false;renderer.shadowMap.type=T.PCFSoftShadowMap;
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.1;
 const camera=new T.OrthographicCamera(-9,9,9*H/W,-9*H/W,.05,120);
 scene.add(new T.HemisphereLight('#fff9ed','#8e929e',2));const sun=new T.DirectionalLight('#ffffff',3);sun.position.set(-5,12,10);sun.castShadow=false;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-14,right:14,top:14,bottom:-14,near:.1,far:50});sun.shadow.normalBias=.015;scene.add(sun);
 function mat(color,extra={}){const m=new T.MeshStandardMaterial({color,roughness:.7,...extra});materials.push(m);return m;}
 const tan=mat('#8e795b'),wood=mat('#c6a475'),steel=mat('#9ba4aa',{metalness:.5,roughness:.3}),ink=mat('#29323b'),colors={input:mat('#1d75c7'),green:mat('#3eae87'),purple:mat('#9664c9'),red:mat('#d75c55'),output:mat('#ef963c'),lower:mat('#ef963c')};
 function mesh(parent,g,m,pos,id){geometries.push(g);const o=new T.Mesh(g,m);o.position.set(...pos);o.castShadow=o.receiveShadow=true;if(id)o.userData.part=id;parent.add(o);return o;}
 const box=(p,size,pos,m,id)=>mesh(p,new T.BoxGeometry(...size),m,pos,id);
 function tube(p,r,h,pos,m,id){const q=new T.Shape();q.absarc(0,0,r,0,Math.PI*2,false);const inner=new T.Path();inner.absarc(0,0,.13,0,Math.PI*2,true);q.holes.push(inner);return mesh(p,new T.ExtrudeGeometry(q,{depth:h,bevelEnabled:false,curveSegments:48}),m,[pos[0],pos[1],pos[2]-h/2],id);}
 function cyl(p,r,h,pos,m,id){const o=mesh(p,new T.CylinderGeometry(r,r,h,48),m,pos,id);o.rotation.x=Math.PI/2;return o;}
 box(scene,[100,.2,100],[0,-.4,0],mat('#dedbd4'));
 for(const [i,b]of frameBoxes().entries())box(scene,b.d,b.p,tan);
 for(const[id,[x,y]]of Object.entries(XY)){
  const spec=SHAFTS[id];cyl(scene,.105,spec.max-spec.min,[x,y,(spec.max+spec.min)/2],steel);
  for(const z of spec.caps)cyl(scene,.19,.3,[x,y,z],steel);
 }
 for(const id of [...FIXED,...PARTS]){
  const g=new T.Group();scene.add(g);meshes[id]=g;const movable=id==='input'||PARTS.includes(id)?id:null;
  const w=s.wheels[id],layers=w?[{z:w.side*w.spacing,r:BIG},{z:-w.side*w.spacing,r:w.small}]:[{z:0,r:SMALL}];
  for(const {z,r}of layers){
   tube(g,r,HALF*2,[0,0,z],colors[id],movable);
   // Printed face markers, entirely within the declared pitch-circle solid.
   for(const side of [-1,1])for(let i=0;i<24;i++){const a=i*Math.PI/12;const stripe=box(g,[.045,r*.12,.004],[Math.sin(a)*r*.89,Math.cos(a)*r*.89,z+side*(HALF+.003)],ink,movable);stripe.rotation.z=-a;}
   for(const side of [-1,1])box(g,[.11,r*.45,.008],[0,r*.48,z+side*(HALF+.007)],ink,movable);
  }
  tube(g,.27,w?w.spacing*2+.34:.48,[0,0,0],colors[id],movable);
  if(w)tube(g,.44,.3,[0,0,0],colors[id],movable);
  if(id==='input'){box(g,[.15,.6,.15],[0,.3,.38],colors.input,'input');cyl(g,.14,.4,[0,.6,.65],colors.input,'input');}
 }
 function cameraUpdate(){const a=rad(s.view.horizontal),e=rad(s.view.vertical),t=new T.Vector3(1,3.5,3.5),d=s.view.distance;camera.position.set(t.x+36*Math.cos(e)*Math.sin(a),t.y+36*Math.sin(e),t.z+36*Math.cos(e)*Math.cos(a));camera.lookAt(t);camera.left=-d/2;camera.right=d/2;camera.top=d*H/W/2;camera.bottom=-d*H/W/2;camera.updateProjectionMatrix();camera.updateMatrixWorld(true);}
 function render(){
  for(const id of [...FIXED,...PARTS]){const g=meshes[id],p=s.wheels[id];g.position.set(p?p.x:XY[id][0],p?p.y:XY[id][1],p?p.z:s.fixed[id]);if(p)g.quaternion.fromArray(p.q);else g.quaternion.setFromAxisAngle(new T.Vector3(0,0,1),rad(s.angles[id]));}
  cameraUpdate();scene.updateMatrixWorld(true);renderer.render(scene,camera);
 }
 function hit(x,y){ray.setFromCamera(new T.Vector2(x*2-1,1-y*2),camera);const hits=ray.intersectObjects(scene.children,true);return hits[0]?.object.userData.part??null;}
 function visiblePixel(id){
  render();const samples=[];
  const w=s.wheels[id],layers=w?[w.side*w.spacing,-w.side*w.spacing]:[0];for(const z of layers)for(const r of [.55,1.2])for(let i=0;i<24;i++){const a=i*Math.PI/12,v=new T.Vector3(Math.cos(a)*r,Math.sin(a)*r,z+.17).applyMatrix4(meshes[id].matrixWorld);samples.push(v.toArray());}
  for(const p of samples){const v=new T.Vector3(...p).project(camera),q={x:(v.x+1)/2,y:(1-v.y)/2};if(q.x>=0&&q.x<=1&&q.y>=0&&q.y<=1&&hit(q.x,q.y)===id)return q;}
  let found=null;meshes[id].traverse(o=>{if(found||!o.isMesh||o.userData.part!==id)return;const pos=o.geometry.attributes.position;for(let i=0;i<pos.count;i+=Math.max(1,Math.floor(pos.count/100))){const v=new T.Vector3().fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld).project(camera),q={x:(v.x+1)/2,y:(1-v.y)/2};if(q.x>=0&&q.x<=1&&q.y>=0&&q.y<=1&&hit(q.x,q.y)===id){found=q;break;}}});return found;
 }
 function submit(a){
  if(s.motion)return{accepted:false,error:'A movement is in progress'};s.lastContact=null;const hand=a.hand??selectedHand;
  if(a.action==='hand'){selectedHand=a.hand;return{accepted:true};}
  if(a.action==='look'){s.view.horizontal+=a.horizontal??0;s.view.vertical=Math.max(-35,Math.min(90,s.view.vertical+(a.vertical??0)));s.view.distance=Math.max(10,Math.min(60,s.view.distance-(a.zoom??0)/10));render();return{accepted:true};}
  if(a.action==='front'){s.view={...INITIAL_VIEW};render();return{accepted:true};}
  if(a.action==='wait'){s.motion={kind:'wait',elapsed:0,duration:a.duration??.25};return{accepted:true};}
  if(s.phase!=='active')return{accepted:false,error:'Task complete'};
  if(a.action==='pick'){if(s.hands[hand])return{accepted:false,error:'Release this hand first'};const id=hit(a.x,a.y);if(!id)return{accepted:false,error:'No movable part at that visible point'};if(Object.values(s.hands).includes(id))return{accepted:false,error:'That part is already held'};s.hands[hand]=id;return{accepted:true};}
  if(a.action==='release'){s.hands[hand]=null;if(s.complete&&graph(s).both&&!Object.values(s.hands).some(Boolean)){s.phase='success';s.success=true;}return{accepted:true};}
  if(a.action==='move'){
   if(!s.hands[hand]||s.hands[hand]==='input')return{accepted:false,error:'Pick an adjustable part'};
   const d=[(a.right??0)/10,(a.lift??0)/10,-(a.away??0)/10];s.motion={kind:'move',part:s.hands[hand],delta:d,elapsed:0,duration:Math.max(.3,Math.hypot(...d)*.25),applied:0};return{accepted:true};
  }
  if(a.action==='rotate'){
   const id=s.hands[hand];if(!id)return{accepted:false,error:'Hold the crank or a compound wheel'};
   const angles=[a.pitch??0,a.yaw??0,a.degrees??0];s.motion={kind:id==='input'?'crank':'rotate',part:id,degrees:a.degrees??0,angles,elapsed:0,duration:Math.max(.4,Math.hypot(...angles)/360*.85),applied:0};return{accepted:true};
  }
  return{accepted:false,error:'Unknown action'};
 }
 function advance(dt){
  s.time+=dt;gravity(s,dt);const m=s.motion;if(!m)return;
  m.elapsed=Math.min(m.duration,m.elapsed+dt);const f=m.elapsed/m.duration,df=f-m.applied;m.applied=f;
  if(m.kind==='move')translate(s,m.part,m.delta.map(d=>d*df));
  if(m.kind==='rotate')rotatePart(s,m.part,m.angles.map(d=>d*df));
  if(m.kind==='crank'){
   const g=graph(s),da=m.degrees*df;if(!g.jam)for(const[id,r]of Object.entries(g.ratios))spin(s,id,r*da);
   if(g.both){s.continuous+=da*Math.min(Math.abs(g.ratios.output),Math.abs(g.ratios.lower));if(Math.abs(s.continuous)>=360-1e-6)s.complete=true;}else{s.continuous=0;s.complete=false;}
  }
  if(m.elapsed>=m.duration-1e-9)s.motion=null;
 }
 render();return{submit,advance,busy:()=>Boolean(s.motion),time:()=>s.time,render,
  observe:()=>({feedback:{},text:null}),status:()=>({phase:s.phase,termination:s.phase==='success'?'success':null}),
  snapshot(){render();return{...structuredClone(s),graph:graph(s),pixels:Object.fromEntries([...PARTS,'input'].map(id=>[id,visiblePixel(id)]))};},
  controls:{hint:'点击抓取。先选左手/右手，每只手保持一个部件。绿、紫、红三件组件均可移动和翻转；套在轴上时沿轴滑动，完全拔出后可自由移动。右键绕看，滚轮缩放。',buttons:[
   {label:'使用左手',action:{action:'hand',hand:'left'}},{label:'使用右手',action:{action:'hand',hand:'right'}},
   {label:'向后 5 mm',action:{action:'move',away:5}},{label:'向前 5 mm',action:{action:'move',away:-5}},
   {label:'右移 10 mm',action:{action:'move',right:10}},{label:'左移 10 mm',action:{action:'move',right:-10}},
   {label:'抬高 10 mm',action:{action:'move',lift:10}},{label:'降低 10 mm',action:{action:'move',lift:-10}},
   {label:'沿 Y 轴转 90°',action:{action:'rotate',yaw:90}},{label:'沿 X 轴转 90°',action:{action:'rotate',pitch:90}},
   {label:'摇柄转一圈',action:{action:'rotate',degrees:360}},{label:'松开当前手',action:{action:'release'}},
   {label:'绕看左侧',action:{action:'look',horizontal:-60,vertical:-60}},{label:'绕看右侧',action:{action:'look',horizontal:60,vertical:-60}},{label:'初始视角',action:{action:'front'}}]},
  gesture(a){if(a.type==='pick')return{action:'pick',hand:selectedHand,x:a.x,y:a.y};if(a.type==='orbit')return{action:'look',horizontal:-a.dx*180,vertical:a.dy*100};if(a.type==='zoom')return{action:'look',zoom:-a.delta*.05};if(a.type==='drag'&&s.hands[selectedHand]){if(s.hands[selectedHand]==='input')return{action:'rotate',degrees:a.dx*360};if(a.rotate)return{action:'rotate',yaw:a.dx*180,pitch:a.dy*180};if(a.alt)return{action:'move',right:a.dx*100,lift:-a.dy*100};return{action:'move',away:(a.dx*Math.sin(rad(s.view.horizontal))+a.dy*Math.sin(rad(s.view.vertical)))*100};}return null;},
  destroy(){for(const g of geometries)g.dispose();for(const m of materials)m.dispose();renderer.dispose();}
 };
}};
