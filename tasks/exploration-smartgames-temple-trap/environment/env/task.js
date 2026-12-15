import * as T from 'three';
import {SHAPES,DIRECTIONS,DELTAS,LOW,HIGH,WALL,CORE,GOALS,shape,landing,adjacent,center,setup,node,walkTarget,canSlide} from './geometry.js';
const ID='exploration-smartgames-temple-trap',WIDTH=1060,HEIGHT=780;
const rad=d=>d*Math.PI/180, PIVOT_Y=2.3, PAWN_CENTER=.125;
const defaultView=()=>({horizontal:17,vertical:30,distance:8.5});
export default {id:ID,canvas:[WIDTH,HEIGHT],create({canvas,seed=1}){
 const initial=setup(seed);let board=initial.board.slice(),pawn=initial.pawn,shownFace=0,time=0,phase=pawn<0?'success':'active',motion=null;
 let view=defaultView();
 const renderer=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});renderer.setSize(WIDTH,HEIGHT,false);renderer.setPixelRatio(1);
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1;
 const scene=new T.Scene();scene.background=new T.Color('#e9e4d9');scene.add(new T.HemisphereLight('#fff9e8','#b3aea0',2));
 const light=new T.DirectionalLight('#ffffff',2.5);light.position.set(-3,8,5);light.castShadow=true;light.shadow.mapSize.set(2048,2048);Object.assign(light.shadow.camera,{left:-5,right:5,top:6,bottom:-5,near:.1,far:22});light.shadow.normalBias=.003;scene.add(light);
 const fill=new T.DirectionalLight('#e8f1ff',.8);fill.position.set(4,2,-5);scene.add(fill);
 const camera=new T.PerspectiveCamera(37,WIDTH/HEIGHT,.03,60),ray=new T.Raycaster();
 const geometries=[],materials=[],textures=[],groups={};
 const boardRoot=new T.Group();boardRoot.position.y=PIVOT_Y;scene.add(boardRoot);
 function material(color,extra={}){const m=new T.MeshStandardMaterial({color,roughness:.8,...extra});materials.push(m);return m;}
 const sand=material('#d6c18b'),side=material('#c4aa72'),floor=material('#c6ad75'),upper=material('#b3bc3d');
 const backSand=material('#b5ad8c'),backFloor=material('#c1b696'),backUpper=material('#779da0'),ink=material('#51452d'),metal=material('#756c54',{metalness:.35,roughness:.5});
 function mesh(parent,geo,mat,position=[0,0,0],tag){geometries.push(geo);const m=new T.Mesh(geo,mat);m.position.set(...position);m.castShadow=m.receiveShadow=true;if(tag)m.userData.tile=tag;parent.add(m);return m;}
 const box=(p,s,v,m,t)=>mesh(p,new T.BoxGeometry(...s),m,v,t);
 const cylinder=(p,r,h,v,m,t)=>mesh(p,new T.CylinderGeometry(r,r,h,40),m,v,t);
 const sphere=(p,r,v,m)=>mesh(p,new T.SphereGeometry(r,24,16),m,v);
 function textMark(parent,text,position,size,back=false,tag){
  const c=document.createElement('canvas');c.width=c.height=128;const cc=c.getContext('2d');cc.fillStyle='#51452d';cc.font='bold 92px sans-serif';cc.textAlign='center';cc.textBaseline='middle';cc.fillText(text,64,68);
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;textures.push(tex);const mat=new T.MeshBasicMaterial({map:tex,transparent:true,side:T.DoubleSide,depthWrite:false});materials.push(mat);
  const mark=mesh(parent,new T.PlaneGeometry(size,size),mat,position,tag);mark.rotation.x=back?Math.PI/2:-Math.PI/2;if(back)mark.rotation.z=Math.PI;mark.castShadow=false;return mark;
 }
 // Both real faces are always present. The only recesses are the original small foot sockets.
 function slab(parent,y0,y1,mat,tag,holes=[]){
  const s=new T.Shape();s.moveTo(-.49,-.49);s.lineTo(.49,-.49);s.lineTo(.49,.49);s.lineTo(-.49,.49);s.closePath();
  for(const [x,z,r] of holes){const p=new T.Path();p.absarc(x,-z,r,0,Math.PI*2,true);s.holes.push(p);}
  const geo=new T.ExtrudeGeometry(s,{depth:y1-y0,bevelEnabled:false,curveSegments:48});geo.rotateX(-Math.PI/2);geo.translate(0,y0,0);return mesh(parent,geo,mat,[0,0,0],tag);
 }
 // A low sand-and-water display base leaves the complete rotating assembly clear.
 box(scene,[6,.12,5.5],[0,-.12,0],material('#d8c19c'));
 const waterCanvas=document.createElement('canvas');waterCanvas.width=waterCanvas.height=512;const ctx=waterCanvas.getContext('2d');ctx.fillStyle='#279dc1';ctx.fillRect(0,0,512,512);
 for(let n=0;n<32;n++){const x=(n*97)%512,z=(n*173)%512;ctx.strokeStyle=n%2?'#63c7d5':'#198dad';ctx.lineWidth=8;ctx.beginPath();ctx.ellipse(x,z,26,8,-.4,0,Math.PI*2);ctx.stroke();}
 for(const [x,z,a] of [[100,160,.7],[360,300,-.6],[160,430,-.4]]){ctx.save();ctx.translate(x,z);ctx.rotate(a);ctx.fillStyle='#748b36';ctx.beginPath();ctx.ellipse(0,0,40,13,0,0,Math.PI*2);ctx.fill();ctx.fillRect(20,-9,31,16);ctx.fillStyle='#293d27';ctx.fillRect(30,-8,3,3);ctx.restore();}
 const wt=new T.CanvasTexture(waterCanvas);wt.colorSpace=T.SRGBColorSpace;textures.push(wt);box(scene,[3.5,.025,3.5],[0,-.045,0],material('#ffffff',{map:wt}));
 // The frame stands outside the north/south edges. The board rotates about its Z axle.
 function beam(a,b,width,mat){const va=new T.Vector3(...a),vb=new T.Vector3(...b),m=box(scene,[width,va.distanceTo(vb),width],va.clone().add(vb).multiplyScalar(.5).toArray(),mat);m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),vb.sub(va).normalize());}
 for(const z of [-2.4,2.4]){
  beam([-1.8,.02,z],[0,PIVOT_Y,z],.12,metal);beam([1.8,.02,z],[0,PIVOT_Y,z],.12,metal);
  box(scene,[3.85,.12,.34],[0,.01,z],side);
  const bearing=cylinder(scene,.15,.22,[0,PIVOT_Y,z],metal);bearing.rotation.x=Math.PI/2;
  const axle=cylinder(boardRoot,.07,.82,[0,0,Math.sign(z)*2.0],metal);axle.rotation.x=Math.PI/2;
 }
 for(const z of [-1.57,1.57])box(boardRoot,[3.3,CORE*2,.13],[0,0,z],side);
 for(const x of [-1.57,1.57])box(boardRoot,[.13,CORE*2,3.3],[x,0,0],side);
 // The outer frame retains the kinematically guided shared pieces. An internal
 // fixed rail across the vacancy would intersect solid cores during sliding.
 function masonry(parent,length,x,z,axis='x',whichFace=0,tag){
  const sign=whichFace?-1:1,mat=whichFace?backSand:sand;
  box(parent,axis==='x'?[length,WALL,.16]:[.16,WALL,length],[x,sign*(CORE+WALL/2),z],mat,tag);
  const count=Math.max(1,Math.round(length/.28));
  for(let i=0;i<count;i++){const pos=[x,sign*(CORE+WALL+.015),z];pos[axis==='x'?0:2]+=-length/2+(i+.5)*length/count;box(parent,axis==='x'?[length/count-.025,.03,.162]:[.162,.03,length/count-.025],pos,side,tag);}
 }
 // Fixed exit docks are derived from GOALS on each physical face. Their
 // markings never change with progress and do not draw an inferred route.
 const entryMat=material('#4a8a71'),exitMat=material('#b7794d');
 function dockMark(parent,label,x,z,y,d,f){
  const c=document.createElement('canvas');c.width=c.height=256;const cc=c.getContext('2d');
  cc.fillStyle='#fff9e6';cc.font='bold 70px sans-serif';cc.textAlign='center';cc.textBaseline='middle';cc.fillText(label,128,73);
  // Canvas is rotated for each physical face, so map the canonical travel arrow
  // through that same transform. No tile/port coordinates are mirrored here.
  const [dx,dz]=DELTAS[d],vx=f?-dx:dx,vz=dz;
  cc.save();cc.translate(128,181);cc.rotate(Math.atan2(vz,vx));
  cc.lineWidth=12;cc.lineCap='round';cc.strokeStyle='#fff9e6';cc.beginPath();cc.moveTo(-34,0);cc.lineTo(34,0);cc.moveTo(13,-22);cc.lineTo(35,0);cc.lineTo(13,22);cc.stroke();cc.restore();
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;textures.push(tex);
  const mat=new T.MeshBasicMaterial({map:tex,transparent:true,side:T.DoubleSide,depthWrite:false});materials.push(mat);
  const mark=mesh(parent,new T.PlaneGeometry(.59,.59),mat,[x,y,z]);mark.rotation.x=f?Math.PI/2:-Math.PI/2;if(f)mark.rotation.z=Math.PI;mark.castShadow=false;
 }
 for(let f=0;f<2;f++){
  const sign=f?-1:1,goals=GOALS[f];
  // Cut the actual perimeter wall at each goal; retain the rest of all four sides.
  for(let d=0;d<4;d++){
   const [dx,dz]=DELTAS[d],axis=dx?'z':'x';
   const openings=Object.values(goals).filter(g=>g.direction===d).map(g=>center(g.cell)[dx?1:0]).sort((a,b)=>a-b);
   let at=-1.74;
   for(const q of [...openings,2.13]){
    const edge=q-.39;
    if(edge>at+.001){const mid=(at+edge)/2;masonry(boardRoot,edge-at,dx?dx*1.67:mid,dz?dz*1.67:mid,axis,f);}
    at=q+.39;
   }
  }
  for(const [key,g] of Object.entries(goals)){
   const [cx,cz]=center(g.cell),[dx,dz]=DELTAS[g.direction],height=g.level?HIGH:LOW;
   const x=cx+dx*.84,z=cz+dz*.84;
   box(boardRoot,dx?[.70,height,.76]:[.76,height,.70],[x,sign*(CORE+height/2),z],key==='entry'?entryMat:exitMat);
   dockMark(boardRoot,key==='entry'?'IN':'OUT',x,z,sign*(CORE+height+.002),key==='entry'?(g.direction+2)%4:g.direction,f);
  }
  for(const [label,x,z] of [['N',0,-1.67],['S',0,1.67],['E',1.67,0],['W',-1.67,0]])textMark(boardRoot,label,[x,sign*(CORE+WALL+.032),z],.13,Boolean(f));
  textMark(boardRoot,f?'B':'A',[1.45,sign*(CORE+WALL+.033),-1.67],.14,Boolean(f));
 }
 for(const id of Object.keys(SHAPES)){
  const g=groups[id]=new T.Group();g.userData.tile=id;boardRoot.add(g);
  slab(g,-CORE,CORE,side,id);
  for(let f=0;f<2;f++){
   const s=shape(id,f),sign=f?-1:1,[lx,,lz]=landing(id,f),holes=[];
   if(s.kind!=='high')holes.push([lx,lz,.039]);
   slab(g,f?-(CORE+LOW):CORE,f?-CORE:CORE+LOW,f?backFloor:floor,id,holes);
   if(s.kind==='high')slab(g,f?-(CORE+HIGH):CORE+LOW,f?-(CORE+LOW):CORE+HIGH,f?backUpper:upper,id,holes);
   if(s.kind==='stairs'){
    const [dx,dz]=DELTAS[s.ports.indexOf(1)];
    box(g,dx?[.19,HIGH-LOW,.98]:[.98,HIGH-LOW,.19],[dx*.395,sign*(CORE+(HIGH+LOW)/2),dz*.395],f?backUpper:upper,id);
    for(let k=0;k<4;k++){const h=LOW+(HIGH-LOW)*(4-k)/4,q=.24-k*.12;box(g,dx?[.12,h-LOW,.98]:[.98,h-LOW,.12],[dx*q,sign*(CORE+(h+LOW)/2),dz*q],f?backUpper:upper,id);}
   }
   for(let d=0;d<4;d++)if(s.ports[d]===null){const [dx,dz]=DELTAS[d];masonry(g,.98,dx*.415,dz*.415,dx?'z':'x',f,id);}
   if(s.kind!=='high'){
    // Low landings receive each explorer's foot pin during parking.
    cylinder(g,.037,.004,[lx,sign*(CORE+.002),lz],ink,id);
    const ring=mesh(g,new T.TorusGeometry(.047,.004,6,32),side,[lx,sign*(CORE+LOW+.0005),lz],id);ring.rotation.x=Math.PI/2;
   }
   const d=s.ports.findIndex(p=>p===null),[dx,dz]=DELTAS[d];textMark(g,s.symbol,[dx*.415,sign*(CORE+WALL+.032),dz*.415],.14,Boolean(f),id);
  }
 }
 // Two physical representations share one authoritative cell. They are
 // kinematically synchronized by the public action, with no connecting rod.
 const pawnMat=material('#5e9f31'),bootMat=material('#416529'),explorers=[],pins=[];
 for(let f=0;f<2;f++){
  const explorer=new T.Group(),body=new T.Group();boardRoot.add(explorer);explorer.add(body);body.position.y=-PAWN_CENTER;explorer.rotation.z=f*Math.PI;
  cylinder(body,.057,.025,[0,.018,0],bootMat);cylinder(body,.055,.13,[0,.087,0],pawnMat);sphere(body,.061,[0,.190,0],pawnMat);cylinder(body,.095,.018,[0,.244,0],pawnMat);cylinder(body,.060,.025,[0,.264,0],pawnMat);
  const pin=cylinder(body,.022,.025,[0,-.0125,0],metal);
  for(const x of [-.022,.022])sphere(body,.007,[x,.197,.054],ink);
  explorers.push(explorer);pins.push(pin);
 }
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 // A conservative smooth height over the actual four treads. Each rise is
 // completed before the front of the foot reaches the next vertical riser.
 // In reverse, descent starts only after the foot has cleared that riser.
 function supportedHeight(id,f,x,z){
  const s=shape(id,f);if(s.kind==='high')return HIGH;if(s.kind==='low')return LOW;
  const [dx,dz]=DELTAS[s.ports.indexOf(1)],q=x*dx+z*dz;
  let h=LOW;
  for(const edge of [-.18,-.06,.06,.18])h+=(HIGH-LOW)/4*clamp((q-(edge-.057-.03))/.03,0,1);
  return h;
 }
 function walkPose(f,progress){
  const sign=f?-1:1,start=node(board,motion.from,f),end=node(board,motion.to,f),[cx,cz]=center(motion.from),[dx,dz]=DELTAS[motion.direction],boundary=[cx+dx*.5,cz+dz*.5];
  let x,z,h,segment;
  if(progress<.08){
   x=start[0];z=start[2];h=Math.abs(start[1])-CORE+.022*progress/.08;segment='lift';
  }else if(progress<=.5){
   const u=(progress-.08)/.42;x=start[0]+(boundary[0]-start[0])*u;z=start[2]+(boundary[1]-start[2])*u;
   h=supportedHeight(board[motion.from],f,x-cx,z-cz)+.022;segment='source';
  }else if(progress<.92){
   const u=(progress-.5)/.42;x=boundary[0]+(end[0]-boundary[0])*u;z=boundary[1]+(end[2]-boundary[1])*u;
   if(motion.to<0)h=GOALS[f].exit.level?HIGH:LOW;
   else{const [tx,tz]=center(motion.to);h=supportedHeight(board[motion.to],f,x-tx,z-tz);}
   h+=.022;segment='destination';
  }else{
   x=end[0];z=end[2];h=Math.abs(end[1])-CORE+.022*(1-progress)/.08;segment='lower';
  }
  return {position:[x,sign*(CORE+h+PAWN_CENTER),z],foot:[x,sign*(CORE+h),z],segment,pinExtended:false};
 }
 function facePose(f){
  if(motion?.kind==='walk')return walkPose(f,Math.min(1,motion.elapsed/motion.duration));
  const p=node(board,pawn,f),sign=f?-1:1;
  return {position:[p[0],p[1]+sign*PAWN_CENTER,p[2]],foot:p,segment:'parked',pinExtended:pawn>=0&&shape(board[pawn],f).kind!=='high'};
 }
 function updateCamera(){const az=rad(view.horizontal),el=rad(view.vertical),target=new T.Vector3(0,PIVOT_Y+.12,0);camera.position.set(target.x+view.distance*Math.cos(el)*Math.sin(az),target.y+view.distance*Math.sin(el),target.z+view.distance*Math.cos(el)*Math.cos(az));camera.lookAt(target);camera.updateProjectionMatrix();camera.updateMatrixWorld(true);}
 function render(){
  for(let cell=0;cell<9;cell++){const id=board[cell];if(id!=='.'){const [x,z]=center(cell);groups[id].position.set(x,0,z);}}
  let angle=shownFace*Math.PI;
  if(motion){
   const f=Math.min(1,motion.elapsed/motion.duration),smooth=f*f*(3-2*f);
   if(motion.kind==='slide'){const [a,b]=motion.points;groups[motion.tile].position.set(a[0]+(b[0]-a[0])*smooth,0,a[1]+(b[1]-a[1])*smooth);}
   else if(motion.kind==='flip')angle=motion.from*Math.PI+(motion.to-motion.from)*Math.PI*smooth;
  }
  boardRoot.rotation.z=angle;
  for(let f=0;f<2;f++){
   const pose=facePose(f);explorers[f].position.set(...pose.position);
   pins[f].scale.y=pose.pinExtended?1:.12;pins[f].position.y=pose.pinExtended?-.0125:.002;
  }
  updateCamera();scene.updateMatrixWorld(true);renderer.render(scene,camera);
 }
 function hit(x,y){
  if(!Number.isFinite(x)||!Number.isFinite(y))return null;
  ray.setFromCamera(new T.Vector2(x*2-1,1-y*2),camera);
  for(const h of ray.intersectObjects(scene.children,true)){if(h.object.userData.tile)return h.object.userData.tile;if(h.object.material?.transparent)continue;return null;}return null;
 }
 function projectedTile(id){
  const g=groups[id];
  for(const f of [shownFace,1-shownFace])for(const h of [WALL+.04,HIGH+.02,LOW+.02])for(const x of [0,-.415,.415,-.25,.25])for(const z of [0,-.415,.415,-.25,.25]){
   const p=g.localToWorld(new T.Vector3(x,(f?-1:1)*(CORE+h),z)).project(camera),point={x:(p.x+1)/2,y:(1-p.y)/2};if(point.x>=0&&point.x<=1&&point.y>=0&&point.y<=1&&hit(point.x,point.y)===id)return point;
  }return null;
 }
 function submit(a){
  if(motion)return {accepted:false,error:'A movement is still in progress'};
  if(a.action==='look'){view.horizontal+=(a.horizontal??0);view.vertical=Math.max(8,Math.min(85,view.vertical+(a.vertical??0)));view.distance=Math.max(4.2,Math.min(12,view.distance-(a.zoom??0)));render();return {accepted:true};}
  if(a.action==='front'){view=defaultView();render();return {accepted:true};}
  if(a.action==='wait'){motion={kind:'wait',elapsed:0,duration:a.duration??.1};return {accepted:true};}
  if(a.action==='flip'){motion={kind:'flip',from:shownFace,to:1-shownFace,elapsed:0,duration:1.5};return {accepted:true};}
  if(phase!=='active')return {accepted:false,error:'Both explorers have left the maze'};
  if(a.action==='slide'){
   const id=hit(a.x,a.y);if(!id)return {accepted:false,error:'No tile at that image point'};
   const from=board.indexOf(id),to=board.indexOf('.');
   if(from===pawn)return {accepted:false,error:'The explorers hold this physical tile on both faces'};
   if(!canSlide(board,pawn))return {accepted:false,error:'Both explorers must be parked in lower-floor sockets before sliding'};
   if(![0,1,2,3].some(d=>adjacent(from,d)===to))return {accepted:false,error:'This tile cannot slide into the empty square'};
   motion={kind:'slide',tile:id,from,to,points:[center(from),center(to)],elapsed:0,duration:.6};return {accepted:true};
  }
  if(a.action==='walk'){
   const d=DIRECTIONS.indexOf(a.direction),next=walkTarget(board,pawn,d);
   if(next===null)return {accepted:false,error:'Both faces must have an open passage at matching heights; neither explorer moved'};
   // Atomic authorization: do not start either representation unless the same
   // destination is legal on both faces. Their boundary crossing is at t=.5.
   motion={kind:'walk',from:pawn,to:next,direction:d,elapsed:0,duration:1};return {accepted:true};
  }
  return {accepted:false,error:'Unknown action'};
 }
 render();
 return {submit,advance(dt){time+=dt;if(!motion)return;motion.elapsed+=dt;if(motion.elapsed+1e-9<motion.duration)return;
   if(motion.kind==='slide'){
    [board[motion.from],board[motion.to]]=[board[motion.to],board[motion.from]];
   }
   if(motion.kind==='walk'){pawn=motion.to;if(pawn<0)phase='success';}
   if(motion.kind==='flip')shownFace=motion.to;motion=null;
  },busy:()=>Boolean(motion),time:()=>time,status:()=>({phase,termination:phase==='success'?'success':null}),observe:()=>({feedback:{},text:null}),render,
  snapshot(){render();return {seed,time,phase,board:board.slice(),pawn,shownFace,view:{...view},motion:motion?structuredClone(motion):null,boardAngle:boardRoot.rotation.z,pawnPoses:[0,1].map(f=>{const p=facePose(f);return {face:f,cell:pawn,localPosition:p.position,footLocalPosition:p.foot,worldPosition:explorers[f].getWorldPosition(new T.Vector3()).toArray(),normal:[0,f?-1:1,0],pinExtended:p.pinExtended,segment:p.segment};}),tilePixels:Object.fromEntries(Object.keys(SHAPES).map(id=>[id,projectedTile(id)]))};},
  controls:{hint:'两面绿色探险者共享同一格子和方向，各沿本面楼梯走；任意一面道路不通，两者都不动。两面均停在低层小窝时才能滑块，脚下实体始终锁住。让两者一起从 OUT 离开。翻面只改变观察；东西在背面镜像。右键拖动转视角，滚轮缩放。',buttons:[...DIRECTIONS.map((direction,i)=>({label:['北 N ↑','东 E →（背面向左）','南 S ↓','西 W ←（背面向右）'][i],action:{action:'walk',direction}})),{label:'翻看另一面',action:{action:'flip'}},{label:'抬高视角',action:{action:'look',vertical:25}},{label:'绕看左侧',action:{action:'look',horizontal:-60}},{label:'绕看右侧',action:{action:'look',horizontal:60}},{label:'初始相机',action:{action:'front'}}]},
  gesture(a){if(a.type==='pick'&&hit(a.x,a.y))return {action:'slide',x:a.x,y:a.y};if(a.type==='orbit')return {action:'look',horizontal:-a.dx*180,vertical:a.dy*100};if(a.type==='zoom')return {action:'look',zoom:-a.delta*.003};return null;},
  destroy(){for(const g of geometries)g.dispose();for(const m of materials)m.dispose();for(const t of textures)t.dispose();renderer.dispose();}
 };
}};
