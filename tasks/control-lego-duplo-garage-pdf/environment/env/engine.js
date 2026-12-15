// Task-owned simulation code; build_handoff_tasks.py copies it into each package.
import * as THREE from 'three';
import RAPIER from './vendor/rapier.mjs';
import {convexAuditGeometry,transformedAuditGeometry,convexPenetration} from './collision-audit.js';
import {convexParts,polygonMoments} from './convex-parts.js';
import {IMAGE_WIDTH,IMAGE_HEIGHT,SCENE_HEIGHT,LEGEND_HEIGHT} from './control-layout.js';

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
  const world = new RAPIER.World({x:0,y:-9.81*physicsScale,z:0});
  world.timestep=1/240;
  world.integrationParameters.lengthUnit=.1*physicsScale;
  world.integrationParameters.normalizedAllowedLinearError=.0001;
  world.integrationParameters.normalizedPredictionDistance=.002;
  world.integrationParameters.numSolverIterations=config.solverIterations??12;
  world.integrationParameters.maxCcdSubsteps=4;
  if(config.contactFrequency!==undefined)world.integrationParameters.contact_natural_frequency=config.contactFrequency;
  const renderer = new THREE.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});
  renderer.setSize(IMAGE_WIDTH,IMAGE_HEIGHT,false); renderer.setPixelRatio(1);
  
  const scene = new THREE.Scene(); scene.background=new THREE.Color('#e8eef0');
  scene.add(new THREE.HemisphereLight('#ffffff','#aa9675',2.4));
  const light = new THREE.DirectionalLight('#ffffff',2.8); light.position.set(.1,.8,.4); scene.add(light);
  const camera = new THREE.PerspectiveCamera(42,960/720,.001,5);
  const objects = new Map(), colliderOwners=new Map(), auditShapes=new Map(), hands={left:null,right:null}, materials=[], geometries=[], textures=[];
  const integrity={maxPenetrationMm:0,pair:null,time:0,limitMm:config.maxPenetrationMm??null};
  const initialView={horizontal:config.azimuth??20,vertical:config.elevation??48,distance:config.distance??600};
  let view={...initialView}, elapsed=0, remaining=0, motion=null, phase='active', termination=null, stable=0, contact=null;
  const state={world,scene,camera,renderer,objects,hands,config,stepHook:null,goal:()=>false,diagnostics:()=>({}),reference:null};
  const pendingCylinderHulls=[];
  function material(color){const m=new THREE.MeshStandardMaterial({color,roughness:.7});materials.push(m);return m;}
  function object(id, color, pos=[0,0,0], quat=q(), fixed=false) {
    const desc=(fixed?RAPIER.RigidBodyDesc.fixed():RAPIER.RigidBodyDesc.dynamic())
      .setTranslation(...pos.map(physical)).setRotation(quat);
    if(!fixed) desc.setLinearDamping(2).setAngularDamping(3).setCcdEnabled(true).setCanSleep(true);
    const body=world.createRigidBody(desc), group=new THREE.Group();scene.add(group);
    const o={id,body,group,colliders:[],color,material:material(color),fixed,physicsScale};
    objects.set(id,o);return o;
  }
  function attach(o,geometry,desc,pos=[0,0,0],quat=q(),color) {
    const m=new THREE.Mesh(geometry,color?material(color):o.material);geometries.push(geometry);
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
    // Build original native mass properties first. The completed body's exact
    // aggregate properties are preserved when only contact shape is replaced.
    const geometry=new THREE.CylinderGeometry(mm(radius),mm(radius),mm(length),32);
    const mesh=attach(o,geometry,RAPIER.ColliderDesc.cylinder(physical(length)/2,physical(radius)),pos,quat,color);
    const vertices=Float32Array.from(geometry.attributes.position.array,x=>x*physicsScale);
    const desc=RAPIER.ColliderDesc.convexHull(vertices);
    if(!desc)throw Error('Invalid cylindrical stud convex hull');
    pendingCylinderHulls.push({object:o,collider:o.colliders.at(-1),shape:desc.shape});
    return mesh;
  }
  function finalizeCylinderContacts(){
    // Call once after all geometry is built. Setting total body properties with
    // zero collider contributions avoids a second approximate eigendecomposition
    // of individually reassigned cylinder masses. Additional mass is total mass
    // here precisely because every collider's density is first set to zero.
    const affected=[...new Set(pendingCylinderHulls.map(p=>p.object))];
    const original=new Map(affected.map(o=>[o,{mass:o.body.mass(),com:{...o.body.localCom()},
      inertia:{...o.body.principalInertia()},frame:{...o.body.principalInertiaLocalFrame()}}]));
    for(const {collider,shape} of pendingCylinderHulls)collider.setShape(shape);
    for(const o of affected){
      for(const c of o.colliders)c.setDensity(0);
      const p=original.get(o);
      o.body.setAdditionalMassProperties(p.mass,p.com,p.inertia,p.frame,true);
      o.body.recomputeMassPropertiesFromColliders();
    }
    pendingCylinderHulls.length=0;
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
    const cutouts=holes.map(({x,y,r})=>Array.from({length:24},(_,i)=>new THREE.Vector2(x+r*Math.cos(-2*Math.PI*i/24),y+r*Math.sin(-2*Math.PI*i/24))));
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
    const mesh=new THREE.Mesh(geometry,color?material(color):o.material);mesh.position.set(...pos.map(mm));mesh.quaternion.copy(quat);mesh.userData.piece=o.id;o.group.add(mesh);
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
    renderer.setScissorTest(false);renderer.setViewport(0,LEGEND_HEIGHT,IMAGE_WIDTH,SCENE_HEIGHT);renderer.clear();renderer.render(scene,camera);
    if(state.reference){
      const refs=Array.isArray(state.reference)?state.reference:[state.reference];
      refs.forEach((ref,i)=>{
        renderer.setScissorTest(true);renderer.setScissor(736,LEGEND_HEIGHT+496-i*224,216,216);renderer.setViewport(736,LEGEND_HEIGHT+496-i*224,216,216);
        renderer.render(ref.scene,ref.camera);
      });renderer.setScissorTest(false);
    }
    renderer.setScissorTest(false);
  }
  function pixel(o,point=vec()) {
    sync();updateCamera();const v=point.clone().multiplyScalar(.001).applyQuaternion(rotation(o)).add(position(o).multiplyScalar(.001)).project(camera);
    return {x:(v.x+1)*480,y:(1-v.y)*360};
  }
  function visiblePixel(o){
    const center=pixel(o);if(pickPixel(center.x,center.y)===o.id)return center;
    for(const mesh of o.group.children.filter(c=>c.isMesh)){
      mesh.geometry.computeBoundingBox();const b=mesh.geometry.boundingBox;
      for(const fx of [0,-.45,.45])for(const fy of [.45,0,-.45])for(const fz of [0,-.45,.45]){
        const p=b.getCenter(vec());p.x+=fx*(b.max.x-b.min.x);p.y+=fy*(b.max.y-b.min.y);p.z+=fz*(b.max.z-b.min.z);
        p.applyQuaternion(mesh.quaternion).add(mesh.position).multiplyScalar(1000);
        const projected=pixel(o,p);if(pickPixel(projected.x,projected.y)===o.id)return projected;
      }
    }
    return null; // An occluded centre is not a verified visible pick.
  }
  function pickPixel(x,y,normalized=false) {
    const px=normalized?x*IMAGE_WIDTH:x,py=normalized?y*IMAGE_HEIGHT:y;
    if(px<0||px>=IMAGE_WIDTH||py<0||py>=SCENE_HEIGHT)return null;
    if(state.reference&&px>=736&&px<=952&&py>=8&&py<=8+224*(Array.isArray(state.reference)?state.reference.length:1))return null;
    sync();updateCamera();const ray=new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(px/IMAGE_WIDTH*2-1,1-py/SCENE_HEIGHT*2),camera);
    const hits=ray.intersectObjects([...objects.values()].map(o=>o.group),true);
    // The nearest surface occludes everything behind it, including static props.
    return hits.find(h=>h.object.isMesh&&h.object.visible)?.object.userData.piece??null;
  }
  function pick(id,hand='right'){
    const o=objects.get(id);if(!o||o.fixed)return {accepted:false,error:'No movable object at that selection'};
    if(hands[hand])return {accepted:false,error:'Hand is occupied'};
    if(Object.values(hands).some(h=>h?.id===id))return {accepted:false,error:'Object already held'};
    hands[hand]={id,target:vec().copy(o.body.translation()),quat:rotation(o)};o.body.wakeUp();
    return {accepted:true,error:null};
  }
  function release(hand='right'){hands[hand]=null;}
  function touching(a,b,tolerance=.15) {
    for(const ca of a.colliders)for(const cb of b.colliders){
      let contact=false;
      world.contactPair(ca,cb,m=>{for(let i=0;i<m.numSolverContacts();i++)if(m.solverContactDist(i)<=physical(tolerance))contact=true;});
      if(contact)return true;
      const c=ca.contactCollider(cb,physical(tolerance));if(c&&c.distance<=physical(tolerance))return true;
    }return false;
  }
  // A connection may preserve ordinary solver contact slop, but must not
  // freeze an interpenetrating pair. This is the existing solver's length
  // error (0.01 mm here), not the much larger integrity-fault threshold.
  function seatingContactToleranceMm(){
    return world.integrationParameters.normalizedAllowedLinearError*
      world.integrationParameters.lengthUnit/physical(1);
  }
  function seatingPairClear(a,b){
    const limit=seatingContactToleranceMm();
    for(const ca of a.colliders)for(const cb of b.colliders){
      const hit=ca.contactCollider(cb,0);
      if(!hit||-hit.distance<=physical(limit))continue;
      // Use the existing independent convex auditor for questionable native
      // narrow-phase distances, just as the physical integrity check does.
      const depth=convexPenetration(transformedAuditGeometry(ca,auditShapes.get(ca.handle)),
        transformedAuditGeometry(cb,auditShapes.get(cb.handle)))/physical(1);
      if(depth>limit)return false;
    }
    return true;
  }
  function supports(lower,upper,tolerance=.05){
    const upperCom=upper.body.worldCom(),lowerCom=lower.body.worldCom();
    if(upperCom.y<=lowerCom.y)return false;
    for(const a of lower.colliders)for(const b of upper.colliders){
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
    }return false;
  }
  function speed(o){return {linear:vec().copy(o.body.linvel()).length()*1000/physicsScale,angular:vec().copy(o.body.angvel()).length()};}
  function quiet(list,linear=3,angular=.12){return list.every(o=>{const v=speed(o);return v.linear<linear&&v.angular<angular;});}
  function empty(){return !hands.left&&!hands.right;}
  function checkContacts(time){
    if(integrity.limitMm===null)return;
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
      if(depth>integrity.limitMm){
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
      const o=objects.get(h.id),b=o.body,m=b.mass(),v=vec().copy(b.linvel());
      const frequency=config.handFrequency??60;
      const desiredV=motion?.hand===Object.keys(hands).find(key=>hands[key]===h)?motion.velocity:vec();
      const force=h.target.clone().sub(vec().copy(b.translation())).multiplyScalar(m*frequency*frequency)
        .addScaledVector(v,-2*m*frequency).addScaledVector(desiredV,2*m*frequency).add(vec(0,m*9.81*physicsScale,0));
      force.clampLength(0,(config.handForce??5)*physicsScale);h.forceN=force.clone().divideScalar(physicsScale);b.addForce(force,true);
      const dq=h.quat.clone().multiply(rotation(o).invert());if(dq.w<0)dq.set(-dq.x,-dq.y,-dq.z,-dq.w);
      const angle=2*Math.acos(clamp(dq.w,-1,1)),direction=vec(dq.x,dq.y,dq.z).normalize();
      const localError=direction.multiplyScalar(angle).applyQuaternion(rotation(o).invert());
      const desiredW=motion?.hand===Object.keys(hands).find(key=>hands[key]===h)?motion.angularVelocity:vec();
      const localV=vec().copy(b.angvel()).sub(desiredW).applyQuaternion(rotation(o).invert()),inertia=b.principalInertia();
      const principal=new THREE.Quaternion().copy(b.principalInertiaLocalFrame());
      const torque=localError.multiplyScalar(frequency*frequency).addScaledVector(localV,-2*frequency)
        .applyQuaternion(principal.clone().invert()).multiply(vec(inertia.x,inertia.y,inertia.z))
        .applyQuaternion(principal).applyQuaternion(rotation(o));
      torque.clampLength(0,(config.handTorque??.03)*physicsScale**2);b.addTorque(torque,true);
    }
  }
  function simulate(dt){
    let left=dt;
    while(left>1e-9){
      const h=Math.min(left,config.physicsStep??1/240);world.timestep=h;
      for(const o of objects.values())if(!o.fixed){o.body.resetForces(false);o.body.resetTorques(false);}
      if(motion){
        if(motion.time>=motion.duration-1e-12&&motion.queue.length)Object.assign(motion,segmentFrom(motion.object,motion.queue.shift()));
        motion.time+=h;const u=Math.min(1,motion.time/motion.duration),a=u*u*(3-2*u),rate=6*u*(1-u)/motion.duration,hand=hands[motion.hand];
        motion.velocity.copy(motion.end).sub(motion.start).multiplyScalar(rate);
        const dq=motion.to.clone().multiply(motion.from.clone().invert());if(dq.w<0)dq.set(-dq.x,-dq.y,-dq.z,-dq.w);
        motion.angularVelocity.set(dq.x,dq.y,dq.z).normalize().multiplyScalar(2*Math.acos(clamp(dq.w,-1,1))*rate);
        if(hand){hand.target.copy(motion.start).lerp(motion.end,a);hand.quat.copy(motion.from).slerp(motion.to,a);}
      }
      servo(h);state.stepHook?.(h,'before');world.step();checkContacts(elapsed+h);state.stepHook?.(h,'after');
      elapsed+=h;left-=h;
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
    const turn=Math.max(...angles.map(Math.abs)),count=Math.max(1,Math.ceil(turn/90-1e-9));
    const duration=a.duration??Math.max(config.moveTime,shift.length()*config.moveTime/config.translation,
      turn*config.moveTime/config.rotation);
    const segment={shift:shift.multiplyScalar(physical(1)/count),step:q(...angles.map(v=>v/count)),duration:duration/count};
    motion={hand,object:o,...segmentFrom(o,segment),queue:Array(count-1).fill(segment),velocity:vec(),angularVelocity:vec()};
    h.target.copy(start);h.quat.copy(from);remaining=duration+(config.catchup??0);return {accepted:true,error:null};
  }
  function submit(a){
    if(remaining>1e-8)return {accepted:false,error:'busy'};contact=null;
    if(a.action==='look'){
      // horizontal/vertical in degrees; zoom in percent closer (negative = farther).
      view.horizontal+=(a.horizontal??0);view.vertical=clamp(view.vertical+(a.vertical??0),10,85);
      view.distance=clamp(view.distance*(1-(a.zoom??0)/100),180,1200);return {accepted:true,error:null};
    }
    if(a.action==='front'){view={...initialView};return {accepted:true,error:null};}
    const hand=a.hand??'right';
    if(a.action==='pick'){
      const id=pickPixel(a.x,a.y,config.normalizedPick);
      if(config.pickable&&!config.pickable.includes(id))return {accepted:false,error:'This object cannot be held by hand'};
      return pick(id,hand);
    }
    if(a.action==='move'||a.action==='rotate')return state.customMove?state.customMove(a,hand):startMove(a,hand);
    if(a.action==='release'){release(hand);remaining=config.releaseTime;motion=null;return {accepted:true,error:null};}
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
  Object.assign(state,{object,box,cylinder,finalizeCylinderContacts,capsule,convex,extrusion,perforated,ring,label,pixel,pick,pickPixel,release,touching,supports,seatingContactToleranceMm,seatingPairClear,physical,speed,quiet,empty,simulate,setPose,fixedJoint,table,floor,startMove,
    fail(reason){phase='failed';termination=reason;},
    setContact(value){contact=value;},
    get elapsed(){return elapsed;}
  });
  state.interface={
    submit, advance(dt){const amount=Math.min(dt,remaining);if(amount>0){simulate(amount);remaining=Math.max(0,remaining-amount);}if(remaining<1e-8)motion=null;},
    busy(){return remaining>1e-8;},time(){return elapsed;},render,
    observe(){return {feedback:{left:hands.left?.id??null,right:hands.right?.id??null,contact},text:null};},
    status(){return {phase,termination};},
    snapshot(){return {time:elapsed,phase,stable,hands:{left:hands.left?.id??null,right:hands.right?.id??null},
      objects:Object.fromEntries([...objects.values()].filter(o=>!o.fixed).map(o=>[o.id,{
        position:position(o).toArray(),quaternion:rotation(o).toArray(),ccdEnabled:o.body.isCcdEnabled(),mass:o.body.mass(),inertia:vec().copy(o.body.principalInertia()).multiplyScalar(1/physicsScale**2),velocity:speed(o),pixel:visiblePixel(o)}])),
      ...(integrity.limitMm===null?{}:{physicsIntegrity:{...integrity,pair:integrity.pair?.slice()??null}}),
      ...state.diagnostics()};},
    destroy(){world.free();geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());renderer.dispose();}
  };
  return state;
}
