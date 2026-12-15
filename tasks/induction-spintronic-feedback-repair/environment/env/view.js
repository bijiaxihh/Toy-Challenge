import * as T from './vendor/three.module.js';
import{HEIGHTS,length,center,sample}from'./geometry.js';
export function createView(canvas,sim){
const W=1320,H=920,S=.352,levels=HEIGHTS,parts=sim.parts;
const renderer=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});renderer.setSize(W,H,false);renderer.setPixelRatio(1);renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;
const scene=new T.Scene();scene.background=new T.Color('#e9e5dc');scene.add(new T.HemisphereLight('#fff9e8','#798b8a',2.1));const sun=new T.DirectionalLight('#fff5df',2.5);sun.position.set(-400,850,250);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-650,right:650,top:650,bottom:-650,near:1,far:1800});sun.shadow.normalBias=.6;scene.add(sun);
const materials=new Map(),objects=[],rotors={},shaftMeshes=[],buttons=[],needles=[];let windingHandle=null;
function mat(c){if(!materials.has(c))materials.set(c,new T.MeshStandardMaterial({color:c,roughness:.6,metalness:.07}));return materials.get(c);}
function mesh(g,c,pos,parent=scene,owner=null){const m=new T.Mesh(g,mat(c));m.position.set(...pos);m.castShadow=true;m.receiveShadow=true;if(owner!==null)m.userData.owner=owner;parent.add(m);objects.push(m);return m;}
function cyl(r,h,p,c,owner=null,n=48){return mesh(new T.CylinderGeometry(r,r,h,n),c,p,scene,owner);}
function box(s,p,c,owner=null,parent=scene){return mesh(new T.BoxGeometry(...s),c,p,parent,owner);}
function gear(r,owner,y,c){const teeth=Math.round(r*1.2),shape=new T.Shape();for(let i=0;i<teeth*4;i++){const a=i*Math.PI*2/(teeth*4),rr=r+(i%4===1||i%4===2?.6:-1.7);i?shape.lineTo(rr*Math.cos(a),rr*Math.sin(a)):shape.moveTo(rr*Math.cos(a),rr*Math.sin(a));}shape.closePath();const g=new T.ExtrudeGeometry(shape,{depth:4,bevelEnabled:false});g.rotateX(Math.PI/2);g.translate(0,2,0);const p=rotors[owner];const m=mesh(g,c,[p.x,y,p.z],scene,owner);m.userData.port={part:owner,level:levels.indexOf(y)};shaftMeshes.push(m);return m;}
box([1100,12,900],[-100,-9,0],'#a89578');
// Joined native tiles below the parts.
for(let u=-5;u<=3;u++)for(let v=-3;v<=3;v++){const x=u*310*S,z=(2*v-u)*310/Math.sqrt(3)*S;if(x < -505||x>280||z < -285||z>250)continue;cyl(184.352*S,5,[x,2.5,z],'#c5b781',null,6);}
for(const c of Object.values(parts)){const{x,z,id}=c;rotors[id]={x,z};cyl(14,7,[x,8,z],'#9c8a5b',id,6);cyl(4,65,[x,43,z],'#9b8c64',id);if(c.kind==='transistor'){
    gear(c.radii[0],id,levels[0],'#77786e');cyl(19,5,[x,38,z],'#a08d5d',id);for(let j=0;j<3;j++){const a=j*Math.PI*2/3;const p=[x+19*Math.cos(a),44,z+19*Math.sin(a)];box([9,6,13],p,'#9f9069',id);cyl(4,5,[x+10*Math.cos(a),51,z+10*Math.sin(a)],'#b5a778',id);}gear(c.radii[2],id,levels[2],'#a93e79');cyl(10,5,[x,70,z],'#a93e79',id);cyl(4,3,[x,74,z],'#7a7c72',id);box([3,4,10],[x,65,z+25],'#9e8c5c',id);
  }else{
    const color=c.kind==='junction'?'#3379a9':c.kind==='button'?'#ba4547':c.kind==='motor'?'#a99b70':'#999c91';
    for(let l=0;l<3;l++)if(c.radii[l])gear(c.radii[l],id,levels[l],color);
    cyl(7,4,[x,72,z],'#958b69',id);
    if(c.kind==='button'){cyl(13,5,[x,76,z],'#ae9b69',id);const btn=cyl(7,12,[x,82,z],'#bf444a',id);btn.userData.button=id;buttons.push(btn);}
    if(c.kind==='capacitor'){
      // Native capacitor readout: a rotating signed dial and two stopped hands.
      // The angular motion comes from the capacitor shaft, never the scorer.
      cyl(22,4,[x,78,z],'#417d82',id);const cn=document.createElement('canvas');cn.width=cn.height=512;const ctx=cn.getContext('2d');ctx.fillStyle='#f6f3e7';ctx.fillRect(0,0,512,512);ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#263332';for(let k=0;k<=9;k++)for(const sign of [1,-1]){const a=-sign*k*.5-Math.PI/2,r=sign===1?197:139;ctx.font=sign===1?'bold 47px Georgia':'bold 34px Georgia';ctx.fillText(String(sign*k),256+r*Math.cos(a),256+r*Math.sin(a));}ctx.font='20px Georgia';ctx.fillText('Spin Volt Meter',256,250);
      const face=new T.Mesh(new T.CircleGeometry(21,64),new T.MeshBasicMaterial({map:new T.CanvasTexture(cn),toneMapped:false}));face.rotation.x=-Math.PI/2;face.userData.owner=id;const faceGroup=new T.Group();faceGroup.position.set(x,80.5,z);faceGroup.add(face);scene.add(faceGroup);objects.push(face);const short=new T.Group(),long=new T.Group();for(const n of [short,long]){n.position.set(x,82,z);scene.add(n);}box([1.3,1,13],[0,0,-5.5],'#252d2a',id,short);box([1.6,1,19],[0,.3,-8],'#252d2a',id,long);cyl(2.5,2,[x,83,z],'#7f795c',id);needles.push({short,long,faceGroup});
    }
    if(c.kind==='motor'){box([49,7,67],[x,12,z+17],'#a39361',id);cyl(19,6,[x,25,z+32],'#807650',id);box([6,4,38],[x,40,z+48],'#a38a58',id);windingHandle=cyl(6,14,[x,47,z+64],'#89583a',id);windingHandle.userData.restZ=z+64;}
  }
}

 const camera=new T.PerspectiveCamera(39,W/H,1,3500);let target=new T.Vector3(-115,35,-5),az=10,el=24,dist=1180;
 const chainMeshes=[],linkGeom=new T.BoxGeometry(4.4,3.4,3.1),dummy=new T.Object3D();
 for(const c of sim.loops){const m=new T.InstancedMesh(linkGeom,mat('#303637'),c.path.length);m.castShadow=true;m.userData.chain=c.id;scene.add(m);objects.push(m);chainMeshes.push(m);}
 // A modest hand model marks the one currently held chain/shaft.
 const hand=new T.Group();scene.add(hand);const palm=mesh(new T.SphereGeometry(8,16,10),'#d0a37d',[0,0,0],hand);palm.scale.set(1,.55,1.4);for(const dx of[-3,3])mesh(new T.CapsuleGeometry(2,8,4,8),'#d0a37d',[dx,-5,0],hand);hand.visible=false;
 const ray=new T.Raycaster();
 function cameraUpdate(){const a=az*Math.PI/180,b=el*Math.PI/180;camera.position.set(target.x+dist*Math.cos(b)*Math.sin(a),target.y+dist*Math.sin(b),target.z+dist*Math.cos(b)*Math.cos(a));camera.lookAt(target);camera.updateMatrixWorld();}
 cameraUpdate();
 function hit(x,y){ray.setFromCamera(new T.Vector2(x*2-1,1-y*2),camera);return ray.intersectObjects(objects.filter(o=>{for(let p=o;p;p=p.parent)if(!p.visible)return false;return true;}),false)[0]??null;}
 function plane(x,y,height=4){ray.setFromCamera(new T.Vector2(x*2-1,1-y*2),camera);const p=new T.Vector3();return ray.ray.intersectPlane(new T.Plane(new T.Vector3(0,1,0),-height),p)?{x:p.x,y:p.y,z:p.z}:null;}
 function port(x,y,level){const h=hit(x,y);if(!h)return null;const p=h.object.userData.port;if(p&&(level===undefined||p.level===level))return{...p};
  const owner=h.object.userData.owner;if(owner!==undefined&&level===2&&parts[owner].radii[level])return{part:owner,level};return null;}
 function render(s){if(windingHandle)windingHandle.position.z=windingHandle.userData.restZ+s.windPull;for(const m of shaftMeshes){const p=m.userData.port,i=sim.physics.ports[p.part+':'+p.level];m.rotation.y=-s.theta[i];}for(const b of buttons)b.position.y=82-(s.freeSwitch[b.userData.button]?5:0);for(const n of needles){const a=-s.theta[sim.physics.cap];n.faceGroup.rotation.y=a;n.short.rotation.y=a<0?a:0;n.long.rotation.y=a>0?a:0;}
  for(const c of s.loops){const m=chainMeshes[c.id],count=c.path.length,total=length(c.path),step=total/count,offset=c.contacts.length?c.offset:0;for(let i=0;i<count;i++){let u=((i+offset/step)%count+count)%count,j=Math.floor(u),f=u-j,a=c.path[j],b=c.path[(j+1)%count];dummy.position.set(a.x+(b.x-a.x)*f,a.y+(b.y-a.y)*f,a.z+(b.z-a.z)*f);dummy.rotation.set(0,-Math.atan2(b.z-a.z,b.x-a.x),0);dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix);}m.instanceMatrix.needsUpdate=true;m.computeBoundingSphere();}
  hand.visible=!!s.hand;if(s.hand?.type==='chain'){const p=center(s.loops[s.hand.id].path);hand.position.set(p.x,p.y+10,p.z);}else if(s.hand?.type==='shaft'){const i=s.hand.shaft,entry=Object.entries(sim.physics.ports).find(([,v])=>v===i);if(entry){const[p,l]=entry[0].split(':').map(Number);hand.position.set(parts[p].x,levels[l]+15,parts[p].z);}}
  scene.updateMatrixWorld();renderer.render(scene,camera);
 }
 function projectPoint(p){const q=new T.Vector3(p.x,p.y,p.z).project(camera);return{x:(q.x+1)/2,y:(1-q.y)/2};}
 return{render,hit:(x,y)=>{const h=hit(x,y);return h?{chain:h.object.userData.chain,port:h.object.userData.port,button:h.object.userData.button,owner:h.object.userData.owner}:null;},port,plane,
 look(a){if(a.x!==undefined){const h=hit(a.x,a.y);if(h)target.copy(h.point);}az+=a.horizontal??0;el=Math.max(8,Math.min(86,el+(a.vertical??0)));dist=Math.max(400,Math.min(2000,dist+(a.zoom??0)));cameraUpdate();},
 front(){target.set(-115,35,-5);az=10;el=24;dist=1180;cameraUpdate();},
 snapshot(){render(sim.snapshot());return{camera:{az,el,dist,target:target.toArray()},projection:{parts:Object.fromEntries(Object.values(parts).map(p=>[p.id,[0,1,2].map(l=>projectPoint({x:p.x,y:levels[l]+3,z:p.z}))])),table:[-400,-140,170].map(x=>projectPoint({x,y:4,z:270})),loops:sim.loops.map(c=>({id:c.id,center:projectPoint(center(c.path)),points:c.path.filter((_,i)=>i%3===0).map(p=>{const q=projectPoint(p);return{...q,visible:hit(q.x,q.y)?.object.userData.chain===c.id};})}))}};},
 projectPoint,dispose(){renderer.dispose();}};
}
