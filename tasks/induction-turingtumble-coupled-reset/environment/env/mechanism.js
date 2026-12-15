import M from './vendor/matter.js';
import {getVertexSets} from './profiles.js';
export const P=68, R=10, LIMIT=Math.PI/2, STACK=14, TOOTH=8;
export const TRAY={left:1.5*P,right:8.5*P,wallWidth:8,wallHeight:P,wallY:12.05*P,floorY:12.5*P,floorHeight:8};
TRAY.mouth=TRAY.wallY-TRAY.wallHeight/2;
// Ten-sided Matter circle: maximum radial deficit plus 0.1 px solver slop.
const CONTACT_EPS=R*(1-Math.cos(Math.PI/10))+.1;
const insideTrayX=x=>x-R>=TRAY.left+TRAY.wallWidth/2-CONTACT_EPS&&x+R<=TRAY.right-TRAY.wallWidth/2+CONTACT_EPS;
const insideTray=(x,y)=>insideTrayX(x)&&y-R>=TRAY.mouth-CONTACT_EPS&&y+R<=TRAY.floorY-TRAY.floorHeight/2+CONTACT_EPS;
const {Engine,Body,Bodies,Composite,Vertices,Constraint,Vector}=M;
export function profile(type,flip=false){if(type==='Washer')return Array.from({length:24},(_,i)=>{const a=i*Math.PI/12,b=(i+1)*Math.PI/12;return [[.17,a],[.17,b],[.07,b],[.07,a]].map(([r,t])=>({x:r*P*Math.cos(t),y:r*P*Math.sin(t)}));});return (getVertexSets(type)??[]).map(v=>v.map(q=>({x:q.x*(flip?-1:1),y:q.y})));}
// Sphere/extruded-profile contact in the board's fixed marble plane.
// The SAT proxy is the actual spherical cross-section nearest the profile,
// and shares the original dynamic body, mass and contact impulses.
const planarCollision=M.Collision.collides,sectionCache=new WeakMap();
M.Collision.collides=function(a,b,pairs){
 const ap=a.parent??a,bp=b.parent??b;
 const ball=ap.plugin.ball!==undefined?ap:bp.plugin.ball!==undefined?bp:null;
 const solid=ball===ap?bp:ap,band=solid?.plugin.depth;
 if(!ball||!band)return planarCollision(a,b,pairs);
 const z=ball.plugin.z??26,d=Math.max(band[0]-z,z-band[1],0),radius=ball.circleRadius??R;
 if(d>=radius)return null;if(d<=0)return planarCollision(a,b,pairs);
 const scale=Math.sqrt(radius*radius-d*d)/radius;
 let cache=sectionCache.get(ball);if(!cache){cache=new Map();sectionCache.set(ball,cache);}
 let proxy=cache.get(scale);if(!proxy){proxy=Object.create(ball);proxy.vertices=ball.vertices.map((v,i)=>{const q={index:v.index,body:ball,isInternal:v.isInternal};Object.defineProperties(q,{x:{get:()=>ball.position.x+(ball.vertices[i].x-ball.position.x)*scale},y:{get:()=>ball.position.y+(ball.vertices[i].y-ball.position.y)*scale}});return q;});cache.set(scale,proxy);}
 proxy.axes=ball.axes;return planarCollision(ball===ap?proxy:a,ball===bp?proxy:b,pairs);
};
export function makeBody(type,x,y,angle=0,flip=false){
 const polys=profile(type,flip);const pieces=polys.map(vertices=>{Vertices.clockwiseSort(vertices);return Body.create({position:Vertices.centre(vertices),vertices});});
 const b=Body.create({parts:pieces,friction:.03,frictionStatic:.03,density:.1,restitution:type==='Crossover'?.5:.06,collisionFilter:{category:1,mask:4}});
 b.position.x=b.positionPrev.x=0;b.position.y=b.positionPrev.y=0;Body.setPosition(b,{x,y});Body.setAngle(b,angle);return b;
}
export function initialParts(seed=1){
 const a=[];const add=(id,type,c,r,dir=1,stack=0)=>a.push({id,type,c,r,dir,stack,angle:type==='Bit'||type==='Gearbit'?(dir===1?LIMIT:0):0,placed:true});
 // A previously played machine: memory positions are ordinary stable states.
 add('a0','Gearbit',3,0,1);add('b0','Gearbit',2,1,1);add('c0','Gearbit',4,1,-1,1);add('d0','Gearbit',5,2,-1,1);
 add('g0','Gear',3,1);add('gt','Gear',4,2,1,1);add('q0','Bit',4,3,-1);
 add('a1','Gearbit',5,4,-1);add('b1','Gearbit',4,5,-1);add('c1','Gearbit',6,5,-1,1);add('d1','Gearbit',7,6,-1,1);
 add('g1','Gear',5,5);add('g2','Gear',7,5,1,1);add('q1','Bit',6,7,1);
 add('s0','Bit',8,1,1);add('s1','Bit',9,2,-1);add('stop','Interceptor',10,3);
 const ramps=[[2,3,1],[2,5,-1],[1,6,1],[2,7,1],[3,8,-1],[2,9,1],[3,10,-1],
 [3,6,1],[4,7,1],[6,9,1],[7,10,1],[4,9,-1],[6,7,1],
 [7,0,1],[7,2,1],[8,3,-1],[7,4,1],[8,5,1],[9,6,-1],[8,7,-1],[7,8,-1],[5,10,-1]];
 // (6,7) is occupied by Q1; the carry exits directly to (7,8).
 ramps.filter(([c,r])=>!(c===6&&r===7)).forEach(([c,r,dir],i)=>add('r'+i,'Ramp',c,r,dir));
 [[3,4],[5,8],[6,9],[7,8]].forEach(([c,r],i)=>add('x'+i,'Crossover',c,r));
 // The final common crossover replaces a same-location route ramp.
 for(const [c,r]of [[6,9],[7,8]]){const i=a.findIndex(p=>p.type==='Ramp'&&p.c===c&&p.r===r);if(i>=0)a.splice(i,1);}
 add('carry0','Ramp',8,9,1);add('carry1','Ramp',9,10,-1);
 add('bridge0','Crossover',-2,3);a.at(-1).placed=false;
 add('bridge1','Crossover',-2,5);a.at(-1).placed=false;
 add('probeCup','Interceptor',-2,7);a.at(-1).placed=false;
 if(seed%2===0)for(const p of a){p.c=10-p.c;p.dir=-p.dir;if(p.type==='Bit'||p.type==='Gearbit')p.angle=LIMIT-p.angle;}
 // Native rubber washers stay on their pegs when a component is lifted.
 const supports=a.filter(p=>p.stack>0);
 for(const q of supports)for(let k=0;k<3;k++)add(q.id+'w'+k,'Washer',q.c,q.r);
 return a;
}
export function meshes(parts){
 const list=parts.filter(p=>p.placed&&(p.type==='Gear'||p.type==='Gearbit'));const links=[];
 for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++){
  const a=list[i],b=list[j],d=Math.hypot(a.c-b.c,a.r-b.r)*P;
  const overlap=TOOTH-Math.abs((a.stack-b.stack)*STACK);
  if(Math.abs(d-P)<.6&&overlap>1)links.push([a.id,b.id]);
 }
 return links;
}
export function createMechanism(seed=1){
 const engine=Engine.create({positionIterations:10,velocityIterations:8,constraintIterations:4});engine.gravity.y=1;
 const s={seed,time:0,parts:initialParts(seed),balls:[],hoppers:{blue:8,red:8},trace:[],arrivals:[],arrivalEvents:[],held:null,view:{yaw:6,pitch:7,zoom:1},phase:'active',started:false,disturbed:false,contacts:[],history:[],nextId:0};
 const nodes=new Map(),ballNodes=new Map();let groups=[],leverClock={blue:0,red:0};
 const side=seed%2===0?-1:1,blueCol=side===1?3:7,redCol=10-blueCol;
 function part(id){return s.parts.find(p=>p.id===id);}
 function depth(p){if(p.type==='Washer'){const k=s.parts.filter(w=>w.type==='Washer'&&w.placed&&w.c===p.c&&w.r===p.r).findIndex(w=>w.id===p.id);return [.04*P+k*STACK/3,.04*P+(k+1)*STACK/3];}return [.15*P+p.stack*STACK,.45*P+p.stack*STACK];}
 function build(p){
  if(p.type==='Gear'||!p.placed)return;
  const b=makeBody(p.type,p.c*P,p.r*P,p.angle,p.type==='Ramp'&&p.dir<0);b.plugin.part=p.id;b.plugin.depth=depth(p);
  const node={body:b,bias:null};
  if(p.type==='Ramp'){
   const f=p.dir<0;node.bias=Constraint.create({bodyA:b,pointA:{x:f?32:-32,y:-32},pointB:{x:p.c*P+(f?32:-32),y:p.r*P},stiffness:.001,damping:.1});Composite.add(engine.world,node.bias);
  }else if(p.type==='Bit'||p.type==='Gearbit'){
   node.bias=Constraint.create({bodyA:b,pointA:Vector.rotate({x:-32,y:-32},p.angle),pointB:{x:p.c*P,y:p.r*P+32},stiffness:p.type==='Bit'?.002:.0005,damping:.3});Composite.add(engine.world,node.bias);
  }else Body.setStatic(b,true);
  Composite.add(engine.world,b);nodes.set(p.id,node);
 }
 function removeBody(id){const n=nodes.get(id);if(n){Composite.remove(engine.world,n.body);if(n.bias)Composite.remove(engine.world,n.bias);nodes.delete(id);}}
 function regroup(){
  for(const p of s.parts)if(p.type!=='Washer'&&p.placed)p.stack=s.parts.filter(w=>w.type==='Washer'&&w.placed&&w.c===p.c&&w.r===p.r).length/3;
  for(const [id,n]of nodes)n.body.plugin.depth=depth(part(id));
  const list=s.parts.filter(p=>p.placed&&(p.type==='Gear'||p.type==='Gearbit'));const adjacency=new Map(list.map(p=>[p.id,[]]));
  for(const[a,b]of meshes(s.parts)){adjacency.get(a).push(b);adjacency.get(b).push(a);}const seen=new Set();groups=[];
  for(const p of list){if(seen.has(p.id))continue;const group=[],todo=[p.id];while(todo.length){const id=todo.pop();if(seen.has(id))continue;seen.add(id);group.push(id);todo.push(...adjacency.get(id));}groups.push(group);}
 }
 s.parts.forEach(build);regroup();
 for(let r=0;r<=10;r++)for(let c=0;c<=10;c++){const pin=Bodies.circle(c*P,r*P,((c+r)%2===1?.065:.045)*P,{isStatic:true,friction:.03,collisionFilter:{category:1,mask:4}});pin.plugin.depth=[-.105*P,.645*P];Composite.add(engine.world,pin);}
 // Native lower rocking bars: actual collision triggers the corresponding
 // mechanical hopper linkage. The surfaces also guide balls into the tray.
 const left=Bodies.rectangle(2.1*P,11.15*P,4.8*P,10,{isStatic:true,angle:.23,friction:.005,frictionStatic:.005,collisionFilter:{category:1,mask:4}});
 const right=Bodies.rectangle(7.9*P,11.15*P,4.8*P,10,{isStatic:true,angle:-.23,friction:.005,frictionStatic:.005,collisionFilter:{category:1,mask:4}});
 left.plugin.lever=side===1?'blue':'red';right.plugin.lever=side===1?'red':'blue';Composite.add(engine.world,[left,right,Bodies.rectangle((TRAY.left+TRAY.right)/2,TRAY.floorY,TRAY.right-TRAY.left,TRAY.floorHeight,{isStatic:true,collisionFilter:{category:1,mask:4}}),Bodies.rectangle(TRAY.left,TRAY.wallY,TRAY.wallWidth,TRAY.wallHeight,{isStatic:true,collisionFilter:{category:1,mask:4}}),Bodies.rectangle(TRAY.right,TRAY.wallY,TRAY.wallWidth,TRAY.wallHeight,{isStatic:true,collisionFilter:{category:1,mask:4}})]);
 function touch(){if(s.started)s.disturbed=true;}
 function release(color,at=null){if(s.hoppers[color]<=0)return false;s.hoppers[color]--;const c=color==='blue'?blueCol:redCol;
  const pos=at??{x:c*P-side*22,y:-.75*P};const b=Bodies.circle(pos.x,pos.y,R,{density:.008,friction:.03,frictionStatic:.03,restitution:.02,collisionFilter:{category:4,mask:1|4}});
  b.plugin.ball=s.nextId;b.plugin.z=26;Body.setVelocity(b,{x:at?0:side*.7,y:0});const item={id:s.nextId++,color,x:pos.x,y:pos.y,z:26,mode:'moving',settled:0,hit:[]};s.balls.push(item);ballNodes.set(item.id,b);Composite.add(engine.world,b);return true;
 }
 function recollect(){for(const b of ballNodes.values())Composite.remove(engine.world,b);ballNodes.clear();s.balls=[];s.hoppers={blue:8,red:8};s.trace=[];s.arrivals=[];s.arrivalEvents=[];s.started=false;s.disturbed=false;leverClock={blue:0,red:0};s.phase='active';}
 function setAngle(p,target){const delta=target-p.angle;const group=groups.find(g=>g.includes(p.id))??[p.id];const bits=group.map(part).filter(x=>x.type==='Bit'||x.type==='Gearbit');
  const lo=Math.max(...bits.map(x=>-x.angle)),hi=Math.min(...bits.map(x=>LIMIT-x.angle));const d=Math.max(lo,Math.min(hi,delta));
  for(const q of bits){q.angle+=d;const n=nodes.get(q.id);if(n){Body.setAngle(n.body,q.angle);Body.setAngularVelocity(n.body,0);}}
  for(const id of group){const q=part(id);if(q.type==='Gear')q.angle+=d;}return d;
 }
 function submit(a){
  if(a.action==='wait')return {accepted:true};
  if(a.action==='look'){s.view.yaw=Math.max(-75,Math.min(75,s.view.yaw+(a.yaw??0)));s.view.pitch=Math.max(-20,Math.min(45,s.view.pitch+(a.pitch??0)));s.view.zoom=Math.max(.7,Math.min(1.8,s.view.zoom+(a.zoom??0)));return {accepted:true};}
  if(a.action==='refill'){recollect();return {accepted:true};}
  if(a.action==='start'){const color=a.color??'blue';if(s.hoppers[color]<=0)return{accepted:false,error:'This hopper is empty.'};if(!s.started){if(s.balls.length)return{accepted:false,error:'Reload the trial balls before an autonomous run.'};s.started=true;s.disturbed=false;s.trace=[];}else s.disturbed=true;return {accepted:release(color)};}
  if(a.action==='probe'){const accepted=release(a.color??'blue',{x:a.column*P,y:a.row*P});if(accepted)touch();return {accepted};}
  const p=part(a.part??s.held);if(!p)return {accepted:false,error:'Select a part first.'};
  if(a.action==='turn'){
   if(p.type==='Bit'||p.type==='Gearbit'||p.type==='Gear'){const linked=(groups.find(g=>g.includes(p.id))??[p.id]).map(part).find(q=>q.type==='Bit'||q.type==='Gearbit');const delta=setAngle(p,p.type==='Gear'?p.angle+(linked?.angle>LIMIT/2?-LIMIT:LIMIT):p.angle>LIMIT/2?0:LIMIT);if(p.placed&&Math.abs(delta)>1e-9)touch();return {accepted:true};}
   if(p.type==='Ramp'){p.dir*=-1;removeBody(p.id);build(p);if(p.placed)touch();return {accepted:true};}return {accepted:false,error:'This part does not tip.'};
  }
  if(a.action==='pick'){if(s.held)return {accepted:false,error:'A part is already held.'};if(p.type==='Washer'&&s.parts.some(q=>q.type!=='Washer'&&q.placed&&q.c===p.c&&q.r===p.r))return{accepted:false,error:'Lift the part from this peg first.'};if(p.placed)touch();s.held=p.id;p.placed=false;removeBody(p.id);regroup();return {accepted:true};}
  if(a.action==='place'){const c=a.column,r=a.row;if(!Number.isInteger(c)||!Number.isInteger(r)||c<0||c>10||r<0||r>10)return{accepted:false,error:'Choose a board peg.'};
   if(p.type!=='Gear'&&p.type!=='Washer'&&(c+r)%2!==1)return{accepted:false,error:'This small peg fits a red gear only.'};if(s.parts.some(q=>q.id!==p.id&&q.type!=='Washer'&&q.placed&&q.c===c&&q.r===r))return{accepted:false,error:'The peg is occupied.'};p.c=c;p.r=r;p.placed=true;p.stack=s.parts.filter(w=>w.type==='Washer'&&w.placed&&w.c===c&&w.r===r).length/3;build(p);s.held=null;regroup();touch();return{accepted:true};}
  if(a.action==='park'){p.c=side===1?-2:12;p.r=a.row??5;p.placed=false;removeBody(p.id);s.held=null;regroup();return{accepted:true};}
  return {accepted:false,error:'Unknown action.'};
 }
 function advance(dt){for(let elapsed=0;elapsed<dt-1e-9;){const h=Math.min(1/240,dt-elapsed);elapsed+=h;s.time+=h;
  const old=new Map();for(const[p,n]of nodes)old.set(p,n.body.angle);
  Engine.update(engine,h*1000);
  const contacts=new Map();s.contacts=[];
  for(const pair of engine.pairs.collisionActive){let a=pair.bodyA.parent,b=pair.bodyB.parent;if(a.plugin.ball!==undefined)[a,b]=[b,a];if(b.plugin.ball===undefined)continue;const item=s.balls.find(x=>x.id===b.plugin.ball);if(!item||!['moving','caught','collecting','tray'].includes(item.mode))continue;
   if(a.plugin.part){const id=a.plugin.part;if(part(id).type==='Crossover'&&!item.crossEntry?.[id]){item.crossEntry??={};item.crossEntry[id]=Math.sign(a.position.x-b.position.x)||Math.sign(b.velocity.x)||1;}if(!contacts.has(id))contacts.set(id,[]);contacts.get(id).push({ball:b,item,tangent:pair.collision.tangent});s.contacts.push([id,item.id]);if(item.hit.at(-1)!==id){item.hit.push(id);s.history.push({t:s.time,ball:item.id,part:id});}}
   if(a.plugin.lever&&!item.scored&&s.started){item.scored=true;s.trace.push(item.color);leverClock[a.plugin.lever]=.1;item.mode='collecting';item.order=s.trace.length-1;}
  }
  // Native cup surfaces are slightly sloped in depth. Their 2D projection
  // contains flat tangents; add only a contact tangent gravity term there.
  // This is the same dimensional reduction used in ttsim, never a route map.
  for(const[id,cs]of contacts){const p=part(id),n=nodes.get(id);if(!n)continue;for(const c of cs){let sign=0;const y=c.ball.position.y-p.r*P;
    if(p.type==='Ramp'&&Math.abs(n.body.angle)<.4)sign=p.dir;
    else if(p.type==='Bit'){if(n.body.angle<.16)sign=y>0?-1:1;else if(n.body.angle>LIMIT-.16)sign=y>0?1:-1;}
    else if(p.type==='Gearbit'&&y<0){if(n.body.angle<.35)sign=1;else if(n.body.angle>LIMIT-.35)sign=-1;}
    else if(p.type==='Crossover')sign=c.item.crossEntry?.[id]??Math.sign(c.ball.velocity.x);
    if(sign&&Math.abs(c.tangent.y)<.4&&Math.abs(c.ball.velocity.x)<2)Body.applyForce(c.ball,c.ball.position,{x:sign*.0007*c.ball.mass*(p.type==='Crossover'&&y<0?8:1),y:0});
   }}
  // A rigid gear constraint transfers measured angular movement through
  // tooth contacts at the actual mounted depth. Disconnected planes do not
  // exchange torque. Opposed end stops can jam a connected train.
  for(const group of groups){const ids=group.filter(id=>nodes.has(id));if(ids.length===0)continue;const inertia=ids.reduce((z,id)=>z+nodes.get(id).body.inertia,0);
   let delta=ids.reduce((z,id)=>z+(nodes.get(id).body.angle-old.get(id))*nodes.get(id).body.inertia,0)/inertia;
   const omega=ids.reduce((z,id)=>z+nodes.get(id).body.angularVelocity*nodes.get(id).body.inertia,0)/inertia;
   const lo=Math.max(...ids.map(id=>-old.get(id))),hi=Math.min(...ids.map(id=>LIMIT-old.get(id)));delta=Math.max(lo,Math.min(hi,delta));
   for(const id of ids){const n=nodes.get(id),a=old.get(id)+delta;Body.setAngle(n.body,a);Body.setAngularVelocity(n.body,a<=1e-6||a>=LIMIT-1e-6?0:omega);part(id).angle=a;}
   for(const id of group){const p=part(id);if(p.type==='Gear')p.angle+=delta;}
  }
  for(const[id,n]of nodes){const p=part(id);Body.setPosition(n.body,{x:p.c*P,y:p.r*P});Body.setVelocity(n.body,{x:0,y:0});if(p.type==='Ramp'){const a=p.dir*Math.max(0,Math.min(LIMIT,p.dir*n.body.angle));if(a!==n.body.angle){Body.setAngle(n.body,a);Body.setAngularVelocity(n.body,0);}p.angle=a;}if(p.type==='Bit'){const a=Math.max(0,Math.min(LIMIT,n.body.angle));if(a!==n.body.angle){Body.setAngle(n.body,a);Body.setAngularVelocity(n.body,0);}p.angle=a;}}
  for(const item of s.balls){const b=ballNodes.get(item.id);if(!b)continue;const previousY=item.y;item.x=b.position.x;item.y=b.position.y;item.z=26;
   const cup=s.parts.find(q=>q.placed&&q.type==='Interceptor'&&contacts.get(q.id)?.some(c=>c.item===item)&&Math.abs(item.x-q.c*P)<32&&item.y>q.r*P-32&&item.y<q.r*P+4);
   if(cup&&b.speed<.25)item.settled+=h;else item.settled=0;if(item.settled>.3){item.mode='caught';item.cup=cup.id;}else if(item.mode==='caught'){item.mode='moving';delete item.cup;}if(s.started&&item.arrival===undefined&&previousY-R<TRAY.mouth&&item.y-R>=TRAY.mouth&&insideTrayX(item.x)){item.arrival=s.time;s.arrivals.push(item.color);s.arrivalEvents.push({ball:item.id,color:item.color,t:s.time});}
   if(item.arrival!==undefined)item.mode=insideTray(item.x,item.y)&&b.speed<.35?'tray':'collecting';
   if(item.y>13*P||item.x<-P||item.x>11*P){item.mode='lost';Composite.remove(engine.world,b);ballNodes.delete(item.id);}
  }
  for(const color of ['blue','red'])if(leverClock[color]>0){leverClock[color]-=h;if(leverClock[color]<=0)release(color);}
  const target=['blue','red','blue','blue','red','blue','blue','blue','blue'];
  if(s.started&&!s.disturbed&&s.arrivals.length===target.length&&s.arrivals.every((x,i)=>x===target[i])&&s.balls.length===10&&s.balls.at(-1).color==='red'&&s.balls.at(-1).mode==='caught'&&s.balls.at(-1).cup&&s.balls.filter(x=>x.mode==='tray').length===9&&!s.balls.some(x=>x.mode==='moving'||x.mode==='lost'||x.mode==='collecting'))s.phase='success';
 }}
 return {s,submit,advance,status:()=>({phase:s.phase,termination:s.phase==='success'?'success':null}),snapshot:()=>structuredClone({...s,links:meshes(s.parts),groups}),part};
}
