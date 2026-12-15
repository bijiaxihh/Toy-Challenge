import {IMAGE_WIDTH,IMAGE_HEIGHT} from './control-layout.js';
import {engine,vec,q,position,axis,localOf} from './engine.js';
export default {id:'spatial-trajectory-eureka-single-transfer',canvas:[IMAGE_WIDTH,IMAGE_HEIGHT],async create({canvas,seed}){
 const e=await engine(canvas,{physicsScale:1000,contactFrequency:400,solverIterations:24,physicsStep:1/1920,softCcdPrediction:5,maxPenetrationMm:.7,translation:100,rotation:120,moveTime:.5,catchup:.1,releaseTime:.3,waitTime:1,normalizedPick:true,distance:500,azimuth:18,elevation:30,tableX:500,tableZ:350,cameraTarget:[0,80,0],handForce:4,handTorque:.05,density:1050,friction:.3,stableTime:.5});
 const tubes=[],balls=[],colors={purple:'#ad2393',red:'#e64b42',green:'#8fca28'};let violation=null;
 for(const [i,id]of ['A','B','C'].entries()){
  const tube=e.object(id,'#c5e0e6',[(i-1)*70+((seed*7)%5-2)*.25,45.04,0],q());tubes.push(tube);
  // 90 mm tall transparent toy tube: 23 mm bore, 26 mm outer wall,
  // 34 mm foot, a closed flat bottom and an open mouth. All are real solids.
  e.tubeWall(tube,11.5,13,88,[0,1,0]);
  e.cylinder(tube,17,2,[0,-44,0]);
  tube.material.transparent=true;tube.material.opacity=.20;tube.material.depthWrite=false;tube.material.roughness=.18;
  for(const m of tube.group.children){m.castShadow=false;}
  const color=['purple','red','green'][i];
  for(let j=0;j<2;j++){
   const b=e.object(color+'-'+j,colors[color],[(i-1)*70+((seed*7)%5-2)*.25,12.05+20.05*j,0],q());e.ball(b,10);b.colorName=color;
   b.body.setLinearDamping(.1);b.body.setAngularDamping(.1);balls.push(b);
  }
 }
 const inside=(tube,b,tolerance=.08)=>{const p=localOf(tube,position(b));return Math.hypot(p.x,p.z)+10<=11.5+tolerance&&p.y>=-43+10-tolerance&&p.y<=45-10+tolerance;};
 const coveredMouth=(tube,b)=>{const p=localOf(tube,position(b));return axis(tube,vec(0,1,0)).y<0&&Math.hypot(p.x,p.z)+10<=11.58&&p.y>=-33.08&&p.y<=45;};
 function contact(a,b,tolerance=.03){for(const ca of a.colliders)for(const cb of b.colliders){const h=ca.contactCollider(cb,e.physical(tolerance));if(h&&h.distance<=e.physical(tolerance))return true;}return false;}
 const contents=()=>tubes.map(t=>({tube:t.id,up:axis(t,vec(0,1,0)).y,position:position(t).toArray(),balls:balls.filter(b=>inside(t,b)).sort((a,b)=>position(b).y-position(a).y).map(b=>b.id)})).sort((a,b)=>a.position[0]-b.position[0]);
 e.canPick=(id)=>{if(balls.some(b=>b.id===id)){violation='A ball was touched by hand.';e.fail(violation);return {accepted:true,error:null};}return null;};
 e.stepHook=(_,stage)=>{if(stage!=='after'||violation)return;for(const b of balls){if(contact(b,e.floor)||contact(b,e.table)&&!tubes.some(t=>coveredMouth(t,b))){violation='A ball was dropped outside the tubes.';e.fail(violation);break;}}};
 e.goal=()=>{if(violation||!e.empty()||!e.quiet([...tubes,...balls]))return false;const rows=contents();const target=[['purple'],['purple','red','red'],['green','green']];
  return tubes.every(t=>Math.abs(axis(t,vec(0,1,0)).y)>.98&&contact(t,e.table))&&rows.every((r,i)=>r.balls.length===target[i].length&&r.balls.every((id,j)=>balls.find(b=>b.id===id).colorName===target[i][j]));};
 e.diagnostics=()=>({seed,contents:contents(),violation,tableContacts:tubes.filter(t=>contact(t,e.table)).map(t=>t.id)});
 e.publicText=()=>violation??(e.empty()?'Hands empty. Transfer the balls using only the tubes.':'A tube is held.');
 e.simulate(.5);return e.interface;
}};
