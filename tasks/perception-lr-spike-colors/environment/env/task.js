import {engine,THREE,vec,q,position,rotation,axis} from './engine.js';
import {circle,hull} from './geometry.js';
import {seating} from './seating.js';
const ID='perception-lr-spike-colors';
function quill(e,o){e.cylinder(o,7,32,[0,16,0]);e.cylinder(o,11,3,[0,33.5,0]);e.capsule(o,10,12,[0,48,0]);}
function surfacePoint(u,v,layer){const a=u/100,n=vec(Math.sin(a),Math.cos(a),0);return vec(100*Math.sin(a),12+100*Math.cos(a),v).addScaledVector(n,layer);}
export default {id:ID,canvas:[960,720],async create({canvas,seed}){
 const ids=['purple-quill','green-quill','red-quill'];
 const e=await engine(canvas,{physicsScale:1000,physicsStep:1/480,solverIterations:24,softCcdPrediction:3,translation:240,rotation:90,moveTime:1,catchup:.25,releaseTime:1,stableTime:.4,normalizedPick:true,handForce:6,handTorque:.08,handFrequency:40,density:450,friction:.5,tableX:650,tableZ:570,cameraTarget:[0,60,45],distance:820,elevation:54,azimuth:8,pickable:ids});
 const body=e.object('hedgehog','#27a2b4',[0,0,0],q(),true);
 // Twelve openings are subtracted in unfolded arc coordinates. Both faces of
 // every convex shell cell follow the same cylindrical surface as the drawing.
 const coords=[],shells=[];for(let row=0;row<4;row++)for(let col=0;col<3;col++){
  const u=-46+col*46,z=-57+row*38,outer=[[-23+u,-19+z],[23+u,-19+z],[23+u,19+z],[-23+u,19+z]],hole=circle(11,24).map(([x,y])=>[x+u,y+z]),all=[...outer,...hole],tris=THREE.ShapeUtils.triangulateShape(outer.map(p=>new THREE.Vector2(...p)),[hole.map(p=>new THREE.Vector2(...p))]);
  for(const tri of tris){const ps=[-5,0].flatMap(layer=>tri.map(i=>surfacePoint(...all[i],layer).toArray()));const h=hull(e,body,ps);if(h){h.mesh.visible=false;shells.push({geometry:h.mesh.geometry,collider:body.colliders.at(-1)});}}
  const points=[-5,0].flatMap(layer=>all.map(p=>surfacePoint(...p,layer).toArray())),n=all.length,faces=[];
  for(const [a,b,c] of tris){faces.push([a,c,b],[a+n,b+n,c+n]);}
  for(const [offset,poly] of [[0,outer],[4,hole]])for(let j=0;j<poly.length;j++){const a=offset+j,b=offset+(j+1)%poly.length;faces.push([a,b,b+n],[a,b+n,a+n]);}
  const mesh=e.surface(body,points,faces);mesh.material.side=THREE.DoubleSide;

  coords.push({u,z,p:surfacePoint(u,z,0),n:vec(Math.sin(u/100),Math.cos(u/100),0),angle:-u/100*180/Math.PI});
 }
 hull(e,body,[[2,52,79],[10,70,94],[25,68,90]].flatMap(([y,rx,rz])=>circle(1,48).map(([x,z])=>[x*rx,y,z*rz])),'#ad764d');
 for(const x of [-63,63])e.box(body,[5,70,156],[x,57,0],q(),'#27a2b4');
 for(const z of [-78,78]){const poly=[[-64,23],[64,23],...Array.from({length:19},(_,i)=>{const u=69-i*138/18;return[100*Math.sin(u/100),12+100*Math.cos(u/100)];})];e.perforated(body,poly,[],5,[0,0,z],q(),'#27a2b4');}
 for(const x of [-58,58])for(const z of [-60,60])e.capsule(body,15,0,[x,12,z],q(),'#986238');e.capsule(body,32,34,[0,35,109],q(90,0,0),'#aa754f');e.capsule(body,10,0,[0,35,153],q(),'#78429d');for(const x of [-20,20]){e.capsule(body,8,0,[x,53,129],q(),'#fff9e9');e.capsule(body,4,0,[x,56,135],q(),'#242329');}
 const colors=['#9a4cb1','#82b937','#df3454'];
 for(let i=0;i<9;i++){const a=coords[i],pos=a.p.clone().addScaledVector(a.n,-31),o=e.object('fixed-quill-'+i,colors[i%3],pos.toArray(),q(0,0,a.angle),true);quill(e,o);}
 const slots=seed%2?[1,2,0]:[2,0,1],pieces=ids.map((id,i)=>{const o=e.object(id,colors[i],[-115+slots[i]*115,10.2,218],q(90,0,0));quill(e,o);return o;});
 const targets=ids.map((_,i)=>coords[9+i].p.clone().addScaledVector(coords[9+i].n,-31));
 const openings=coords.slice(9).map(a=>({normal:a.n,inner:circle(11,24).map(([x,z])=>surfacePoint(a.u+x,a.z+z,-5)),outer:circle(11,24).map(([x,z])=>surfacePoint(a.u+x,a.z+z,0))}));
 const scorer=seating(e,body,openings,pieces,shells),fits=scorer.fits;
 e.goal=()=>e.empty()&&e.quiet(pieces,3,.2)&&pieces.every(fits);
 e.diagnostics=()=>({seed,order:ids,targets:Object.fromEntries(ids.map((id,i)=>[id,targets[i].toArray()])),pretargets:Object.fromEntries(ids.map((id,i)=>[id,targets[i].clone().addScaledVector(coords[9+i].n,85).toArray()])),angles:Object.fromEntries(ids.map((id,i)=>[id,[0,0,coords[9+i].angle]])),fits:pieces.map(fits)});
 e.publicText=()=>null;e.simulate(.5);return e.interface;
}};
