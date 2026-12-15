import * as T from 'three';
export function visual(canvas,physics){
 const renderer=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});renderer.setSize(960,720,false);renderer.setPixelRatio(1);renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.setClearColor('#ede7dd');renderer.toneMapping=T.ACESFilmicToneMapping;
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(42,960/720,.01,100),groups=new Map(),meshes=[];
 scene.add(new T.HemisphereLight('#ffffff','#948473',2.1));const light=new T.DirectionalLight('#fff4df',3);light.position.set(4,7,5);light.castShadow=true;light.shadow.mapSize.set(2048,2048);Object.assign(light.shadow.camera,{left:-4,right:4,top:5,bottom:-4,near:.1,far:20});light.shadow.bias=-.0002;scene.add(light);
 for(const o of physics.objects.values()){
  const group=new T.Group();scene.add(group);groups.set(o.id,group);
  for(const s of o.shapes){let geometry;if(s.type==='box')geometry=new T.BoxGeometry(s.half.x*2,s.half.y*2,s.half.z*2);else if(s.type==='cylinder')geometry=new T.CylinderGeometry(s.radius,s.radius,s.half*2,48);else if(s.type==='capsule')geometry=new T.CapsuleGeometry(s.radius,s.half*2,6,10);else continue;
   const material=new T.MeshStandardMaterial({color:s.color,roughness:o.id==='ring'?.25:.7,metalness:o.id==='ring'?.65:0});const mesh=new T.Mesh(geometry,material);mesh.position.copy(s.at);if(s.rotation)mesh.quaternion.copy(s.rotation);mesh.castShadow=o.id!=='floor';mesh.receiveShadow=true;mesh.userData.id=o.id;group.add(mesh);meshes.push(mesh);
  }
 }
 let azimuth=12,elevation=22,distance=7.8;const focus=new T.Vector3(0,1.3,0);
 function sync(){for(const [id,g]of groups){const o=physics.objects.get(id);g.position.copy(o.body.translation());g.quaternion.copy(o.body.rotation());}scene.updateMatrixWorld(true);}
 function place(){const a=azimuth*Math.PI/180,e=elevation*Math.PI/180;camera.position.set(Math.sin(a)*Math.cos(e)*distance,Math.sin(e)*distance,Math.cos(a)*Math.cos(e)*distance).add(focus);camera.lookAt(focus);camera.updateMatrixWorld(true);}
 function look(h=0,v=0,z=0){azimuth+=h;elevation=Math.max(-10,Math.min(80,elevation+v));distance=Math.max(4,Math.min(12,distance+z));place();}
 const ray=new T.Raycaster();function hit(x,y){sync();ray.setFromCamera(new T.Vector2(x*2-1,1-y*2),camera);const p=ray.intersectObjects(meshes,false)[0];return p?{id:p.object.userData.id,point:p.point}:null;}
 function render(){sync();renderer.render(scene,camera);}
 function targets(){sync();const out={};for(const [id,g]of groups){const p=g.position.clone().project(camera);const x=(p.x+1)/2,y=(1-p.y)/2;out[id]={x,y,visible:hit(x,y)?.id===id,pick:null};}
  // Private diagnostics: a ring's projected center can be an empty hole.
  for(const mesh of meshes){const id=mesh.userData.id;if(out[id].pick)continue;const p=mesh.getWorldPosition(new T.Vector3()).project(camera),x=(p.x+1)/2,y=(1-p.y)/2;if(x>=0&&x<=1&&y>=0&&y<=1&&hit(x,y)?.id===id)out[id].pick={x,y};}
  return out;}
 function destroy(){for(const m of meshes){m.geometry.dispose();m.material.dispose();}renderer.dispose();}
 place();return{render,look,hit,targets,destroy,cameraState:()=>({azimuth,elevation,distance})};
}
