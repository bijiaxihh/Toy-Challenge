import * as T from './vendor/three.module.js';
import {BASE_PARTS,BODY_PARTS,JAW_PARTS,FROG_PARTS,FROG_COLORS,ARM_COLORS,meshData,cheekPartsAt,liftPartsAt} from './geometry.js';
import {L,HAND_PARTS,launchPose} from './launcher.js';
export function createView(canvas){
 const renderer=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});renderer.setSize(1120,800,false);renderer.setPixelRatio(1);renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.92;
 const scene=new T.Scene();scene.background=new T.Color('#eae6dc');scene.add(new T.HemisphereLight('#fff7e8','#81958c',2.3));
 const sun=new T.DirectionalLight('#fff',3.1);sun.position.set(-4,10,7);sun.castShadow=true;sun.shadow.mapSize.set(1536,1536);sun.shadow.normalBias=.008;Object.assign(sun.shadow.camera,{left:-5,right:5,top:5,bottom:-5,near:.1,far:30});scene.add(sun);
 const camera=new T.PerspectiveCamera(40,1120/800,.1,60);camera.position.set(-6.5,7,8.5);camera.lookAt(0,.8,0);
 const geometries=new Set(),materials=new Map();
 function material(color){if(!materials.has(color))materials.set(color,new T.MeshStandardMaterial({color,roughness:.4,metalness:0}));return materials.get(color);}
 function mesh(g,color,parent=scene){geometries.add(g);const m=new T.Mesh(g,material(color));m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;}
 function box(size,p,color,parent=scene){const m=mesh(new T.BoxGeometry(...size),color,parent);m.position.set(...p);return m;}
 function cylinder(r,h,p,color,parent=scene){const m=mesh(new T.CylinderGeometry(r,r,h,64),color,parent);m.position.set(...p);return m;}
 function solid(p,parent,color=p.color){let g;if(p.shape==='box')g=new T.BoxGeometry(...p.size);else if(p.shape==='cylinder')g=new T.CylinderGeometry(p.radius,p.radius,p.height,64);else{const d=meshData(p);g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(d.positions,3));g.setIndex(d.indices);g.computeVertexNormals();
   // The lower jaw is one continuous shell. Hidden sector-end faces must not
   // make its shared outer surface look like separate corrugated blocks.
   if(p.id.startsWith('rim-')){
    const n=d.positions.length/6,normals=[];
    for(let i=0;i<2*n;i++){
     const j=i%n,prev=(j+n-1)%n,next=(j+1)%n,z=d.positions[j*3+2],y=d.positions[j*3+1];
     const az=z-d.positions[prev*3+2],ay=y-d.positions[prev*3+1],bz=d.positions[next*3+2]-z,by=d.positions[next*3+1]-y;
     const al=Math.hypot(az,ay),bl=Math.hypot(bz,by),nr=ay/al+by/bl,ny=-az/al-bz/bl;
     const theta=Math.atan2(d.positions[i*3],Math.hypot(p.position.x,p.position.z)+z),length=Math.hypot(nr,ny);
     normals.push(nr*Math.sin(theta)/length,ny/length,nr*Math.cos(theta)/length);
    }
    g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
   }
  }const m=mesh(g,color,parent);m.position.set(p.position.x,p.position.y,p.position.z);m.rotation.y=p.yaw??0;return m;}
 box([8,.2,8],[0,-.2,0],'#c6ae88');
 for(const p of BASE_PARTS)solid(p,scene);
 const liftSleeves=liftPartsAt(0).map(p=>solid(p,scene));
 const body=new T.Group(),jaw=new T.Group();scene.add(body,jaw);for(const p of BODY_PARTS)solid(p,body);for(const p of JAW_PARTS)solid(p,jaw);
 const cheeks=cheekPartsAt(0).map(p=>solid(p,body));
 const arms=[],paddles=[];
 for(let i=0;i<4;i++){
  const arm=new T.Group();arm.rotation.y=i*Math.PI/2;scene.add(arm);arms.push(arm);
  box([.8,.25,2.9],[0,.125,2.5],'#f5a323',arm);cylinder(.52,.25,[0,.125,3.4],'#f5a323',arm);
  for(const side of[-1,1])box([.12,.80,.25],[side*.4,.65,3.2],'#f7b037',arm);
  const paddle=new T.Group();scene.add(paddle);paddles.push(paddle);
  for(const part of HAND_PARTS)solid(part,paddle,ARM_COLORS[i]);
 }
 const flies=FROG_COLORS.map(color=>{const g=new T.Group();scene.add(g);for(const p of FROG_PARTS)solid(p,g,color);return g;});
 const hand=new T.Group();scene.add(hand);box([.33,.16,.45],[0,.2,0],'#e8b78e',hand);for(const x of [-.2,.2])box([.08,.35,.23],[x,.05,0],'#e8b78e',hand);hand.visible=false;
 return{render(s){body.position.y=s.lift;body.rotation.y=s.yaw;jaw.position.set(s.jawPosition.x,s.jawPosition.y,s.jawPosition.z);jaw.quaternion.set(s.jawRotation.x,s.jawRotation.y,s.jawRotation.z,s.jawRotation.w);
  for(const [i,p]of liftPartsAt(s.lift).entries())liftSleeves[i].position.set(p.position.x,p.position.y,p.position.z);
  for(const [i,p]of cheekPartsAt(s.jawAngle).entries()){const m=cheeks[i];m.position.set(p.position.x,p.position.y,p.position.z);m.geometry.attributes.position.array.set(p.mesh.positions);m.geometry.attributes.position.needsUpdate=true;m.geometry.computeVertexNormals();m.geometry.computeBoundingSphere();}
  for(let i=0;i<flies.length;i++){const f=s.frogs[i],m=flies[i];m.position.set(f.position.x,f.position.y,f.position.z);m.quaternion.set(f.rotation.x,f.rotation.y,f.rotation.z,f.rotation.w);const hand=s.launchers[i];paddles[i].position.set(hand.position.x,hand.position.y,hand.position.z);paddles[i].quaternion.set(hand.rotation.x,hand.rotation.y,hand.rotation.z,hand.rotation.w);}
  const held=s.frogs.find(f=>f.retrieving);hand.visible=!!held;if(held)hand.position.set(held.position.x,held.position.y,held.position.z);
  renderer.render(scene,camera);},destroy(){for(const g of geometries)g.dispose();for(const m of materials.values())m.dispose();renderer.dispose();}};
}
