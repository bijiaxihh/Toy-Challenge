import {engine,vec,q,axis,position,rotation,localPoint,THREE} from './engine.js';
export default{id:'spatial-tool-gelato-two-cone-recovery',canvas:[960,720],async create({canvas,seed}){
 const e=await engine(canvas,{physicsScale:1000,physicsStep:1/960,solverIterations:24,contactFrequency:60,translation:80,rotation:90,moveTime:1,catchup:.25,releaseTime:.6,waitTime:1,normalizedPick:true,azimuth:15,elevation:42,distance:530,cameraTarget:[0,30,0],tableX:600,tableZ:440,handForce:3,handTorque:.12,handFrequency:50,density:1050,friction:.5,stableTime:.7,pickable:['blue','pink','green','yellow']});
 const cones=[];
 function cone(id,color,p){
  const o=e.object(id,color,p);o.kind='cone';
  const n=32,ro0=11.84,ro1=22.5,ri0=9.84,ri1=20.5,h=65;
  for(let i=0;i<n;i++){
   const a=i*2*Math.PI/n,b=(i+1)*2*Math.PI/n;
   const pts=[];for(const [y,ro,ri]of[[-h/2+2,ro0,ri0],[h/2,ro1,ri1]])for(const[r,t]of[[ro,a],[ro,b],[ri,b],[ri,a]])pts.push([r*Math.cos(t),y,r*Math.sin(t)]);
   e.convex(o,pts,[[0,1,2],[0,2,3],[4,7,6],[4,6,5],[0,4,5],[0,5,1],[1,5,6],[1,6,2],[2,6,7],[2,7,3],[3,7,4],[3,4,0]]);
  }
  e.cylinder(o,11.84,2,[0,-31.5,0]);cones.push(o);return o;
 }
 cone('blue','#24a6cd',[-110,32.6,0]);cone('pink','#e43383',[110,32.6,0]);cone('green','#90bf24',[-135,32.6,-115]);cone('yellow','#f8cc23',[135,32.6,-115]);
 const scoopPositions=[[0,25.1,0],[-135,79.55,-115],[135,79.55,-115]],colors=['#e82d82','#8cbd20','#f5d124'];
 const balls=scoopPositions.map((p,i)=>{const o=e.object(['pink-scoop','green-scoop','yellow-scoop'][i],colors[i],p);e.sphere(o,25);o.colliders[0].setDensity(150/1e9);o.colliders[0].setFriction(.5);o.body.setLinearDamping(.05);o.body.setAngularDamping(.1);o.body.recomputeMassPropertiesFromColliders();return o;});
 // Diagnostic contact history records actual contact geometry, not a route or
 // minimum-force rule. The public two-cone rule is audited in trajectory review.
 const touched=new Set();let lifted=false,steps=0,maxPenetration=0,penetrationPair=null;
 const colliderOwners=new Map([e.table,...cones,...balls].flatMap(o=>o.colliders.map(c=>[c.handle,o.id])));
 function audit(){const pairs=[];for(const o of [...cones,...balls])for(const a of o.colliders)e.world.contactPairsWith(a,b=>{if(colliderOwners.get(b.handle)!==o.id)pairs.push([a,b,o.id,colliderOwners.get(b.handle)]);});for(const[a,b,oa,ob]of pairs){const h=a.contactCollider(b,0);if(h&&-h.distance>maxPenetration){maxPenetration=-h.distance;penetrationPair=[oa,ob];}}}
 e.stepHook=(dt,when)=>{if(when!=='after')return;if(++steps%32===0)audit();for(const c of cones)if(e.touching(c,balls[0],.12))touched.add(c.id);if(position(balls[0]).y>40)lifted=true;if(balls.some(b=>position(b).y<-40))e.fail('scoop_fell_off_table');};
 function seated(ball,c){
  const local=position(ball).sub(position(c)).applyQuaternion(rotation(c).invert());
  return axis(c,vec(0,1,0)).y>.94&&local.y>32.5&&local.y<60&&Math.hypot(local.x,local.z)<20.5&&e.supports(c,ball,.12);
 }
 // Follow only actual upward contacts reachable from the table. Nested cones
 // can bear a loaded cone; a mutually touching airborne group has no root.
 function supportGraph(){
  const grounded=new Set([e.table]),pending=new Set([...cones,...balls]),queue=[e.table],links=[];
  for(let i=0;i<queue.length;i++)for(const upper of [...pending])if(e.supports(queue[i],upper,.12)){
   grounded.add(upper);pending.delete(upper);queue.push(upper);links.push([queue[i].id,upper.id]);
  }
  return {grounded,links};
 }
 function relations(graph=supportGraph()){return balls.map(b=>({scoop:b.id,cones:cones.filter(c=>seated(b,c)&&graph.grounded.has(c)).map(c=>c.id)}));}
 e.goal=()=>lifted&&touched.size>=2&&e.empty()&&e.quiet([...cones,...balls],3,.15)&&relations().every(r=>r.cones.length>0);
 e.diagnostics=()=>{const graph=supportGraph();return {relations:relations(graph),groundedObjects:[...graph.grounded].map(o=>o.id),supportLinks:graph.links,touchedCones:[...touched],lifted,contactAudit:{maxPenetrationMm:maxPenetration,pair:penetrationPair},dimensions:{scoopDiameter:50,coneHeight:65,mouthOutside:45,mouthInside:41,baseOutside:23,wall:2},physicalRuleNote:'Two-cone recovery is checked against real trajectory; no force/time/required-pinch threshold.'};};
 e.publicText=()=> 'Recover the pink scoop with two cones. Scoops remain free objects; empty hands and stable support finish the recovery.';
 e.interface.controls.moveDuration={label:'Movement duration (seconds)',note:'Leave blank for ordinary automatic speed; each request is one continuous movement.'};
 e.simulate(3);return e.interface;
}};
