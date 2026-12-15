import {engine,vec,q,position,rotation,axis,localPoint,THREE} from './engine.js';
const SIZES=[100,90,80,70,60,50,40,30,20];
const COLORS=['#682d34','#8e343d','#b83c49','#df5144','#f17842','#f99442','#f9b849','#fbc950','#ffe46a'];
const IDS=SIZES.map((n,i)=>`shell_${i+1}`),YAWS=[0,-12,14,-16,10];
const START=[[-280,50,100],[-140,45,130],[0,40,160],[150,35,130],[260,30,50],[-245,25,-150],[-185,20,-150],[-130,15,-150],[-85,10,-150]];
const INITIAL=[q(0,35,0),q(0,-25,90),q(-90,65,0),q(0,-65,90),q(-90,110,0),q(),q(),q(),q()];
function shellBoxes(L){const t=5;return [ [[L,t,L],[0,(-L+t)/2,0]],[[t,L-t,L],[(-L+t)/2,t/2,0]],[[L-t,L-t,t],[t/2,t/2,(-L+t)/2]] ];}
function shellGroup(L,color){const g=new THREE.Group(),m=new THREE.MeshStandardMaterial({color,roughness:.7});for(const [size,p] of shellBoxes(L)){const a=new THREE.Mesh(new THREE.BoxGeometry(...size.map(x=>x/1000)),m);a.position.set(...p.map(x=>x/1000));g.add(a);}return g;}
export default {id:'spatial-configuration-cella-open-corners',canvas:[960,720],async create({canvas,seed}){
 const e=await engine(canvas,{physicsScale:1000,physicsStep:1/1920,solverIterations:64,contactFrequency:480,softCcdPrediction:3,maxPenetrationMm:.6,auditInterval:1/60,translation:200,rotation:90,moveTime:1,catchup:.4,releaseTime:.6,stableTime:.5,normalizedPick:true,handForce:7,handTorque:.12,handFrequency:45,density:650,friction:.55,tableX:900,tableZ:650,cameraTarget:[0,40,0],distance:1050,elevation:40,azimuth:20});
 const objects={};for(let i=0;i<SIZES.length;i++){const o=e.object(IDS[i],COLORS[i],START[i],INITIAL[i]);for(const [sz,cp]of shellBoxes(SIZES[i]))e.box(o,sz,cp);objects[IDS[i]]=o;}
 // Render persistent target views from the exact same corner geometry and colors.
 const targetScene=new THREE.Scene();targetScene.background=new THREE.Color('#faf8f2');targetScene.add(new THREE.HemisphereLight('#ffffff','#b19b7e',2));const light=new THREE.DirectionalLight('#ffffff',2);light.position.set(.3,.6,.4);targetScene.add(light);
 const targetGroup=new THREE.Group();targetScene.add(targetGroup);for(let i=0;i<5;i++){const g=shellGroup(SIZES[i],COLORS[i]);g.position.set(i*.018,(i*5+SIZES[i]/2)/1000,i*.018);g.quaternion.copy(q(0,YAWS[i],0));targetGroup.add(g);}
 const textures=[],cards=[];for(let k=0;k<3;k++){
  const c=new THREE.OrthographicCamera(-.11,.11,.085,-.085,.001,3),center=vec(.035,.055,.035);
  c.position.copy(center).add([vec(.2,.13,.28),vec(-.25,.12,.18),vec(.001,.4,.001)][k]);c.lookAt(center);c.updateProjectionMatrix();
  const rt=new THREE.WebGLRenderTarget(440,340);e.renderer.setRenderTarget(rt);e.renderer.render(targetScene,c);e.renderer.setRenderTarget(null);textures.push(rt);
  const mat=new THREE.SpriteMaterial({map:rt.texture,depthTest:true});const card=new THREE.Sprite(mat);card.position.set(-.27+k*.27,.2,-.28);card.scale.set(.25,.193,1);e.scene.add(card);cards.push(card);
 }
 function normals(o){return [vec(1,0,0),vec(0,1,0),vec(0,0,1)].map(v=>axis(o,v));}
 function basis(){const ns=normals(objects.shell_1),up=ns.reduce((a,b)=>a.y>b.y?a:b);if(up.y<.94)return null;const sides=ns.filter(v=>v!==up);let right=sides[0],back=right.clone().cross(vec(0,1,0));if(back.dot(sides[1])<0){right=sides[1];back=right.clone().cross(vec(0,1,0));}right.y=0;right.normalize();back=right.clone().cross(vec(0,1,0));return{right,back};}
 function floor(o){const ns=normals(o),up=ns.reduce((a,b)=>a.y>b.y?a:b),L=SIZES[IDS.indexOf(o.id)];return up.y>.94?{up,outer:up.dot(position(o))-L/2,inner:up.dot(position(o))-L/2+5}:null;}
 function geometricSupport(lower,upper,floors=false){
  // Test actual collider contact normals; do not depend on local face names or
  // centre-of-mass ordering (a smaller shell COM may be below the larger one).
  const lf=floors?floor(lower):null,uf=floors?floor(upper):null;if(floors&&(!lf||!uf))return false;
  for(const a of lower.colliders)for(const b of upper.colliders){let ok=false;e.world.contactPair(a,b,(m,flipped)=>{if(m.normal().y*(flipped?-1:1)<.65)return;for(let i=0;i<m.numSolverContacts();i++)if(m.solverContactDist(i)<=.2){const p=vec().copy(m.solverContactPoint(i));if(!floors||(Math.abs(lf.up.dot(p)-lf.inner)<.6&&Math.abs(uf.up.dot(p)-uf.outer)<.6))ok=true;}});if(ok)return true;}return false;
 }
 function relations(){
  const b=basis(),base=position(objects.shell_1),target=IDS.slice(0,5).map(id=>objects[id]);
  const shape=[];for(let i=0;i<5;i++){
   const o=target[i],f=floor(o),points=[];
   for(const [size,center]of shellBoxes(SIZES[i]))for(const x of [-1,1])for(const y of [-1,1])for(const z of [-1,1])points.push(localPoint(o,vec(center[0]+x*size[0]/2,center[1]+y*size[1]/2,center[2]+z*size[2]/2)).sub(base));
   const edges=b?[Math.max(...points.map(p=>p.dot(b.right))),Math.max(...points.map(p=>p.dot(b.back)))]:[NaN,NaN];
   shape.push({id:o.id,floorUp:!!f,frontEdges:edges});
  }
  const direct=target.slice(1).map((o,i)=>geometricSupport(target[i],o,true));
  const connected=new Set(['table']),queue=[e.table];while(queue.length){const lower=queue.shift();for(const o of Object.values(objects))if(!connected.has(o.id)&&geometricSupport(lower,o)){connected.add(o.id);queue.push(o);}}
  const openingVectors=target.map(o=>{const f=floor(o);if(!f)return vec();const v=normals(o).filter(n=>n.dot(f.up)<.9).reduce((a,n)=>a.add(n),vec());v.y=0;return v.normalize();});
  const openings=openingVectors.map(v=>b?Math.atan2(v.dot(b.right),v.dot(b.back))*180/Math.PI:NaN);
  const turn=(a,b)=>((b-a+540)%360)-180;
  const fanDirections=[turn(openings[1],openings[2]),-turn(openings[2],openings[3]),turn(openings[3],openings[4])];
  const outwardSteps=shape.slice(1).map((s,i)=>s.frontEdges.map((v,j)=>v-shape[i].frontEdges[j]));
  const commonOpening=openingVectors.every(v=>v.dot(openingVectors[0])>.5);
  return{shape,directFloorSupport:direct,supportConnected:[...connected],upright:!!b,fanDirections,outwardSteps,commonOpening};
 }
 e.goal=()=>{if(!e.empty()||!e.quiet(IDS.slice(0,5).map(id=>objects[id]),2,.06))return false;const r=relations();return r.upright&&r.shape.every(s=>s.floorUp)&&r.commonOpening&&r.directFloorSupport.every(Boolean)&&r.fanDirections.every(v=>v>5)&&r.outwardSteps.every(s=>s.every(v=>v>.5))&&r.supportConnected.includes('shell_1');};
 e.diagnostics=()=>({seed,wallThicknessMm:5,sourceEnvelopeMm:100,geometryApproximated:true,...relations()});
 e.publicText=()=>e.empty()?'Copy the three-view sculpture with the five largest corner shells; release both hands.':'One or both hands hold a shell. Match the reference and release both hands.';
 e.simulate(2);
 const destroy=e.interface.destroy;e.interface.destroy=()=>{textures.forEach(x=>x.dispose());cards.forEach(x=>x.material.dispose());targetScene.traverse(x=>{if(x.geometry)x.geometry.dispose();if(x.material)x.material.dispose();});destroy();};return e.interface;
}};
