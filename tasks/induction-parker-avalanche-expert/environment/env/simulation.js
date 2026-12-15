import R from './vendor/rapier.mjs';import geometry from './geometry.json' with{type:'json'};
await R.init();
export const defaults={pitch:1.10,rowPitch:3.2,rows:[4.8,1.6,-1.6,-4.8],ballR:.34,gateZ:.48,gateThickness:.09,gateDensity:1.2,ballDensity:1,friction:.35,gateFriction:.05,restitution:.03,damping:.07,wallHalf:.065,recess:.04,recessY:1.36,recessHalf:.43,dividerTop:-.82,marbleDiameterMetres:.016,h:1/2400};
export function createSimulation(options={}){
 const p={...defaults,...options};p.metresPerUnit=p.marbleDiameterMetres/(2*p.ballR);p.g=9.81/p.metresPerUnit;
 let world=new R.World({x:0,y:-p.g*Math.SQRT1_2,z:-p.g*Math.SQRT1_2});world.timestep=p.h;world.numSolverIterations=16;world.numInternalPgsIterations=4;world.integrationParameters.maxCcdSubsteps=4;world.integrationParameters.normalizedAllowedLinearError=.0001;
 let fixed=world.createRigidBody(R.RigidBodyDesc.fixed());const parts=[],gates=[];let balls=[],time=0,acc=0,nextId=0,held=null,motion=null,sweepStops=0;const trayHandles=new Set();
 function box(x,y,z,hx,hy,hz,color='#354d99',q=null){if(hy<=0||hx<=0)return;const c=R.ColliderDesc.cuboid(hx,hy,hz).setTranslation(x,y,z).setFriction(p.friction).setRestitution(p.restitution);if(q)c.setRotation(q);const collider=world.createCollider(c,fixed);parts.push({x,y,z,hx,hy,hz,color,q});return collider;}
 box(0,0,-.12,4.6,8.3,.12,'#21316b');for(const x of [-4.45,4.45])box(x,0,.42,.065,8.3,.42);box(0,-8.2,.42,4.5,.07,.42);
 // Each thin wall segment is genuinely shared by both neighboring gates.
 // Symmetric shallow recesses reduce thickness rather than moving the wall in contradictory directions.
 function wall(x,low,high,headY){const lo=Math.max(low,headY+p.recessY-p.recessHalf),hi=Math.min(high,headY+p.recessY+p.recessHalf);
  if(lo>=hi){box(x,(low+high)/2,.42,p.wallHalf,(high-low)/2,.42);return;}
  box(x,(low+lo)/2,.42,p.wallHalf,(lo-low)/2,.42);box(x,(lo+hi)/2,.42,Math.max(.005,p.wallHalf-p.recess),(hi-lo)/2,.42);box(x,(hi+high)/2,.42,p.wallHalf,(high-hi)/2,.42);
 }
 // Outer rails bound the eight lanes. Internal separator segments alternate between the four rows.
 for(let row=0;row<4;row++){
  const y=p.rows[row],xs=row%2===0?[-3,-1,1,3]:[-2,0,2];
  const high=row===0?8.1:p.rows[row-1]+p.dividerTop;
  const low=y+p.dividerTop;
  for(const k of xs)wall(k*p.pitch,low,high,y);
 }
 // Final staggered separator segments also provide the last-row tail stops.
 for(const k of [-3,-1,1,3])wall(k*p.pitch,-8.1,p.rows[3]+p.dividerTop,-20);
 let id=0;
 for(let row=0;row<4;row++)for(const k of row%2===0?[-2,0,2]:[-3,-1,1,3]){
  const x=k*p.pitch,y=p.rows[row],sign=(p.initialHeads?.[id]??(id%2===0?1:-1)),angle=-sign*.44;
  const body=world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(x,y,p.gateZ).setRotation({x:0,y:0,z:Math.sin(angle/2),w:Math.cos(angle/2)}).setAngularDamping(p.damping).setCcdEnabled(true).setCanSleep(true));
  for(const part of geometry.convexParts){const vertices=[];for(const z of [-p.gateThickness/2,p.gateThickness/2])for(const[vx,vy]of part)vertices.push(vx,vy,z);world.createCollider(R.ColliderDesc.convexHull(new Float32Array(vertices)).setDensity(p.gateDensity).setFriction(p.gateFriction).setRestitution(p.restitution),body);}
  const joint=world.createImpulseJoint(R.JointData.revolute({x,y,z:p.gateZ},{x:0,y:0,z:0},{x:0,y:0,z:1}),fixed,body,true);joint.setContactsEnabled(true);gates.push({id:id++,row,x,y,body});
 }
 function step(dt=.25){acc+=dt;while(acc>=p.h-1e-12){if(motion){const m=motion;m.elapsed+=p.h;const u=m.elapsed>=.25-1e-9?1:m.elapsed/.25,desired={x:m.start.x+(m.target.x-m.start.x)*u,y:m.start.y+(m.target.y-m.start.y)*u,z:m.start.z+(m.target.z-m.start.z)*u},old=m.body.translation(),delta={x:desired.x-old.x,y:desired.y-old.y,z:desired.z-old.z};const hit=world.castShape(old,{x:0,y:0,z:0,w:1},delta,new R.Ball(p.ballR),.001,1,false,undefined,undefined,undefined,m.body);if(hit){const f=Math.max(0,hit.time_of_impact-1e-4);m.body.setNextKinematicTranslation({x:old.x+delta.x*f,y:old.y+delta.y*f,z:old.z+delta.z*f});motion=null;sweepStops++;}else{m.body.setNextKinematicTranslation(desired);if(u===1)motion=null;}}world.step();acc-=p.h;time+=p.h;}return snapshot();}
 function snapshot(){return{time,held,moving:!!motion,sweepStops,gates:gates.map(g=>{const q=g.body.rotation();return{id:g.id,row:g.row,home:[g.x,g.y],angle:2*Math.atan2(q.z,q.w),p:g.body.translation(),q,w:g.body.angvel()}}),balls:balls.map(b=>({id:b.id,color:b.color,inHand:inTray(b),collected:b.collected,p:b.body.translation(),v:b.body.linvel()}))};}
 function output(){return balls.filter(b=>!b.collected&&Math.abs(b.body.translation().x)<4.4&&b.body.translation().y<-7.1&&b.body.translation().y>-8.3&&b.body.translation().z>.25&&b.body.translation().z<1.1).map(b=>({id:b.id,color:b.color}));}
 function trayCoordinates(b){const a=b.body.translation();return{x:a.x-6,u:(a.y-5.255-(a.z-3.145))*Math.SQRT1_2,n:(a.y-5.255+a.z-3.145)*Math.SQRT1_2};}
 function inTray(b){if(!b.body||held===b.id)return false;const c=trayCoordinates(b),v=b.body.linvel();if(Math.abs(c.x)>.78||Math.abs(c.u)>3.28||c.n<.35||Math.hypot(v.x,v.y,v.z)>.08)return false;
  const visited=new Set();function supported(ball){if(visited.has(ball.id))return false;visited.add(ball.id);let yes=false;const bc=ball.body.collider(0);world.contactPairsWith(bc,other=>{let touch=false;world.contactPair(bc,other,m=>{for(let i=0;i<m.numContacts();i++)if(m.contactDist(i)<.006)touch=true;});if(!touch)return;if(trayHandles.has(other.handle)){yes=true;return;}const o=balls.find(t=>t.body?.collider(0).handle===other.handle);if(o&&held!==o.id&&trayCoordinates(o).n<trayCoordinates(ball).n-.02&&supported(o))yes=true;});return yes;}return supported(b);}
 function addSupplies(colors=['G','O','Y','Y','Y','Y']){const q={x:Math.sin(-Math.PI/8),y:0,z:0,w:Math.cos(Math.PI/8)};function part(x,v,n,hx,hv,hn){trayHandles.add(box(6+x,5.255+(v+n)*Math.SQRT1_2,3.145+(-v+n)*Math.SQRT1_2,hx,hv,hn,'#86674c',q).handle);}part(0,0,0,.8,3.3,.04);for(const x of[-.8,.8])part(x,0,.27,.045,3.3,.27);for(const v of[-3.3,3.3])part(0,v,.27,.8,.045,.27);for(let i=0;i<colors.length;i++){const v=2.75-i*1.1,n=.384,body=world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(6,5.255+(v+n)*Math.SQRT1_2,3.145+(-v+n)*Math.SQRT1_2).setCcdEnabled(true));world.createCollider(R.ColliderDesc.ball(p.ballR).setDensity(p.ballDensity).setFriction(p.friction).setRestitution(p.restitution),body);balls.push({id:nextId++,color:colors[i],body,collected:false});}}
 function addHeader(triangles){for(const t of triangles){const v=[];for(const z of [.92,1.06])for(const [x,y] of t)v.push(x,y,z);world.createCollider(R.ColliderDesc.convexHull(new Float32Array(v)).setFriction(p.friction).setRestitution(p.restitution),fixed);}return triangles;}
 function grasp(id){if(held!==null)return false;const b=balls.find(b=>b.id===id);if(!b)return false;held=id;b.body.setBodyType(R.RigidBodyType.KinematicPositionBased,true);b.body.setLinvel({x:0,y:0,z:0},true);b.body.setAngvel({x:0,y:0,z:0},true);return true;}
 function move(a){if(held===null||motion)return false;const b=balls.find(b=>b.id===held);const start={...b.body.translation()};motion={body:b.body,start,target:{x:start.x+(a.dx??0),y:start.y+(a.dy??0),z:start.z+(a.dz??0)},elapsed:0};return true;}
 function releaseHeld(){if(held===null||motion)return false;const b=balls.find(b=>b.id===held);b.body.setBodyType(R.RigidBodyType.Dynamic,true);b.body.setLinvel({x:0,y:0,z:0},true);held=null;return true;}
 function restore(s){world.free();world=R.World.restoreSnapshot(s.bytes);time=s.time;acc=s.acc;nextId=s.nextId;fixed=world.getRigidBody(s.fixedHandle);gates.forEach((g,i)=>g.body=world.getRigidBody(s.gateHandles[i]));balls=s.ballMeta.map(b=>({...b,body:world.getRigidBody(b.handle)}));}
 return{p,geometry,parts,gates,get balls(){return balls},get world(){return world},get held(){return held},get motion(){return motion},step,snapshot,output,restore,addSupplies,addHeader,inTray,trayCoordinates,grasp,move,releaseHeld,destroy:()=>world.free()};
}
