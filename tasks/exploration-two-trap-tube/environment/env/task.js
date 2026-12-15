import {engine,THREE,RAPIER,vec,q,position,rotation} from './engine.js';
export default {id:'exploration-two-trap-tube',canvas:[960,720],async create({canvas,seed}){
 const e=await engine(canvas,{physicsScale:100,physicsStep:1/960,solverIterations:32,contactFrequency:600,translation:300,rotation:90,moveTime:.65,catchup:.6,releaseTime:.7,waitTime:1,handForce:1,handTorque:.12,handFrequency:120,handAngularFrequency:160,stableTime:.7,density:600,friction:.7,normalizedPick:true,distance:1000,elevation:1.2,azimuth:1,cameraTarget:[0,215,0],tableX:900,tableZ:500});
 e.scene.background=new THREE.Color('#e9edf0');
 const apparatus=e.object('apparatus','#505b64',[0,0,0],q(),true);
 const box=(x,y,z,w,h,d,color)=>e.box(apparatus,[w,h,d],[x,y,z],q(),color);
 box(0,10,0,750,20,320,'#b9bec4');
 for(const x of[-180,180]){box(x,120,-57,14,200,20,'#a5adb2');box(x,212,0,20,8,95,'#a5adb2');}
 for(const x of[-80,80]){for(const z of[-45,45])box(x,147,z,86,146,8);for(const dx of[-39,39])box(x+dx,145,0,8,142,82);box(x,74,0,86,8,98);}
 const supported=seed%2===1?80:-80;box(supported,214,0,78,4,82);
 // Identical render/collision tube surfaces, including every actual open mouth.
 const clear=new THREE.MeshPhysicalMaterial({color:0xc5e6ef,transparent:true,opacity:.13,roughness:.08,side:THREE.DoubleSide,depthWrite:false});
 // Rounded rectangular bore: 84 mm wide, 36 mm tall, 6 mm corner radius.
 // The flat side lanes preserve continuous support over the fake trap.
 function outline(extra=0){
  const points=[];
  for(const [cy,cz,start] of [[12,-36,0],[-12,-36,Math.PI/2],[-12,36,Math.PI],[12,36,3*Math.PI/2]])
   for(let k=0;k<=10;k++){const t=start+k*Math.PI/20;points.push([234+cy+(6+extra)*Math.cos(t),cz-(6+extra)*Math.sin(t)]);}
  return points;
 }
 const inside=outline(),outside=outline(1);
 function shell(x0,x1,bottom){
  const faces=[[0,3,2],[0,2,1],[4,5,6],[4,6,7],[0,1,5],[0,5,4],[1,2,6],[1,6,5],[2,3,7],[2,7,6],[3,0,4],[3,4,7]];
  for(let k=0;k<inside.length;k++){const j=(k+1)%inside.length;
   if(((inside[k][0]+inside[j][0])/2<234)!==bottom)continue;
   const points=[];for(const x of[x0,x1])for(const [y,z]of[inside[k],outside[k],outside[j],inside[j]])points.push([x,y,z]);
   const m=e.convex(apparatus,points,faces);m.material=clear;
  }
 }
 shell(-200,200,false);for(const[a,b]of[[-200,-120],[-40,40],[120,200]])shell(a,b,true);
 for(const x of[-200,200]){
  const points=inside.map(([y,z])=>new THREE.Vector3(x/1000,y/1000,z/1000));points.push(points[0]);
  apparatus.group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(points),new THREE.LineBasicMaterial({color:'#8c999d'})));
 }
 for(const sign of[-1,1]){box(sign*270,30,0,170,16,150,'#8aa2af');box(sign*352,65,0,8,70,150,'#8aa2af');for(const z of[-71,71])box(sign*270,65,z,170,70,8,'#8aa2af');}
 const dish=e.object('dish','#447d91',[0,0,155],q(),true);
 e.box(dish,[120,8,100],[0,24,0]);for(const x of[-58,58])e.box(dish,[4,24,100],[x,36,0]);for(const z of[-48,48])e.box(dish,[120,24,4],[0,36,z]);
 // Small solid cubes: top gap 12 mm < token diameter 18 mm; lateral lanes remain open.
 for(const x of[-145,145])box(x,228,0,24,24,24,'#69747c');
 const token=e.object('token','#f07c24',[0,225,0]);
 e.attach(token,new THREE.SphereGeometry(.009,32,24),RAPIER.ColliderDesc.ball(e.physical(9)));token.colliders[0].setDensity(2000/100**3);token.body.recomputeMassPropertiesFromColliders();
 const rod=e.object('rod','#c19b66',[200,23,90],q(0,0,90));e.cylinder(rod,2.5,400);
 let contactAudit={maxDepth:0,pair:null,time:0};let auditTime=0;e.stepHook=(dt,when)=>{if(when!=='after')return;auditTime+=dt;const pairs=[];for(const o of[token,rod])for(let i=0;i<o.colliders.length;i++){const c=o.colliders[i];e.world.contactPairsWith(c,a=>{if(a.parent()?.handle!==o.body.handle)pairs.push([c,a,o.id,i]);});}for(const[c,a,id,i]of pairs){const hit=c.contactCollider(a,0);const depth=hit?-hit.distance/e.physical(1):0;if(depth>contactAudit.maxDepth)contactAudit={maxDepth:depth,pair:[id,i,a.handle],time:auditTime};}};
 e.goal=()=>{const p=position(token);return !Object.values(e.hands).some(h=>h?.id==='token')&&Math.abs(p.x)<47&&Math.abs(p.z-155)<37&&p.y>35&&p.y<39&&e.touching(token,dish,.2)&&e.quiet([token],2,.2);};
 e.diagnostics=()=>({contactAudit, pair:seed%2===1?'A':'B',supportedSide:supported>0?'right':'left',tokenInDish:e.goal(),rodContacts:rod.colliders.flatMap((c,i)=>apparatus.colliders.map((a,j)=>{const h=c.contactCollider(a,e.physical(.2));return h?{i,j,d:h.distance/e.physical(1),p:h.point1,n:h.normal1}:null;}).filter(Boolean)),rodEnds:[-195,195].map(y=>{const p=vec(0,y,0);const w=p.clone().applyQuaternion(rotation(rod)).add(position(rod));return {position:w.toArray(),pixel:e.pixel(rod,p)};}),grips:Object.fromEntries(Object.entries(e.hands).map(([k,h])=>[k,h?{point:h.point.toArray()}:null]))});
 // A free rod and token settle together under gravity: no pose locking.
 e.simulate(10);return e.interface;
}};
