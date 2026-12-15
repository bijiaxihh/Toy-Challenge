import * as T from './vendor/three.module.js';
import {profile,P,STACK,TOOTH,TRAY} from './mechanism.js';
const W=1200,H=920;
export function createView(canvas,sim){
 const scene=new T.Scene();scene.background=new T.Color('#e8e4dc');
 const renderer=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});renderer.setSize(W,H,false);renderer.setPixelRatio(1);renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.25;
 const camera=new T.OrthographicCamera(-8,8,8*H/W,-8*H/W,.1,100);scene.add(new T.HemisphereLight('#fffaf0','#89909b',2.4));const light=new T.DirectionalLight('#ffffff',3);light.position.set(-8,12,14);scene.add(light);
 const mats={},geos=[],dynamic=new T.Group();scene.add(dynamic);const ray=new T.Raycaster();
 const mat=(key,color,extra={})=>mats[key]??(mats[key]=new T.MeshStandardMaterial({color,roughness:.52,...extra}));
 const white=mat('board','#f5f0dc'),pinmat=mat('pin','#eee9da'),green=mat('Ramp','#52ac35'),blue=mat('Bit','#127fc7'),purple=mat('Gearbit','#5832a4'),red=mat('Gear','#d93735'),orange=mat('Crossover','#ed7f24'),black=mat('Interceptor','#30343b'),rubber=mat('rubber','#272728'),steel=mat('steel','#bbbbbb',{metalness:.7,roughness:.25});
 function mesh(parent,g,m,x=0,y=0,z=0,id=null){geos.push(g);const q=new T.Mesh(g,m);q.position.set(x,y,z);if(id)q.userData.part=id;parent.add(q);return q;}
 function box(parent,w,h,d,m,x,y,z,id){return mesh(parent,new T.BoxGeometry(w,h,d),m,x,y,z,id);}
 function cyl(parent,r,h,m,x,y,z,id){const q=mesh(parent,new T.CylinderGeometry(r,r,h,24),m,x,y,z,id);q.rotation.x=Math.PI/2;return q;}
 function annulus(parent,r,ri,d,m,x,y,z,id){const s=new T.Shape();s.absarc(0,0,r,0,Math.PI*2);const hole=new T.Path();hole.absarc(0,0,ri,0,Math.PI*2,true);s.holes.push(hole);return mesh(parent,new T.ExtrudeGeometry(s,{depth:d,bevelEnabled:false,curveSegments:32}),m,x,y,z,id);}
 function gear(parent,z,m,id){const sh=new T.Shape();for(let i=0;i<64;i++){const a=i*Math.PI/32,rr=[.44,.44,.54,.54,.54,.54,.44,.44][i%8];const x=Math.cos(a)*rr,y=Math.sin(a)*rr;if(i===0)sh.moveTo(x,y);else sh.lineTo(x,y);}sh.closePath();const hole=new T.Path();hole.absarc(0,0,.115,0,Math.PI*2,true);sh.holes.push(hole);for(let k=0;k<4;k++){const a=Math.PI/4+k*Math.PI/2;const h=new T.Path();h.absarc(Math.cos(a)*.285,Math.sin(a)*.285,.115,0,Math.PI*2,true);sh.holes.push(h);}return mesh(parent,new T.ExtrudeGeometry(sh,{depth:TOOTH/P,bevelEnabled:true,bevelThickness:.012,bevelSize:.012,bevelSegments:1}),m,0,0,z,id);}
 const tableTop=5-(TRAY.floorY+TRAY.floorHeight/2)/P;
 box(scene,12,13,.23,white,0,-.6,-.13);box(scene,28,.12,20,mat('table','#c4b69f'),0,tableTop-.06,-2);
 for(let r=0;r<=10;r++)for(let c=0;c<=10;c++){const regular=(c+r)%2===1;cyl(scene,regular?.065:.045,.75,pinmat,c-5,5-r,.27);}
 // Native stand feet and the long external mechanical return linkages.
 for(const x of [-5.6,5.6]){box(scene,.15,11.6,.16,pinmat,x,-.4,.15);cyl(scene,.08,.5,pinmat,x,-6.1,.35);box(scene,.24,-5.6-tableTop,3.2,white,x,(-5.6+tableTop)/2,-1.5);}
 for(const[c,color]of [[3,'blue'],[7,'red']]){const x=c-5;box(scene,1.75,.12,.55,white,x,6.05,.3);box(scene,1.75,.32,.1,white,x,6.17,.06);box(scene,.1,.35,.55,white,x-.85,6.2,.3);box(scene,.1,.35,.55,white,x+.85,6.2,.3);}
 // Tray and native lower collecting bars are ordinary geometry.
 const left=box(scene,4.8,10/P,.58,white,-2.9,5-11.15,.3);left.rotation.z=-.23;
 const right=box(scene,4.8,10/P,.58,white,2.9,5-11.15,.3);right.rotation.z=.23;
 box(scene,(TRAY.right-TRAY.left)/P,TRAY.floorHeight/P,1,white,0,5-TRAY.floorY/P,.3);box(scene,TRAY.wallWidth/P,TRAY.wallHeight/P,1,white,TRAY.left/P-5,5-TRAY.wallY/P,.3);box(scene,TRAY.wallWidth/P,TRAY.wallHeight/P,1,white,TRAY.right/P-5,5-TRAY.wallY/P,.3);box(scene,7,.8,.1,white,0,5-12.1,-.12);
 const parts=new Map();
 function makePart(p){const group=new T.Group();dynamic.add(group);parts.set(p.id,group);const color=mats[p.type]??purple;
  if(p.type==='Washer'){const peers=sim.s.parts.filter(w=>w.type==='Washer'&&w.placed&&w.c===p.c&&w.r===p.r);const k=peers.findIndex(w=>w.id===p.id);annulus(group,.17,.07,STACK/P/3,rubber,0,0,.04+Math.max(0,k)*STACK/P/3,p.id);}
  // Native crossover's moulded rear web joins the channel walls behind
  // the ball plane; it is structural backing, not an added cover.
  if(p.type==='Crossover'){const sh=new T.Shape();[[-36,-36],[-47,-3],[-32,37],[31,37],[48,-3],[36,-36]].forEach(([x,y],i)=>i?sh.lineTo(x/P,-y/P):sh.moveTo(x/P,-y/P));sh.closePath();mesh(group,new T.ExtrudeGeometry(sh,{depth:.07,bevelEnabled:false}),color,0,0,.07,p.id);}
  if(p.type!=='Gear'&&p.type!=='Washer')for(const points of profile(p.type,p.type==='Ramp'&&p.dir<0)){const sh=new T.Shape();points.forEach((v,i)=>i?sh.lineTo(v.x/P,-v.y/P):sh.moveTo(v.x/P,-v.y/P));sh.closePath();mesh(group,new T.ExtrudeGeometry(sh,{depth:.30,bevelEnabled:true,bevelThickness:.012,bevelSize:.012,bevelSegments:1}),color,0,0,.15+p.stack*STACK/P,p.id);}
  if(p.type==='Gear'||p.type==='Gearbit')gear(group,.65+p.stack*STACK/P,color,p.id);
  if(p.type!=='Washer')cyl(group,.095,p.type==='Gear'||p.type==='Gearbit'?.4:.3,color,0,0,.68+p.stack*STACK/P,p.id);
  const slot=p.type==='Washer'?sim.s.parts.filter(w=>w.type==='Washer'&&w.placed&&w.c===p.c&&w.r===p.r).findIndex(w=>w.id===p.id):'';group.userData.signature=p.type+':'+p.dir+':'+p.stack+':'+slot;
 }
 sim.s.parts.forEach(makePart);const ballMeshes=new Map(),hopperMeshes={blue:[],red:[]};
 const ballGeometry=new T.SphereGeometry(10/P,24,16);geos.push(ballGeometry);
 for(const color of ['blue','red'])for(let i=0;i<8;i++){const c=color==='blue'?3:7;hopperMeshes[color].push(mesh(dynamic,ballGeometry,mat('ball-'+color,color==='blue'?'#167acb':'#cd332f',{metalness:.35,roughness:.23}),c-5+(i%4-1.5)*.32,6.25+Math.floor(i/4)*.3,.35));}
 function render(){const s=sim.s;for(const p of s.parts){let g=parts.get(p.id);const slot=p.type==='Washer'?sim.s.parts.filter(w=>w.type==='Washer'&&w.placed&&w.c===p.c&&w.r===p.r).findIndex(w=>w.id===p.id):'';const sig=p.type+':'+p.dir+':'+p.stack+':'+slot;if(g.userData.signature!==sig){dynamic.remove(g);makePart(p);g=parts.get(p.id);}g.position.set(p.c-5,5-p.r,s.held===p.id?1.4:0);g.rotation.z=-p.angle;if(p.type==='Gear'&&(p.c+p.r)%2===0)g.rotation.z=p.angle;g.scale.setScalar(s.held===p.id?1.04:1);}
  for(const item of s.balls){let b=ballMeshes.get(item.id);if(!b){b=mesh(dynamic,ballGeometry,mat('ball-'+item.color,item.color==='blue'?'#167acb':'#cd332f',{metalness:.35,roughness:.23}));ballMeshes.set(item.id,b);}b.position.set(item.x/P-5,5-item.y/P,item.z/P);}
  for(const[id,b]of ballMeshes)if(!s.balls.some(x=>x.id===id)){dynamic.remove(b);ballMeshes.delete(id);}
  for(const color of ['blue','red'])hopperMeshes[color].forEach((m,i)=>m.visible=i<s.hoppers[color]);
  const a=s.view.yaw*Math.PI/180,e=s.view.pitch*Math.PI/180;camera.position.set(26*Math.sin(a),26*Math.sin(e),26*Math.cos(a)*Math.cos(e));camera.lookAt(0,-.55,.1);const half=9.8/s.view.zoom;camera.left=-half;camera.right=half;camera.top=half*H/W;camera.bottom=-half*H/W;camera.updateProjectionMatrix();camera.updateMatrixWorld(true);scene.updateMatrixWorld(true);renderer.render(scene,camera);
 }
 function hit(x,y){render();ray.setFromCamera(new T.Vector2(x*2-1,1-y*2),camera);const h=ray.intersectObjects(scene.children,true).find(h=>h.object.isMesh&&h.object.visible);return h?.object.userData.part??null;}
 function boardPoint(x,y){render();ray.setFromCamera(new T.Vector2(x*2-1,1-y*2),camera);const out=new T.Vector3();if(!ray.ray.intersectPlane(new T.Plane(new T.Vector3(0,0,1),-.25),out))return null;return{column:out.x+5,row:5-out.y};}
 function pixel(c,r,z=.5){const p=new T.Vector3(c-5,5-r,z).project(camera);return {x:(p.x+1)/2,y:(1-p.y)/2};}
 return {render,hit,boardPoint,pixel,destroy(){renderer.dispose();for(const g of geos)g.dispose();for(const m of Object.values(mats))m.dispose();}};
}
