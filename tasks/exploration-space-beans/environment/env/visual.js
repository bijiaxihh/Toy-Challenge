import * as T from 'three';
import {A,R,HEIGHT,BEAD,COLORS,point} from './mechanism.js';

// A clipped, extruded panel. The same groove boundaries are used by every
// moving shell. No opaque painted-on tracks conceal beads or fake transfers.
function panel(x0,x1,y0,y1,field,depth=4,res=1.8){
 const v=[], tri=(a,b,c,z,flip=false)=>{const q=[a,b,c];if(flip)q.reverse();for(const p of q)v.push(p[0],p[1],z);};
 const nx=Math.ceil((x1-x0)/res),ny=Math.ceil((y1-y0)/res);
 function cut(ps){
  const out=[],edges=[];
  for(let i=0;i<3;i++){const a=ps[i],b=ps[(i+1)%3],fa=field(...a),fb=field(...b);
   if(fa>=0)out.push(a);
   if((fa>=0)!==(fb>=0)){const t=fa/(fa-fb),p=[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])];out.push(p);edges.push(p);}
  }
  for(let i=1;i<out.length-1;i++){tri(out[0],out[i],out[i+1],0);tri(out[0],out[i],out[i+1],-depth,true);}
  if(edges.length===2){const [a,b]=edges;v.push(a[0],a[1],0,b[0],b[1],0,b[0],b[1],-depth,a[0],a[1],0,b[0],b[1],-depth,a[0],a[1],-depth);}
 }
 for(let i=0;i<nx;i++)for(let j=0;j<ny;j++){
  const a=[x0+(x1-x0)*i/nx,y0+(y1-y0)*j/ny],b=[x0+(x1-x0)*(i+1)/nx,a[1]],c=[b[0],y0+(y1-y0)*(j+1)/ny],d=[a[0],c[1]];
  cut([a,b,c]);cut([a,c,d]);
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.computeVertexNormals();return g;
}
export function visual(canvas){
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,preserveDrawingBuffer:true});renderer.setSize(960,720,false);renderer.setPixelRatio(1);
 renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.28;
 const scene=new T.Scene();scene.background=new T.Color('#e8eeed');
 scene.add(new T.HemisphereLight('#ffffff','#7c8d99',2.3));
 for(const [p,intensity] of [[[130,250,180],3.1],[[-210,70,-160],2.3],[[80,-200,100],1.5]]){const l=new T.DirectionalLight('#ffffff',intensity);l.position.set(...p);scene.add(l);}
 const camera=new T.PerspectiveCamera(35,960/720,1,2000),toy=new T.Group();scene.add(toy);
 const objects=[],caps=[new T.Group(),new T.Group()],disks={0:new T.Group(),2:new T.Group()},beads=[],ray=new T.Raycaster();
 for(const g of [...caps,...Object.values(disks)])toy.add(g);
 const mat=color=>new T.MeshStandardMaterial({color,roughness:.32,metalness:.04,side:T.DoubleSide});
 const ivory=mat('#f4efdd'),shellM=[mat('#dc819f'),mat('#68b9b0')],dark=mat('#52575e'),trim=mat('#d4cebb'),rubber=mat('#868681');
 function mesh(parent,geo,material,key=null){const o=new T.Mesh(geo,material);o.userData.key=key;parent.add(o);objects.push(o);return o;}
 function frame(parent,f){const g=new T.Group(),b=f*Math.PI/2;
  const basis=new T.Matrix4().makeBasis(new T.Vector3(1,0,0),new T.Vector3(0,Math.sin(b),-Math.cos(b)),new T.Vector3(0,Math.cos(b),Math.sin(b)));
  g.quaternion.setFromRotationMatrix(basis);g.position.set(0,HEIGHT*Math.cos(b),HEIGHT*Math.sin(b));parent.add(g);return g;}
 const groove=(x,y)=>Math.min(...[-A,A].map(cx=>{const d=Math.hypot(x-cx,y);return Math.max(d-28.4,15.5-d);}));
 // The outer shell has a rounded capsule silhouette in each radial plane.
 const outline=(x,y)=>x<-A?55-Math.hypot(x+A,y):x>A?55-Math.hypot(x-A,y):55-Math.abs(y);
 const diskRadius=58.15,cutoutRadius=58.5;
 for(let f=0;f<4;f++){
  for(let side=0;side<2;side++){
   const g=frame(caps[side],f),x0=side?A+.3:-A-55,x1=side?A+55:-A-.3;
   mesh(g,panel(x0,x1,-55,55,(x,y)=>Math.min(outline(x,y),groove(x,y))),shellM[side],`end-${side}`);
   const backing=mesh(g,panel(x0,x1,-55,55,outline,2,3),dark,`end-${side}`);backing.position.z=-9;
  }
  const g=frame(toy,f),rotating=f===0||f===2;
  const fixed=(x,y)=>Math.min(groove(x,y),rotating?Math.hypot(x,y)-cutoutRadius:1e3);
  mesh(g,panel(-A+.3,A-.3,-55,55,fixed),ivory);
  const back=mesh(g,panel(-A+.3,A-.3,-55,55,()=>1,2,6),dark);back.position.z=-9;
  if(rotating){
   const rotor=frame(disks[f],f);
   mesh(rotor,panel(-diskRadius,diskRadius,-diskRadius,diskRadius,(x,y)=>Math.min(diskRadius-Math.hypot(x,y),groove(x,y))),ivory,`disk-${f}`);
   // Raised, tactile ribs are part of the turning disk, as in source photos.
   for(let i=-2;i<=2;i++){const rib=mesh(rotor,new T.CapsuleGeometry(1.5,16,4,8),trim,`disk-${f}`);rib.position.set(i*6,0,1);}
   const ring=mesh(rotor,new T.TorusGeometry(39,1,8,100,Math.PI*.84),trim,`disk-${f}`);ring.position.z=.4;ring.rotation.z=.25;
   const ring2=mesh(rotor,new T.TorusGeometry(39,1,8,100,Math.PI*.84),trim,`disk-${f}`);ring2.position.z=.4;ring2.rotation.z=Math.PI+.25;
  }else{
   // Moulded centre rib; no research overlays or diagnostic lights.
   for(const y of [-41,41]){const line=mesh(g,new T.BoxGeometry(95,1.2,1.2),trim);line.position.set(0,y,.2);}
  }
  // Visible screw heads are native-style passive fasteners, not controls.
  for(const x of [-54,54])for(const y of [-40,40]){
   const s=mesh(g,new T.CylinderGeometry(2,2,1.5,16),rubber);s.rotation.x=Math.PI/2;s.position.set(x,y,0);
  }
 }
 // End face domes close the housing; shallow domes stay behind bead grooves.
 for(let side=0;side<2;side++){
  const end=mesh(caps[side],new T.SphereGeometry(1,32,20),shellM[side],`end-${side}`);end.scale.set(18,35,35);end.position.x=(side?1:-1)*103;
 }
 const geom=new T.SphereGeometry(BEAD,24,16),materials=COLORS.map(mat);
 for(let id=0;id<80;id++){const b=mesh(toy,geom,materials[Math.floor(id/10)]);b.userData.bead=id;beads.push(b);}
 let yaw=0,pitch=27,distance=390,targetCache=null;
 function view(){targetCache=null;const y=yaw*Math.PI/180,p=pitch*Math.PI/180;camera.position.set(distance*Math.cos(p)*Math.sin(y),distance*Math.sin(p),distance*Math.cos(p)*Math.cos(y));camera.up.set(0,1,0);camera.lookAt(0,0,0);camera.updateMatrixWorld();}
 function moveView(h=0,v=0,z=0){yaw+=h;pitch=Math.max(-85,Math.min(85,pitch+v));distance=Math.max(275,Math.min(620,distance+z));view();}
 function front(){yaw=0;pitch=27;distance=390;view();}
 function rest(rings){targetCache=null;for(let s=0;s<2;s++)for(let f=0;f<4;f++)for(let i=0;i<10;i++){const b=beads[rings[s][f][i]];b.position.set(...point(s,f,i));b.userData.key=`ring-${s}-${f}`;}caps.forEach(g=>g.rotation.set(0,0,0));Object.values(disks).forEach(g=>g.rotation.set(0,0,0));}
 function hit(x,y){scene.updateMatrixWorld(true);ray.setFromCamera(new T.Vector2(x*2-1,1-y*2),camera);const hits=ray.intersectObjects(objects,false);return hits.length?hits[0].object.userData.key??null:null;}
 function project(p){const q=new T.Vector3(...p).project(camera);return {x:(q.x+1)/2,y:(1-q.y)/2};}
 function targets(rings){if(targetCache)return targetCache;const result={};
  function test(key,p){const q=project(p);if(q.x>0&&q.x<1&&q.y>0&&q.y<1&&hit(q.x,q.y)===key)result[key]=q;}
  for(let s=0;s<2;s++)for(let f=0;f<4;f++)for(let i=0;i<10;i++)if(!result[`ring-${s}-${f}`])test(`ring-${s}-${f}`,point(s,f,i));
  for(let s=0;s<2;s++)for(let f=0;f<4;f++)for(const v of [35,-35,18,-18])if(!result[`end-${s}`]){const b=f*Math.PI/2;test(`end-${s}`,[(s?1:-1)*98,HEIGHT*Math.cos(b)+v*Math.sin(b),HEIGHT*Math.sin(b)-v*Math.cos(b)]);}
  for(const f of [0,2]){const b=f*Math.PI/2;for(const x of [0,12,-12])test(`disk-${f}`,[x,(HEIGHT+2)*Math.cos(b),(HEIGHT+2)*Math.sin(b)]);}
  targetCache=result;return result;
 }
 front();
 return {T,renderer,scene,camera,beads,caps,disks,rest,hit,project,targets,moveView,front,
  cameraState:()=>({yaw,pitch,distance}),render:()=>renderer.render(scene,camera),
  destroy(){scene.traverse(o=>{o.geometry?.dispose();if(o.material)for(const m of [o.material].flat())m.dispose();});renderer.dispose();renderer.forceContextLoss();}};
}
