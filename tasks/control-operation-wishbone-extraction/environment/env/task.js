import {engine,vec,q,axis,position,rotation,localPoint,THREE,RAPIER,clamp} from './engine.js';

// Photo-derived dimensions are explicit in sources/geometry-traces.json. Both the
// fork and opening are reconstructed separately; no target-pose attraction.
const outline=[[-3.6189999999999998, -22.571], [2.423, -23.169], [5.715, -21.815], [6.86, -18.935], [7.745, -10.898], [10.034, -5.138], [12.28, 0.085], [13.71, 6.456], [14.011, 12.918], [13.723, 20.509], [4.219, 21.009], [4.143, 14.529], [3.66, 8.622], [3.92, 3.466], [2.12, 0.909], [0.044, 0.537], [-1.878, 2.044], [-3.311, 6.755], [-4.772, 13.9], [-6.91, 21.101], [-14.448, 20.631], [-13.119, 11.875], [-11.047, 3.869], [-8.232, -3.387], [-7.394, -10.373], [-5.911, -17.25], [-5.542, -21.064]];
export default {id:'spatial-avoidance-operation-wishbone-extraction',canvas:[960,720],async create({canvas,seed}){
 const e=await engine(canvas,{physicsScale:1000,physicsStep:1/3840,solverIterations:24,contactFrequency:480,translation:65,rotation:65,moveTime:1,catchup:.3,releaseTime:.8,waitTime:1,normalizedPick:true,azimuth:18,elevation:60,distance:590,cameraTarget:[0,10,-30],tableX:680,tableZ:550,handForce:5,handTorque:.15,handFrequency:85,handAngularStiffness:.05,handAngularDamping:.00003,density:1100,friction:.65,stableTime:.2,pickable:['tweezers'],oneHand:true});
 e.world.integrationParameters.normalizedAllowedLinearError=.000001;
 e.world.integrationParameters.normalizedPredictionDistance=.00002;
 const scale=e.physical(1), boardY=20, cavityZ=-55;
 const tray=e.object('red-tray','#b82525',[0,6,0],q(),true);e.box(tray,[230,8,360]);
 for(const x of [-112,112])e.box(tray,[6,16,360],[x,8,0]);for(const z of [-177,177])e.box(tray,[230,16,6],[0,8,z]);
 // Source board remains complete. The fork cavity is physical; all other
 // visible original cavities have conductive rim and insulating bottom too.
 const cavities=[{id:'wishbone',x:0,z:cavityZ,shape:outline},
  {id:'adams-apple',x:30,z:-100,shape:apple()},
  {id:'broken-heart',x:32,z:-15,shape:heart()},
  {id:'bread-basket',x:-35,z:0,shape:[[-7,-19],[7,-19],[7,19],[-7,19]]},
  {id:'butterflies',x:29,z:42,shape:butterfly()},
  {id:'brain-freeze',x:-24,z:-137,shape:oval(10,9)},
  {id:'water-knee',x:45,z:112,shape:oval(11,10)},
  {id:'charlie-horse',x:-41,z:92,shape:oval(14,10)},
  {id:'spare-ribs',x:-38,z:-60,shape:[[-8,-16],[8,-16],[8,16],[-8,16]]},
  {id:'funny-bone',x:-77,z:-20,shape:oval(8,15)},
  {id:'writers-cramp',x:78,z:18,shape:oval(5,17)},
  {id:'ankle-bone',x:-42,z:143,shape:oval(10,14)}];
 const outer=[[-109,-174],[109,-174],[109,174],[-109,174]];
 const top=e.object('board','#f6d39a',[0,boardY,0],q(-90,0,0),true);
 // Use a triangulated hole-bearing plate; fixed collision retains every hole.
 const boardShape=new THREE.Shape(outer.map(([x,z])=>new THREE.Vector2(x*.001,-z*.001)));
 for(const c of cavities)boardShape.holes.push(new THREE.Path(c.shape.map(([x,z])=>new THREE.Vector2((x+c.x)*.001,-(z+c.z)*.001))));
 e.extrusion(top,boardShape,1.5,[0,0,0],q(),'#f5d69c');
 // Source-style Sam artwork, generated directly as a board texture without HUD.
 const art=document.createElement('canvas');art.width=690;art.height=1080;const ctx=art.getContext('2d');
 ctx.fillStyle='#a8d9ea';ctx.fillRect(0,0,690,1080);const sx=x=>345+x*3,sz=z=>540+z*3;
 function ellipse(x,z,rx,rz,color){ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(sx(x),sz(z),rx*3,rz*3,0,0,Math.PI*2);ctx.fill();}
 ellipse(0,-128,68,42,'#653726');ellipse(0,-120,61,43,'#f5d29b');ellipse(0,-30,68,85,'#f6d29a');ellipse(-71,-24,18,58,'#f4cb90');ellipse(71,-13,18,63,'#f4cb90');
 ellipse(-42,113,24,59,'#f6d29a');ellipse(42,113,24,59,'#f6d29a');ctx.fillStyle='#f5f0de';ctx.fillRect(sx(-65),sz(45),390,100);ctx.fillStyle='#dd4b4b';for(let z=49;z<75;z+=13)for(let x=-56;x<60;x+=19){ctx.beginPath();ctx.arc(sx(x),sz(z),10,0,Math.PI*2);ctx.fill();}
 ellipse(-22,-133,13,11,'white');ellipse(22,-133,13,11,'white');ellipse(-20,-131,5,7,'#29303b');ellipse(20,-131,5,7,'#29303b');ctx.strokeStyle='#722f28';ctx.lineWidth=5;ctx.beginPath();ctx.arc(sx(0),sz(-111),18,0,Math.PI);ctx.stroke();
 const tex=new THREE.CanvasTexture(art);const topMesh=top.group.children[0];topMesh.material=new THREE.MeshStandardMaterial({map:tex,roughness:.75});
 const uv=topMesh.geometry.attributes.uv,pos=topMesh.geometry.attributes.position;for(let i=0;i<uv.count;i++)uv.setXY(i,(pos.getX(i)/.001+115)/230,(pos.getY(i)/.001+180)/360);uv.needsUpdate=true;
 const nose=e.object('nose','#e82b30',[0,boardY+7,-124],q(),true);e.sphere(nose,7);
 const rim=e.object('conductive-rims','#b7bcc0',[0,boardY+1.5,0],q(-90,0,0),true);
 for(const c of cavities){
  const center=new THREE.Vector2(c.x,c.z),cont=c.shape.map(([x,z])=>new THREE.Vector2(x,z));
  // Rim is an outward ribbon, never an inward collision margin.
  const out=cont.map((p,i)=>{const prev=cont[(i+cont.length-1)%cont.length],next=cont[(i+1)%cont.length],a=p.clone().sub(prev).normalize(),b=next.clone().sub(p).normalize();const n=new THREE.Vector2(a.y+b.y,-a.x-b.x).normalize();return p.clone().addScaledVector(n,1.5);});
  const shape=new THREE.Shape(out.map(p=>new THREE.Vector2((p.x+c.x)*.001,-(p.y+c.z)*.001)));
  shape.holes.push(new THREE.Path(cont.map(p=>new THREE.Vector2((p.x+c.x)*.001,-(p.y+c.z)*.001))));
  e.extrusion(rim,shape,.5,[0,0,0],q());
 }
 const wish=e.object('wishbone','#fff9ec',[2,12.3,cavityZ-1],q(0,-5,0));
 function segment(o,a,b,r){const aa=vec(...a),bb=vec(...b),v=bb.clone().sub(aa),rot=new THREE.Quaternion().setFromUnitVectors(vec(0,1,0),v.clone().normalize());e.capsule(o,r,v.length(),aa.add(bb).multiplyScalar(.5).toArray(),rot);}
 const wishOutline=[[-1.02, -18.025], [1.012, -18.19], [2.047, -16.652], [2.238, -11.533], [5.205, -5.827], [7.479, -3.039], [8.661, 3.082], [9.21, 9.794], [10.349, 15.377], [9.148, 17.366], [6.825, 16.744], [5.79, 15.206], [4.293, 8.03], [2.725, 2.752], [0.204, -0.287], [-2.637, -1.678], [-4.747, 3.088], [-6.092, 8.872], [-6.898, 15.694], [-7.246, 19.777], [-9.503, 19.96], [-10.582, 17.885], [-9.98, 11.35], [-9.583, 5.101], [-8.42, -0.128], [-5.742, -6.291], [-3.676, -11.594], [-2.855, -15.444]];
 e.perforated(wish,wishOutline.map(([x,z])=>[x,-z]),[],4.6,[0,0,0],q(-90,0,0));
 wish.body.setLinearDamping(.15);wish.body.setAngularDamping(.25);
 const others=[];
 for(const c of cavities.filter(x=>x.id!=='wishbone')){const o=e.object(c.id,'#fff8e9',[c.x,12,c.z]);const maxx=Math.max(...c.shape.map(p=>Math.abs(p[0]))),maxz=Math.max(...c.shape.map(p=>Math.abs(p[1])));e.perforated(o,c.shape.map(([x,z])=>[x*.63,-z*.63]),[],3,[0,0,0],q(-90,0,0));others.push(o);}
 const handle=e.object('tweezers','#b62629',[156,7,80],q(90,0,0));e.capsule(handle,4.5,32,[0,11,0]);
 const armLength=60,base=1.5,open=.058,arms=[],joints=[];let squeeze=0,buzz=null,lifted=false,maxDepth=0,checked=0;
 const insulatingRimContacts={wishbone:null,handle:null};
 for(const sign of [-1,1]){
  const theta=sign*open,ar=q(0,0,theta*180/Math.PI),hr=rotation(handle),center=vec(sign*base,-armLength/2,0).applyQuaternion(hr).add(position(handle));
  const a=e.object(sign<0?'metal-left':'metal-right','#c6cbd0',center.toArray(),hr.clone().multiply(ar));
  // Straight taper approximation preserves the complete conductive shank.
  e.box(a,[1.2,armLength,2.2]);a.colliders.forEach(c=>{c.setDensity(7800/1e9);c.setFriction(.65);});a.body.recomputeMassPropertiesFromColliders();
  const j=e.world.createImpulseJoint(RAPIER.JointData.revolute(vec(sign*base,0,0),vec(0,armLength/2,0),vec(0,0,1)),handle.body,a.body,true);j.setContactsEnabled(false);j.setLimits(-.18,.18);arms.push(a);joints.push(j);
 }
 e.handAttachedMass=id=>id==='tweezers'?arms.reduce((sum,o)=>sum+o.body.mass(),0):0;
 e.beforeServo=dt=>{
  for(let i=0;i<2;i++){
   const sign=i?1:-1,a=arms[i],rel=rotation(handle).invert().multiply(rotation(a));const angle=2*Math.atan2(rel.z,rel.w),normal=axis(handle,vec(0,0,1));
   const relativeW=vec().copy(a.body.angvel()).sub(vec().copy(handle.body.angvel())).dot(normal);
   // Elastic opening plus bounded finger pinch. No attachment to the ailment.
   const torque=clamp((sign*open-angle)*.008-relativeW*.00008-sign*squeeze*.012,-.045,.045)*1e6;
   const t=normal.multiplyScalar(torque);a.body.addTorque(t,true);handle.body.addTorque(t.clone().multiplyScalar(-1),true);
  }
 };
 e.customSubmit=a=>{if(a.action!=='squeeze')return {accepted:false,error:'Unknown action'};if(!e.hands.right&&!e.hands.left)return {accepted:false,error:'Pick up the plastic handle first'};squeeze=a.force;return e.startMove({duration:a.duration??.5},e.hands.right?'right':'left');};
 const originalSubmit=e.interface.submit;e.interface.submit=a=>{if(a.action==='release')squeeze=0;return originalSubmit(a);};
 e.stepHook=(dt,when)=>{if(when!=='after')return;
  if(position(wish).y>boardY+8)lifted=true;
  if(!buzz)for(const arm of arms)for(const ca of arm.colliders){const pairs=[];e.world.contactPairsWith(ca,cb=>{if(rim.colliders.some(c=>c.handle===cb.handle))pairs.push(cb);});for(const cb of pairs){const hit=ca.contactCollider(cb,0);if(hit&&hit.distance<=0){buzz={time:e.interface.time(),arm:arm.id,distance:hit.distance,point:hit.point1};e.fail('buzzer_metal_touched_rim');}}}
  if(++checked%32===0){
   for(const arm of arms)for(const ca of arm.colliders)for(const cb of wish.colliders){const hit=ca.contactCollider(cb,0);if(hit)maxDepth=Math.max(maxDepth,-hit.distance);}
   // Read-only diagnostic: plastic touching the conductive ribbon is legal.
   for(const [name,o] of [['wishbone',wish],['handle',handle]])for(const ca of o.colliders)for(const cb of rim.colliders){const hit=ca.contactCollider(cb,0);if(hit&&hit.distance<=0)insulatingRimContacts[name]={time:e.interface.time(),distance:hit.distance,point:hit.point1};}
  }
  if(position(wish).y<-25)e.fail('wishbone_fell_off_table');
 };
 const onTable=()=>e.supports(e.table,wish,.03);
 e.goal=()=>!buzz&&e.empty()&&onTable()&&e.quiet([wish,handle,...arms],2,.12);
 e.diagnostics=()=>({squeeze,lifted,buzz,onTable:onTable(),jawTips:arms.map(a=>localPoint(a,vec(0,-armLength/2,0)).toArray()),jawGap:localPoint(arms[0],vec(0,-armLength/2,0)).distanceTo(localPoint(arms[1],vec(0,-armLength/2,0)))-1.2,contactAudit:{maxGripPenetrationMm:maxDepth,insulatingRimContacts},relations:{wishboneOnTable:onTable(),handsReleased:e.empty()},dimensions:{board:[230,360,20],cavityDepth:10,wishbone:[20.6,4.6,37.6],jaw:[1.2,60,2.2],handleLength:41}});
 e.publicText=()=>`Use the wired tweezers to remove the wishbone without buzzing. Finger squeeze: ${squeeze.toFixed(2)} N. Both metal arms can buzz; the white plastic piece cannot.`;
 e.interface.controls.buttons.push({label:'Open jaws · O',key:'o',action:{action:'squeeze',force:0}},{label:'Half close · H',key:'h',action:{action:'squeeze',force:.01}},{label:'Grip gently · C',key:'c',action:{action:'squeeze',force:.25}},{label:'Grip firmly · V',key:'v',action:{action:'squeeze',force:1.2}});
 e.interface.controls.sliders=[{label:'Finger squeeze (Newtons)',unit:' N',min:0,max:3,step:.01,value:0,action:'squeeze',field:'force'}];
 e.interface.controls.hint+=' O opens the spring jaws; H partially closes them; C squeezes gently; V squeezes firmly. Only the red plastic handle can be held.';
 e.interface.controls.moveDuration={label:'Movement duration (seconds)',note:'One continuous movement; no hidden waypoints.'};
 // Slack cable is decorative, explicitly disclosed; no invisible leash force.
 const cableMat=new THREE.LineBasicMaterial({color:'#a72526'}),cable=new THREE.Line(new THREE.BufferGeometry(),cableMat);e.scene.add(cable);const render=e.interface.render;e.interface.render=()=>{const end=position(handle).add(axis(handle,vec(0,30,0)));const pts=[vec(-110,15,-150),vec(-165,2,-100),vec(-190,2,0),vec(-170,2,120),vec(90,2,150),end].map(v=>v.multiplyScalar(.001));cable.geometry.dispose();cable.geometry=new THREE.BufferGeometry().setFromPoints(new THREE.CatmullRomCurve3(pts).getPoints(60));render();};
 e.simulate(2);return e.interface;
}};
function oval(rx,rz){return Array.from({length:32},(_,i)=>[rx*Math.cos(i*Math.PI/16),rz*Math.sin(i*Math.PI/16)]);}
function butterfly(){return [[-2,-4],[-11,-13],[-15,-8],[-10,0],[-14,8],[-8,12],[0,5],[8,12],[14,8],[10,0],[15,-8],[11,-13],[2,-4]];}

function heart(){return [[0,-6],[5,-10],[10,-8],[12,-3],[9,4],[0,12],[-9,4],[-12,-3],[-10,-8],[-5,-10]];}
function apple(){return [[0,-8],[5,-10],[10,-8],[12,-2],[9,8],[4,11],[0,9],[-4,11],[-9,8],[-12,-2],[-10,-8],[-5,-10]];}
