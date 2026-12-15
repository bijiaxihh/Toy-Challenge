// Task-owned rigid-body simulation. Public units: millimetres, degrees, seconds.
import * as THREE from 'three';
import RAPIER from './vendor/rapier.mjs';
import {convexAuditGeometry,transformedAuditGeometry,convexPenetration} from './collision-audit.js';
import {convexParts,polygonMoments} from './convex-parts.js';
import {IMAGE_WIDTH,IMAGE_HEIGHT,SCENE_HEIGHT} from './control-layout.js';
export {THREE, RAPIER};
export const mm = x => x / 1000, rad = x => x * Math.PI / 180;
export const vec = (x=0,y=0,z=0) => new THREE.Vector3(x,y,z);
export const q = (x=0,y=0,z=0) => new THREE.Quaternion().setFromEuler(new THREE.Euler(rad(x),rad(y),rad(z),'YXZ'));
export const position = o => vec().copy(o.body.translation()).multiplyScalar(1000/(o.physicsScale??1));
export const rotation = o => new THREE.Quaternion().copy(o.body.rotation());
export const localPoint = (o,p) => p.clone().multiplyScalar(.001*(o.physicsScale??1)).applyQuaternion(rotation(o)).add(vec().copy(o.body.translation())).multiplyScalar(1000/(o.physicsScale??1));
export const localOf = (o,p) => p.clone().sub(position(o)).applyQuaternion(rotation(o).invert());
export const axis = (o,v) => v.clone().applyQuaternion(rotation(o));
export const clamp = (v,a,b) => Math.max(a,Math.min(b,v));

export async function engine(canvas, config) {
  await RAPIER.init();
  // Render in metres; collision geometry may use larger numerical coordinates.
  // Scale all lengths, gravity, density, force and inertia together, keeping
  // the public millimetres, seconds, kilograms and Newton limits unchanged.
  const physicsScale=config.physicsScale??1, physical=x=>mm(x)*physicsScale;
  if(!Number.isFinite(physicsScale)||physicsScale<=0)throw Error('Invalid physics scale');
  let world = new RAPIER.World({x:0,y:-9.81*physicsScale,z:0});
  const physicsStep=config.physicsStep??1/240;
  world.timestep=physicsStep;
  world.integrationParameters.lengthUnit=.1*physicsScale;
  world.integrationParameters.normalizedAllowedLinearError=.0001;
  world.integrationParameters.normalizedPredictionDistance=.002;
  world.integrationParameters.numSolverIterations=config.solverIterations??12;
  world.integrationParameters.maxCcdSubsteps=4;
  if(config.contactFrequency!==undefined)world.integrationParameters.contact_natural_frequency=config.contactFrequency;
  const renderer = new THREE.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});
  renderer.setSize(IMAGE_WIDTH,IMAGE_HEIGHT,false); renderer.setPixelRatio(1);
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.1;
  const scene = new THREE.Scene(); scene.background=new THREE.Color('#f1ede6');
  scene.add(new THREE.HemisphereLight('#ffffff','#a49887',1.5));
  const light = new THREE.DirectionalLight('#ffffff',2.8); light.position.set(.35,.85,.5); light.castShadow=true;light.shadow.mapSize.set(2048,2048);Object.assign(light.shadow.camera,{left:-.6,right:.6,top:.7,bottom:-.6,near:.01,far:3});light.shadow.bias=-.00003;light.shadow.normalBias=.0001;scene.add(light);
  const camera = new THREE.PerspectiveCamera(42,IMAGE_WIDTH/IMAGE_HEIGHT,.001,10);
  const objects = new Map(), colliderOwners=new Map(), auditShapes=new Map(), hands={left:null,right:null}, materials=[], geometries=[], textures=[];
  const integrity={maxPenetrationMm:0,pair:null,time:0,limitMm:config.maxPenetrationMm??null};
  const initialView={horizontal:config.azimuth??20,vertical:config.elevation??48,distance:config.distance??600};
  let activeHand='right';
  let view={...initialView}, elapsed=0, remaining=0, physicsRemainder=0, physicsFault=null, motion=null, phase='active', termination=null, stable=0, contact=null;
  const state={world,scene,camera,renderer,objects,hands,config,stepHook:null,goal:()=>false,diagnostics:()=>({}),reference:null};
  function material(color){const m=new THREE.MeshStandardMaterial({color,roughness:.7});materials.push(m);return m;}
  function object(id, color, pos=[0,0,0], quat=q(), fixed=false) {
    const desc=(fixed?RAPIER.RigidBodyDesc.fixed():RAPIER.RigidBodyDesc.dynamic())
      .setTranslation(...pos.map(physical)).setRotation(quat);
    if(!fixed) desc.setLinearDamping(2).setAngularDamping(3).setCcdEnabled(true)
      .setSoftCcdPrediction(physical(config.softCcdPrediction??0)).setCanSleep(true);
    const body=world.createRigidBody(desc), group=new THREE.Group();scene.add(group);
    const o={id,body,group,colliders:[],color,material:material(color),fixed,physicsScale};
    objects.set(id,o);return o;
  }
  function attach(o,geometry,desc,pos=[0,0,0],quat=q(),color) {
    const m=new THREE.Mesh(geometry,color?material(color):o.material);m.castShadow=!o.fixed;m.receiveShadow=true;geometries.push(geometry);
    m.position.set(...pos.map(mm));m.quaternion.copy(quat);m.userData.piece=o.id;o.group.add(m);
    desc.setTranslation(...pos.map(physical)).setRotation(quat).setDensity((config.density??600)/physicsScale**3)
      .setFriction(config.friction??.5).setRestitution(.02);
    const collider=world.createCollider(desc,o.body);
    if(integrity.limitMm!==null)auditShapes.set(collider.handle,convexAuditGeometry(geometry,physicsScale));
    o.colliders.push(collider);colliderOwners.set(collider.handle,o);return m;
  }
  function box(o,size,pos=[0,0,0],quat=q(),color) {
    return attach(o,new THREE.BoxGeometry(...size.map(mm)),RAPIER.ColliderDesc.cuboid(...size.map(x=>physical(x)/2)),pos,quat,color);
  }
  function cylinder(o,radius,length,pos=[0,0,0],quat=q(),color) {
    // Static compound approximation: faceted cylinder side and analytic flat
    // end caps share one free rigid body. No orientation-dependent shape switch.
    // The 0.2 mm caps use the 64-gon inradius; inset is radius*(1-cos(pi/64)).
    const cap=.2, facets=64, r=radius*Math.cos(Math.PI/facets);
    const geometry=new THREE.CylinderGeometry(mm(radius),mm(radius),mm(length-2*cap),facets);
    const vertices=Float32Array.from(geometry.attributes.position.array,x=>x*physicsScale);
    const mesh=attach(o,geometry,RAPIER.ColliderDesc.convexHull(vertices),pos,quat,color);
    for(const sign of [-1,1]){
      const at=vec(0,sign*(length-cap)/2,0).applyQuaternion(quat).add(vec(...pos));
      attach(o,new THREE.CylinderGeometry(mm(r),mm(r),mm(cap),facets),RAPIER.ColliderDesc.cylinder(physical(cap)/2,physical(r)),at.toArray(),quat,color);
    }
    return mesh;
  }
  function capsule(o,radius,length,pos=[0,0,0],quat=q(),color) {
    return attach(o,new THREE.CapsuleGeometry(mm(radius),mm(length),8,24),
      RAPIER.ColliderDesc.capsule(physical(length)/2,physical(radius)),pos,quat,color);
  }
  function convex(o,points,faces,pos=[0,0,0],quat=q(),color) {
    const vertices=new Float32Array(points.flat().map(mm));
    let g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(vertices,3));
    g.setIndex(faces.flat());const indexed=g;g=g.toNonIndexed();indexed.dispose();g.computeVertexNormals();
    const physicalVertices=Float32Array.from(vertices,x=>x*physicsScale);
    // At millimetre numerical scale, rebuild convex topology so coplanar
    // render triangles are not treated as separate collision support faces.
    const desc=physicsScale>=1000?RAPIER.ColliderDesc.convexHull(physicalVertices):
      RAPIER.ColliderDesc.convexMesh(physicalVertices,Uint32Array.from(faces.flat()));
    if(!desc)throw Error('Invalid convex collision solid');
    return attach(o,g,desc,pos,quat,color);
  }
  function surface(o,points,faces){
    const indexed=new THREE.BufferGeometry();indexed.setAttribute('position',new THREE.Float32BufferAttribute(points.flat().map(mm),3));indexed.setIndex(faces.flat());const g=indexed.toNonIndexed();indexed.dispose();g.computeVertexNormals();geometries.push(g);const mesh=new THREE.Mesh(g,o.material);mesh.castShadow=true;mesh.receiveShadow=true;mesh.userData.piece=o.id;o.group.add(mesh);return mesh;
  }
  function extrusion(o,shape,depth,pos=[0,0,0],quat=q(),color) {
    const g=new THREE.ExtrudeGeometry(shape,{depth:mm(depth),bevelEnabled:false,curveSegments:32});
    const vertices=g.attributes.position.array;
    const indices=g.index?.array??Uint32Array.from({length:vertices.length/3},(_,i)=>i);
    // Fixed concave geometry only. Movable perforated parts use convex sectors.
    if(!o.fixed)throw Error('Concave extrusion requires a fixed body');
    return attach(o,g,RAPIER.ColliderDesc.trimesh(Float32Array.from(vertices,x=>x*physicsScale),indices),pos,quat,color);
  }
  function perforated(o,outline,holes,depth,pos=[0,0,0],quat=q(),color){
    const contour=outline.map(p=>new THREE.Vector2(...p));
    const cutouts=holes.map(({x,y,r,points})=>points?points.map(p=>new THREE.Vector2(...p)):Array.from({length:24},(_,i)=>new THREE.Vector2(x+r*Math.cos(-2*Math.PI*i/24),y+r*Math.sin(-2*Math.PI*i/24))));
    const triangles=THREE.ShapeUtils.triangulateShape(contour,cutouts),vertices=[...contour,...cutouts.flat()];
    for(const polygon of convexParts(triangles,vertices)){
      const n=polygon.length,points=[-depth/2,depth/2].flatMap(z=>polygon.map(i=>[vertices[i].x,vertices[i].y,z]));
      const faces=[];
      for(let i=1;i<n-1;i++)faces.push([0,i+1,i],[n,n+i,n+i+1]);
      for(let i=0;i<n;i++){const j=(i+1)%n;faces.push([i,j,j+n],[i,j+n,i+n]);}
      convex(o,points,faces,pos,quat,color).visible=false;
      // Use exact uniform polygon-prism mass moments, including off-diagonal XY;
      // changing the collision partition must not change physical mass/inertia.
      const {area,x,y,xx,yy,xy}=polygonMoments(polygon.map(i=>vertices[i].clone().multiplyScalar(.001)));
      const center=new THREE.Vector2(x,y),mass=area*mm(depth)*(config.density??600);
      const a=mass*(yy+mm(depth)**2/12),d=mass*(xx+mm(depth)**2/12),b=-mass*xy;
      const spread=Math.hypot((a-d)/2,b),angle=.5*Math.atan2(2*b,a-d);
      o.colliders.at(-1).setMassProperties(mass,vec(center.x,center.y,0).multiplyScalar(physicsScale),vec((a+d)/2+spread,(a+d)/2-spread,mass*(xx+yy)).multiplyScalar(physicsScale**2),q(0,0,angle*180/Math.PI));
    }
    o.body.recomputeMassPropertiesFromColliders();
    const shape=new THREE.Shape(contour.map(p=>p.clone().multiplyScalar(.001)));
    for(const hole of cutouts)shape.holes.push(new THREE.Path(hole.map(p=>p.clone().multiplyScalar(.001))));
    const geometry=new THREE.ExtrudeGeometry(shape,{depth:mm(depth),bevelEnabled:false,curveSegments:24});
    geometry.translate(0,0,-mm(depth)/2);geometries.push(geometry);
    const mesh=new THREE.Mesh(geometry,color?material(color):o.material);mesh.castShadow=true;mesh.receiveShadow=true;mesh.position.set(...pos.map(mm));mesh.quaternion.copy(quat);mesh.userData.piece=o.id;o.group.add(mesh);
  }
  // Convex sectors produce a real bore, including its complete depth.
  function ring(o,inner,outer,depth,pos=[0,0,0],quat=q(),color,n=32) {
    for(let i=0;i<n;i++){
      const a=2*Math.PI*i/n,b=2*Math.PI*(i+1)/n;
      const points=[];
      for(const z of [-depth/2,depth/2])for(const [r,t] of [[inner,a],[outer,a],[outer,b],[inner,b]])
        points.push([r*Math.cos(t),r*Math.sin(t),z]);
      convex(o,points,[[0,3,2],[0,2,1],[4,5,6],[4,6,7],[0,1,5],[0,5,4],
        [1,2,6],[1,6,5],[2,3,7],[2,7,6],[3,0,4],[3,4,7]],pos,quat,color);
    }
  }
  function label(o,text,pos=[0,15,0],color='#273c4c',size=12) {
    const c=document.createElement('canvas');c.width=128;c.height=64;const ctx=c.getContext('2d');
    ctx.fillStyle='rgba(255,255,255,.9)';ctx.fillRect(0,0,128,64);
    ctx.fillStyle=color;ctx.font='bold 44px sans-serif';const font=Math.min(44,44*120/Math.max(1,ctx.measureText(text).width));ctx.font=`bold ${font}px sans-serif`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,64,32);
    const texture=new THREE.CanvasTexture(c);textures.push(texture);
    const mat=new THREE.SpriteMaterial({map:texture,depthTest:true});materials.push(mat);
    const sprite=new THREE.Sprite(mat);sprite.position.set(...pos.map(mm));sprite.scale.set(mm(size),mm(size/2),1);
    o.group.add(sprite);return sprite;
  }
  const table=object('table','#dfc89c',[0,-5,0],q(),true);box(table,[config.tableX??500,10,config.tableZ??400]);
  const floor=object('floor','#c1c3be',[0,-155,0],q(),true);box(floor,[1600,10,1600]);
  function sync(){for(const o of objects.values()){o.group.position.copy(o.body.translation()).multiplyScalar(1/physicsScale);o.group.quaternion.copy(o.body.rotation());}scene.updateMatrixWorld(true);}
  function updateCamera(){
    const target=vec(...(config.cameraTarget??[0,15,0])).multiplyScalar(.001),r=mm(view.distance);
    camera.position.set(target.x+r*Math.cos(rad(view.vertical))*Math.sin(rad(view.horizontal)),
      target.y+r*Math.sin(rad(view.vertical)),target.z+r*Math.cos(rad(view.vertical))*Math.cos(rad(view.horizontal)));
    camera.lookAt(target);camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
  }
  const markerMat=new THREE.MeshBasicMaterial({color:'#fff4c9'});materials.push(markerMat);
  const markerGeom=new THREE.SphereGeometry(.0025,12,8);geometries.push(markerGeom);
  const markers=Object.fromEntries(['left','right'].map(h=>{const m=new THREE.Mesh(markerGeom,markerMat);scene.add(m);return [h,m];}));
  function render(){
    sync();updateCamera();
    for(const hand of ['left','right']){markers[hand].visible=!!hands[hand];if(hands[hand])markers[hand].position.copy(objects.get(hands[hand].id).body.translation()).multiplyScalar(1/physicsScale).add(vec(0,.015,0));}
    renderer.setScissorTest(false);renderer.setViewport(0,0,IMAGE_WIDTH,IMAGE_HEIGHT);renderer.clear();renderer.render(scene,camera);
  }

  function pixel(o,point=vec()) {
    sync();updateCamera();const v=point.clone().multiplyScalar(.001).applyQuaternion(rotation(o)).add(position(o).multiplyScalar(.001)).project(camera);
    return {x:(v.x+1)*IMAGE_WIDTH/2,y:(1-v.y)*IMAGE_HEIGHT/2};
  }
  function visiblePixel(o){
    const center=pixel(o);if(pickPixel(center.x,center.y)===o.id)return center;
    for(const mesh of o.group.children.filter(c=>c.isMesh)){
      mesh.geometry.computeBoundingBox();const b=mesh.geometry.boundingBox;
      for(const fraction of [0,.6,-.6]){
        const p=b.getCenter(vec());p.x+=fraction*(b.max.x-b.min.x);
        p.applyQuaternion(mesh.quaternion).add(mesh.position).multiplyScalar(1000);
        const projected=pixel(o,p);if(pickPixel(projected.x,projected.y)===o.id)return projected;
      }
    }return center;
  }
  function pickPixel(x,y,normalized=false) {
    const px=normalized?x*IMAGE_WIDTH:x,py=normalized?y*IMAGE_HEIGHT:y;
    if(px<0||px>=IMAGE_WIDTH||py<0||py>=SCENE_HEIGHT)return null;
    sync();updateCamera();const ray=new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(px/IMAGE_WIDTH*2-1,1-py/SCENE_HEIGHT*2),camera);
    const hits=ray.intersectObjects([...objects.values()].map(o=>o.group),true);
    // The nearest surface occludes everything behind it, including static props.
    return hits.find(h=>h.object.isMesh&&h.object.visible)?.object.userData.piece??null;
  }
  function pick(id,hand='right'){
    const o=objects.get(id);if(!o||o.fixed)return {accepted:false,error:'No movable object at that selection'};
    if(hands[hand])return {accepted:false,error:'Hand is occupied'};
    hands[hand]={id,target:vec().copy(o.body.translation()),quat:rotation(o)};o.body.wakeUp();
    return {accepted:true,error:null};
  }
  function release(hand='right'){hands[hand]=null;}
  function touching(a,b,tolerance=.15) {
    for(const ca of a.colliders){
      const candidates=[];
      world.contactPairsWith(ca,cb=>{if(b.colliders.includes(cb))candidates.push(cb);});
      for(const cb of candidates){
        let contact=false;
        world.contactPair(ca,cb,m=>{for(let i=0;i<m.numSolverContacts();i++)if(m.solverContactDist(i)<=physical(tolerance))contact=true;});
        if(contact)return true;
      }
    }
    return false;
  }
  function supports(lower,upper,tolerance=.05){
    const upperCom=upper.body.worldCom();
    // A tall post/base compound can support a slice below the compound COM.
    // Upward real contact below the supported piece establishes support.
    for(const a of lower.colliders){
      const candidates=[];world.contactPairsWith(a,b=>{if(colliderOwners.get(b.handle)===upper)candidates.push(b);});
      for(const b of candidates){
      let supported=false;
      world.contactPair(a,b,(m,flipped)=>{
        // normal points from the requested lower collider towards the upper.
        const up=m.normal().y*(flipped?-1:1);
        if(up<=0)return;
        for(let i=0;i<m.numSolverContacts();i++){
          if(m.solverContactDist(i)<=physical(tolerance)&&
             m.solverContactPoint(i).y<upperCom.y) supported=true;
        }
      });
      if(supported)return true;
      }
    }return false;
  }
  function speed(o){return {linear:vec().copy(o.body.linvel()).length()*1000/physicsScale,angular:vec().copy(o.body.angvel()).length()};}
  function quiet(list,linear=3,angular=.12){return list.every(o=>{const v=speed(o);return v.linear<linear&&v.angular<angular;});}
  function empty(){return !hands.left&&!hands.right;}
  let lastAuditTime=-Infinity;
  function checkContacts(time){
    if(integrity.limitMm===null||time-lastAuditTime<(config.auditInterval??0)-1e-10)return;
    lastAuditTime=time;
    // Enumerate current broad-phase contact pairs, then independently query
    // their updated shapes. Do not rely on the success predicate or on stale
    // solver contact distances. An integrity fault aborts the environment.
    const pairs=[];
    for(const o of objects.values()){
      // Sleeping bodies have unchanged poses. Any awake neighbour still checks
      // its pair with them; waking/teleporting a body restores all its checks.
      if(o.fixed||o.body.isSleeping())continue;
      for(const a of o.colliders){
        world.contactPairsWith(a,b=>{
          const other=colliderOwners.get(b.handle);
          if(!other||other===o||(!other.fixed&&!other.body.isSleeping()&&a.handle>=b.handle))return;
          pairs.push([a,b,o.id,other.id]);
        });
      }
    }
    // Shape queries and errors stay outside the WASM traversal callbacks.
    for(const [a,b,first,second] of pairs){
      const hit=a.contactCollider(b,0);
      let depth=hit?Math.max(0,-hit.distance)/physical(1):0;
      // Verify sizeable query depths even below the failure threshold. Thin
      // corner prisms can give a spurious EPA depth; the recorded peak should
      // represent the same independent geometry used to decide an exception.
      if(depth>Math.min(.05,integrity.limitMm)){
        depth=convexPenetration(transformedAuditGeometry(a,auditShapes.get(a.handle)),
          transformedAuditGeometry(b,auditShapes.get(b.handle)))/physical(1);
      }
      if(depth>integrity.maxPenetrationMm){
        integrity.maxPenetrationMm=depth;integrity.pair=[first,second];integrity.time=time;
      }
    }
    if(integrity.maxPenetrationMm>integrity.limitMm)
      throw Error(`Physics integrity violation: ${integrity.pair.join('/')} penetration ${integrity.maxPenetrationMm.toFixed(4)} mm exceeds ${integrity.limitMm} mm`);
  }
  function servo(dt){
    for(const h of Object.values(hands))if(h){
      const o=objects.get(h.id),b=o.body,grips=Object.values(hands).filter(g=>g?.id===h.id).length,m=b.mass()/grips,v=vec().copy(b.linvel());
      const frequency=config.handFrequency??60;
      const desiredV=motion?.object.id===h.id?motion.velocity:vec();
      const stiffness=(config.handStiffness??b.mass()*frequency*frequency)/grips,damping=2*Math.sqrt(m*stiffness);
      const force=h.target.clone().sub(vec().copy(b.translation())).multiplyScalar(stiffness)
        .addScaledVector(v,-damping).addScaledVector(desiredV,damping).add(vec(0,m*9.81*physicsScale,0));
      force.clampLength(0,(config.handForce??5)*physicsScale);b.addForce(force,true);
      const dq=h.quat.clone().multiply(rotation(o).invert());if(dq.w<0)dq.set(-dq.x,-dq.y,-dq.z,-dq.w);
      const angle=2*Math.acos(clamp(dq.w,-1,1)),direction=vec(dq.x,dq.y,dq.z).normalize();
      const localError=direction.multiplyScalar(angle).applyQuaternion(rotation(o).invert());
      const desiredW=motion?.object.id===h.id?motion.angularVelocity:vec();
      const localV=vec().copy(b.angvel()).sub(desiredW).applyQuaternion(rotation(o).invert()),inertia=b.principalInertia();
      const principal=new THREE.Quaternion().copy(b.principalInertiaLocalFrame());
      const errorPrincipal=localError.applyQuaternion(principal.clone().invert()),velocityPrincipal=localV.applyQuaternion(principal.clone().invert());
      const moments=vec(inertia.x,inertia.y,inertia.z).multiplyScalar(1/grips);
      const stiffnessAngular=config.handAngularStiffness===undefined?moments.clone().multiplyScalar(frequency*frequency):vec(1,1,1).multiplyScalar(config.handAngularStiffness*physicsScale**2/grips);
      const dampingAngular=vec(...['x','y','z'].map(k=>2*Math.sqrt(moments[k]*stiffnessAngular[k])));
      const torque=errorPrincipal.multiply(stiffnessAngular).sub(velocityPrincipal.multiply(dampingAngular))
        .applyQuaternion(principal).applyQuaternion(rotation(o));
      torque.clampLength(0,(config.handTorque??.03)*physicsScale**2);b.addTorque(torque,true);
    }
  }
  function simulate(dt){
    // Preserve one solver timestep across host updates and action boundaries.
    // Feeding the final fractional slice of each 20 ms host frame into Rapier
    // repeatedly changes its contact warm-start interval. Carry that slice into
    // the next update instead; requested and simulated time differ by < one step.
    physicsRemainder+=dt;
    const h=physicsStep;
    while(physicsRemainder>=h-1e-10){
      for(const o of objects.values())if(!o.fixed){o.body.resetForces(false);o.body.resetTorques(false);}
      if(motion){
        if(motion.time>=motion.duration-1e-12&&motion.queue.length)Object.assign(motion,segmentFrom(motion.object,motion.queue.shift()));
        motion.time+=h;const u=Math.min(1,motion.time/motion.duration),a=u*u*(3-2*u),rate=6*u*(1-u)/motion.duration,hand=hands[motion.hand];
        motion.velocity.copy(motion.end).sub(motion.start).multiplyScalar(rate);
        const dq=motion.to.clone().multiply(motion.from.clone().invert());if(dq.w<0)dq.set(-dq.x,-dq.y,-dq.z,-dq.w);
        motion.angularVelocity.set(dq.x,dq.y,dq.z).normalize().multiplyScalar(2*Math.acos(clamp(dq.w,-1,1))*rate);
        for(const grip of Object.values(hands))if(grip?.id===motion.object.id){grip.target.copy(motion.start).lerp(motion.end,a);grip.quat.copy(motion.from).slerp(motion.to,a);}
      }
      state.beforeServo?.(h);servo(h);state.stepHook?.(h,'before');world.step();checkContacts(elapsed+h);state.stepHook?.(h,'after');
      elapsed+=h;physicsRemainder=Math.max(0,physicsRemainder-h);
      contact=Object.values(hands).some(g=>g&&vec().copy(objects.get(g.id).body.translation()).distanceTo(g.target)>physical(3))?'Motion resisted by contact':null;
      if(state.goal())stable+=h;else stable=0;
      if(stable>=(config.stableTime??.6)-1e-8){phase='success';termination='success';}
    }
  }
  function segmentFrom(o,s){
    // Each segment starts from the body's actual pose, so lag behind the hand (friction,
    // threads, contact) never accumulates across segments of one large request.
    const start=vec().copy(o.body.translation()),from=rotation(o);
    return {start,end:start.clone().add(s.shift),from,to:s.step.clone().multiply(from),duration:s.duration,time:0};
  }
  function startMove(a,hand='right'){
    // Amounts are millimetres (right/lift/away) and degrees (pitch/yaw/roll), with no
    // per-action cap. Duration grows with the request at this task's speed; turns over
    // 90 degrees run as equal segments so a full screw turn is not interpolated away.
    const h=hands[hand];if(!h)return {accepted:false,error:'Hand is empty'};
    const o=objects.get(h.id),start=vec().copy(o.body.translation()),from=rotation(o);
    const shift=vec(a.right??0,a.lift??0,-(a.away??0)),angles=[a.pitch??0,a.yaw??0,a.roll??0];
    const turn=Math.max(...angles.map(Math.abs)),count=angles.filter(v=>Math.abs(v)>1e-8).length<=1?Math.max(1,Math.ceil(turn/90-1e-9)):1;
    const duration=a.duration??Math.max(config.moveTime,shift.length()*config.moveTime/config.translation,
      turn*config.moveTime/config.rotation);
    const segment={shift:shift.multiplyScalar(physical(1)/count),step:q(...angles.map(v=>v/count)),duration:duration/count};
    motion={hand,object:o,...segmentFrom(o,segment),queue:Array(count-1).fill(segment),velocity:vec(),angularVelocity:vec()};
    h.target.copy(start);h.quat.copy(from);remaining=duration+(config.catchup??0);return {accepted:true,error:null};
  }
  function submit(a){
    if(physicsFault)throw physicsFault;
    if(remaining>1e-8)return {accepted:false,error:'busy'};contact=null;
    if(a.action==='look'){
      // horizontal/vertical in degrees; zoom is millimetres closer (negative = farther).
      view.horizontal+=(a.horizontal??0);view.vertical=clamp(view.vertical+(a.vertical??0),10,85);
      view.distance=clamp(view.distance-(a.zoom??0),180,1200);return {accepted:true,error:null};
    }
    if(a.action==='front'){view={...initialView};return {accepted:true,error:null};}
    const hand=a.hand??activeHand;
    if(a.action==='hand'){activeHand=a.hand;return {accepted:true,error:null};}
    if(a.action==='pick'){
      if(config.oneHand&&Object.values(hands).some(Boolean))return {accepted:false,error:'Only one hand may touch the tower; release before using another hand'};
      const veto=state.beforePick?.(a,hand);if(veto)return veto;
      const id=a.piece??pickPixel(a.x,a.y,config.normalizedPick);
      if(config.pickable&&!config.pickable.includes(id))return {accepted:false,error:'This object cannot be held by hand'};
      const selectionVeto=state.canPick?.(id,hand);if(selectionVeto)return selectionVeto;
      return pick(id,hand);
    }
    if(a.action==='move'||a.action==='rotate')return state.customMove?state.customMove(a,hand):startMove(a,hand);
    if(a.action==='release'){release(hand);remaining=config.releaseTime??.4;motion=null;return {accepted:true,error:null};}
    if(a.action==='wait'){remaining=a.duration??config.waitTime;motion=null;return {accepted:true,error:null};}
    return state.customSubmit?.(a)??{accepted:false,error:'Unknown action'};
  }
  function setPose(o,pos,quat=rotation(o)){
    o.body.setTranslation(vec(...pos).multiplyScalar(physical(1)),true);o.body.setRotation(quat,true);
    o.body.setLinvel(vec(),true);o.body.setAngvel(vec(),true);world.propagateModifiedBodyPositionsToColliders();
  }
  function fixedJoint(a,b){
    const anchor=position(b).sub(position(a)).applyQuaternion(rotation(a).invert()).multiplyScalar(physical(1));
    const frame=rotation(a).invert().multiply(rotation(b));
    return world.createImpulseJoint(RAPIER.JointData.fixed(anchor,frame,vec(),q()),a.body,b.body,true);
  }
  // Construction-only rehydration of an actual public formation checkpoint.
  // Preserve native contact, sleeping/island and solver state; never force sleep.
  function restoreNative(bytes,bindings,omittedHandles=[]) {
    if(elapsed!==0||remaining!==0||!empty())throw Error('Native checkpoint restoration is construction-only');
    const restored=RAPIER.World.restoreSnapshot(bytes);
    if(!restored)throw Error('Invalid native checkpoint');
    const pending=[],handleMap=new Map(),newAudit=new Map();
    for(const [id,o] of objects){
      const b=bindings[id];
      if(!b||b.colliders.length!==o.colliders.length)throw Error('Native checkpoint collider identity mismatch: '+id);
      const body=restored.getRigidBody(b.body);
      if(!body||body.isFixed()!==o.fixed)throw Error('Native checkpoint body identity mismatch: '+id);
      const colliders=b.colliders.map(h=>restored.getCollider(h));
      for(let k=0;k<colliders.length;k++){
        const c=colliders[k];
        if(!c||c.parent()?.handle!==body.handle)throw Error('Native checkpoint collider owner mismatch: '+id);
        const previous=o.colliders[k].handle;
        handleMap.set(previous,c.handle);
        if(auditShapes.has(previous))newAudit.set(c.handle,auditShapes.get(previous));
      }
      pending.push({o,body,colliders});
    }
    const retained=new Set(pending.map(p=>p.body.handle));
    const captureRetained=()=>{
      const bodies=Object.fromEntries(pending.map(({o,body})=>[o.id,{position:body.translation(),quaternion:body.rotation(),linear:body.linvel(),angular:body.angvel(),sleeping:body.isSleeping()}]));
      const pairs=[],seen=new Set();
      for(const {colliders} of pending)for(const a of colliders)restored.contactPairsWith(a,b=>{
        if(!retained.has(b.parent()?.handle))return;
        const key=[a.handle,b.handle].sort((x,y)=>x-y).join(':');if(seen.has(key))return;seen.add(key);
        restored.contactPair(a,b,(m,flipped)=>{pairs.push({pair:key,flipped,normal:m.normal(),contacts:Array.from({length:m.numContacts()},(_,k)=>({distance:m.contactDist(k),impulse:m.contactImpulse(k)}))});});
      });
      return {bodies,contacts:pairs};
    };
    const beforeUnusedRemoval=captureRetained();
    for(const h of omittedHandles){if(retained.has(h))throw Error('Cannot remove retained body');const body=restored.getRigidBody(h);if(!body)throw Error('Missing unused supply');restored.removeRigidBody(body);}
    const afterUnusedRemoval=captureRetained();
    handleMap.nativeAudit={
      removedHandles:omittedHandles,retainedBodyCount:pending.length,
      retainedBodyStateExact:JSON.stringify(beforeUnusedRemoval.bodies)===JSON.stringify(afterUnusedRemoval.bodies),
      retainedContactStateExact:JSON.stringify(beforeUnusedRemoval.contacts)===JSON.stringify(afterUnusedRemoval.contacts),
      beforeUnusedRemoval,afterUnusedRemoval
    };
    const oldWorld=world;world=restored;state.world=world;
    colliderOwners.clear();auditShapes.clear();
    for(const [h,g] of newAudit)auditShapes.set(h,g);
    for(const {o,body,colliders} of pending){o.body=body;o.colliders=colliders;for(const c of colliders)colliderOwners.set(c.handle,o);}
    oldWorld.free();
    return handleMap;
  }
  Object.assign(state,{object,box,cylinder,capsule,convex,surface,extrusion,perforated,ring,label,pixel,pick,pickPixel,release,touching,supports,physical,speed,quiet,empty,simulate,setPose,restoreNative,fixedJoint,table,floor,startMove,
    fail(reason){phase='failed';termination=reason;},
    setContact(value){contact=value;},
    get elapsed(){return elapsed;}
  });
  state.interface={
    controls:{hint:'点击零件拿住；拖动沿桌面移动，Alt＋拖动升降，Shift＋拖动旋转。松开鼠标仍拿住，空格放下。右键拖动观察，滚轮缩放；1/2 切换手。',buttons:[
      {label:'左手 · 1',key:'1',action:{action:'hand',hand:'left'}},{label:'右手 · 2',key:'2',action:{action:'hand',hand:'right'}},
      {label:'放下 · 空格',key:' ',action:{action:'release'}},
      {label:'升高 W',key:'w',repeat:true,action:{action:'move',lift:8}},
      {label:'降低 S',key:'s',repeat:true,action:{action:'move',lift:-8}},
      ...[['左转 Q','q','yaw',15],['右转 E','e','yaw',-15],['俯仰 R','r','pitch',15],['俯仰 F','f','pitch',-15],['侧转 T','t','roll',15],['侧转 G','g','roll',-15]].map(([label,key,axis,n])=>({label,key,repeat:true,action:{action:'rotate',[axis]:n}})),
      {label:'等待 1 秒',action:{action:'wait',duration:1}}, {label:'初始视角',action:{action:'front'}}
    ]},
    gesture(a){
      if(a.type==='pick'){
        const id=pickPixel(a.x,a.y,true);if(!id||objects.get(id)?.fixed)return null;
        if(hands[activeHand]?.id===id)return {action:'hand',hand:activeHand};
        if(hands[activeHand])for(const [hand,g]of Object.entries(hands))if(g?.id===id)return {action:'hand',hand};
        return {action:'pick',x:a.x,y:a.y,hand:activeHand};
      }
      if(a.type==='release')return null;
      if(a.type==='orbit')return {action:'look',horizontal:-a.dx*180,vertical:a.dy*120};
      if(a.type==='zoom')return {action:'look',zoom:-Math.sign(a.delta)*view.distance*.08};
      if(a.type==='drag'&&hands[activeHand]){
        if(a.rotate)return {action:'rotate',hand:activeHand,yaw:-a.dx*180,pitch:a.dy*180};
        if(a.alt)return {action:'move',hand:activeHand,lift:-a.dy*view.distance};
        sync();updateCamera();
        const ray=new THREE.Raycaster(),plane=new THREE.Plane(vec(0,1,0),-mm(position(objects.get(hands[activeHand].id)).y));
        const project=(x,y)=>{ray.setFromCamera(new THREE.Vector2(x*2-1,1-y*2),camera);return ray.ray.intersectPlane(plane,vec());};
        const before=project(a.x-a.dx,a.y-a.dy),after=project(a.x,a.y);
        if(!before||!after)return null;
        const d=after.sub(before).multiplyScalar(1000);
        return {action:'move',hand:activeHand,right:d.x,away:-d.z};
      }
      return null;
    },
    submit, advance(dt){
      if(physicsFault)throw physicsFault;
      const amount=Math.min(dt,remaining);
      try{if(amount>0){simulate(amount);remaining=Math.max(0,remaining-amount);}if(remaining<1e-8)motion=null;}
      catch(error){
        // An integrity failure is an environment error, never a game failure or
        // a permanently busy action. Preserve and rethrow its cause until reset.
        remaining=0;motion=null;physicsRemainder=0;physicsFault=error;throw error;
      }
    },
    busy(){return remaining>1e-8;},time(){return elapsed;},render,
    observe(){return {feedback:{left:hands.left?.id??null,right:hands.right?.id??null,holding:hands[activeHand]?.id??null,activeHand,contact},text:state.publicText?.()??null};},
    status(){return {phase,termination};},
    snapshot(){return {time:elapsed,phase,stable,physicsTiming:{step:physicsStep,remainder:physicsRemainder},
      ...(physicsFault?{environmentError:String(physicsFault)}:{}),view:{...view},hands:{left:hands.left?.id??null,right:hands.right?.id??null},
      objects:Object.fromEntries([...objects.values()].filter(o=>!o.fixed).map(o=>[o.id,{
        position:position(o).toArray(),quaternion:rotation(o).toArray(),mass:o.body.mass(),inertia:vec().copy(o.body.principalInertia()).multiplyScalar(1/physicsScale**2),velocity:speed(o),pixel:visiblePixel(o)}])),
      ...(integrity.limitMm===null?{}:{physicsIntegrity:{...integrity,pair:integrity.pair?.slice()??null}}),
      ...state.diagnostics()};},
    destroy(){world.free();geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());renderer.dispose();}
  };
  if(config.oneHand){state.interface.controls.buttons=state.interface.controls.buttons.filter(b=>b.action.action!=='hand');state.interface.controls.hint=state.interface.controls.hint.replace('；1/2 切换手','');}
  return state;
}
