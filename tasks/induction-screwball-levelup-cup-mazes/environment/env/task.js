import {engine,vec,q,position,rotation,localPoint,localOf,THREE,RAPIER,clamp,rad} from './engine.js';
const G=await(await fetch(new URL('./geometry.json',import.meta.url))).json();
const ID='spatial-trajectory-screwball-levelup-cup-mazes';
function curve(points,closed=false,spacing=2){
 const c=new THREE.CatmullRomCurve3(points.map(([x,z])=>vec(x,0,z)),closed,'centripetal');
 return c.getSpacedPoints(Math.max(points.length*3,Math.ceil(c.getLength()/spacing))).map(p=>[p.x,p.z]);
}
function inside(p,poly){let yes=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j];if(((a[1]>p[1])!==(b[1]>p[1]))&&(p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0]))yes=!yes;}return yes;}
function clearance(p,poly){if(!inside(p,poly))return -1;let d=Infinity;for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],dx=b[0]-a[0],dz=b[1]-a[1],u=clamp(((p[0]-a[0])*dx+(p[1]-a[1])*dz)/(dx*dx+dz*dz),0,1);d=Math.min(d,Math.hypot(p[0]-a[0]-u*dx,p[1]-a[1]-u*dz));}return d;}
export default {id:ID,canvas:[960,720],async create({canvas,seed}){
 const e=await engine(canvas,{physicsScale:G.physics.scale,physicsStep:G.physics.step,softCcdPrediction:3,contactFrequency:500,solverIterations:36,maxPenetrationMm:.6,density:G.physics.plastic_density,friction:G.physics.friction,stableTime:0.001,pickable:[],tableX:430,tableZ:280,cameraTarget:[-18,218,25],distance:555,elevation:26,azimuth:8});
 const navy='#26344e',pink='#e41483',yellow='#f5d814',blue='#37bcd1';
 function kinematic(id,color,pos,quat=q()){const o=e.object(id,color,pos,quat);o.body.setBodyType(RAPIER.RigidBodyType.KinematicPositionBased,true);return o;}
 function flat(o,poly,thick=G.floor_thickness,y=-thick/2){e.perforated(o,poly,[],thick,[0,y,0],q(90,0,0));}
 function walls(o,paths,height=G.wall_height,width=G.wall_width){for(const path of paths){const points=curve(path);for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i],dx=b[0]-a[0],dz=b[1]-a[1];e.box(o,[Math.hypot(dx,dz)+.05,height,width],[(a[0]+b[0])/2,height/2,(a[1]+b[1])/2],q(0,-Math.atan2(dz,dx)*180/Math.PI,0));}}}
 const board=e.object('original-board',navy,[0,180,-8],q(),true);e.box(board,[320,350,12]);
 const base=e.object('base',navy,[0,12,32],q(),true);e.box(base,[350,24,115]);
 const yellowTray=e.object('yellow-floating-maze',yellow,G.yellow.origin),pinkTray=e.object('pink-floating-maze',pink,G.pink.origin);
 for(const [o,g]of [[yellowTray,G.yellow],[pinkTray,G.pink]]){flat(o,curve(g.outline,true));walls(o,g.walls);const pin=e.object(o.id+'-axle',blue,[g.origin[0],g.origin[1]-2,3],q(),true);e.cylinder(pin,6,12,[0,0,0],q(90,0,0));}
 // Replace the moulded chute tips with open, upturned clip-on tongues.
 // The top, sides and underside of each visible segment share its collider.
 function tongue(tray, side, spec) {
  const {start,end,rise}=spec, width=21.5, thickness=2.2;
  const profile=t=>[side*(start+(end-start)*t),rise*t*t];
  for(let i=0;i<6;i++){
   const a=profile(i/6),b=profile((i+1)/6);
   const poly=[[a[0],a[1]],[b[0],b[1]],[b[0],b[1]-thickness],[a[0],a[1]-thickness]];
   const pts=[11-width/2,11+width/2].flatMap(z=>poly.map(([x,y])=>[x,y,z]));
   const faces=[[0,2,1],[0,3,2],[4,5,6],[4,6,7],[0,1,5],[0,5,4],[1,2,6],[1,6,5],[2,3,7],[2,7,6],[3,0,4],[3,4,7]];
   e.convex(tray,pts,side>0?faces.map(f=>f.reverse()):faces,[0,0,0],q(),'#f8c575');
  }
 }
 tongue(yellowTray,-1,G.precision_course.yellow);tongue(pinkTray,1,G.precision_course.pink);
 // Declared hidden shared-drive approximation: equal cranks and one rigid rod.
 // Only yellow is driven. Pink receives torque through this passive linkage.
 const link=G.slider.shared_drive,crankAnchor=vec(...link.crank_anchor_mm),zAxis=vec(0,0,1),pivotAnchors=[];
 for(const o of [yellowTray,pinkTray]){
  const anchor=localOf(board,position(o));pivotAnchors.push(anchor);
  const j=e.world.createImpulseJoint(RAPIER.JointData.revolute(anchor.clone().multiplyScalar(e.physical(1)),vec(),zAxis),board.body,o.body,true);
  j.setContactsEnabled(false);j.setLimits(...link.limits_deg.map(rad));o.body.setLinearDamping(link.body_linear_damping);o.body.setAngularDamping(link.body_angular_damping);
 }
 const rodEnds=[localPoint(yellowTray,crankAnchor),localPoint(pinkTray,crankAnchor)],rodLength=rodEnds[0].distanceTo(rodEnds[1]);
 const rod=e.object('hidden-shared-drive-rod',navy,rodEnds[0].clone().add(rodEnds[1]).multiplyScalar(.5).toArray(),q(0,0,45));e.box(rod,[rodLength,2,2]);
 rod.body.setLinearDamping(link.body_linear_damping);rod.body.setAngularDamping(link.body_angular_damping);
 const rodAnchors=[vec(rodLength/2,0,0),vec(-rodLength/2,0,0)];
 for(const [i,o]of [yellowTray,pinkTray].entries()){
  const j=e.world.createImpulseJoint(RAPIER.JointData.revolute(crankAnchor.clone().multiplyScalar(e.physical(1)),rodAnchors[i].clone().multiplyScalar(e.physical(1)),zAxis),o.body,rod.body,true);j.setContactsEnabled(false);
 }
 const trayAngle=o=>{const r=rotation(o);return 2*Math.atan2(r.z,r.w);};
 const actualSlider=()=>((trayAngle(yellowTray)+trayAngle(pinkTray))/2)*180/Math.PI/G.slider.tilt_deg_per_mm;
 const linkageState=()=>({anglesDeg:[yellowTray,pinkTray].map(o=>trayAngle(o)*180/Math.PI),angleDifferenceDeg:(trayAngle(yellowTray)-trayAngle(pinkTray))*180/Math.PI,pivotDriftMm:[yellowTray,pinkTray].map((o,i)=>position(o).distanceTo(localPoint(board,pivotAnchors[i]))),rodAnchorDriftMm:[yellowTray,pinkTray].map((o,i)=>localPoint(o,crankAnchor).distanceTo(localPoint(rod,rodAnchors[i])))});
 const connector=e.object('original-dark-connector','#435768',G.connector.origin,q(0,0,G.connector.roll_deg),true);flat(connector,G.connector.outline);const connectorFloor=[...connector.colliders];walls(connector,[[G.connector.outline[0],...G.connector.outline.slice(1,5)],[G.connector.outline[8],...G.connector.outline.slice(5,8).reverse()]],G.connector.wall_height);
 // Adjacent native blue saw platform remains a finite separate physical surface.
 const saw=kinematic('blue-saw-platform',blue,[-35,212,12]);
 flat(saw,[[-105,-9],[105,-9],[105,18],[-105,18]],3);
 for(const [x,y,w]of [[-85,2,32],[-51,9,34],[-16,2,32],[17,10,34],[53,2,32],[86,16,34]]){e.box(saw,[w,3,26],[x,y,5]);}
 walls(saw,[[[-105,19],[105,19]],[[-105,-10],[105,-10]]],11,3);
 const upper=kinematic('upper-blue-ramp',blue,[-12,365,10],q(0,0,3));flat(upper,[[-140,-11],[140,-11],[140,11],[-140,11]],3);walls(upper,[[[-140,-11],[140,-11]],[[-140,11],[140,11]]],12,3);
 // Completed lower stages are kept as finite neighbours, not extra target trays.
 const ladder=kinematic('native-ladder',pink,[-123,115,8]);e.box(ladder,[42,155,5],[0,0,0]);for(let y=-65;y<=65;y+=26){e.box(ladder,[38,3,18],[0,y,10]);e.box(ladder,[3,24,18],[-19,y+12,10]);}
 const lowerYellow=kinematic('lower-yellow-track',yellow,[5,182,12]);flat(lowerYellow,[[-100,-7],[100,-7],[100,9],[-100,9]],2);walls(lowerYellow,[[[-100,-7],[100,-7]],[[-100,9],[100,9]]],5,2);
 const lowerPink=kinematic('lower-pink-track',pink,[22,134,12]);flat(lowerPink,[[-88,-8],[106,-8],[106,12],[-88,12]],2);walls(lowerPink,[[[-88,-8],[106,-8]],[[-88,12],[106,12]]],7,2);
 const lowerBlue=kinematic('lower-blue-rack',blue,[8,82,12]);flat(lowerBlue,[[-100,-8],[110,-8],[110,13],[-100,13]],3);for(let x=-95;x<110;x+=15)e.box(lowerBlue,[2,6,21],[x,3,2]);
 // The adjacent right native corkscrew stays physical, including its central post.
 const screw=kinematic('native-corkscrew',pink,[148,0,7]);e.cylinder(screw,4,300,[0,170,0]);
 for(let i=0;i<240;i++){const a=i/240*Math.PI*14,b=(i+1)/240*Math.PI*14,mid=(a+b)/2,y=43+i/240*265;e.box(screw,[13,2,Math.hypot(16*(Math.cos(a)-Math.cos(b)),16*(Math.sin(a)-Math.sin(b)))+1],[12*Math.cos(mid),y,12*Math.sin(mid)],q(0,-mid*180/Math.PI,0));}
 const knob=kinematic('pink-rotary-knob',pink,[83,37,55]);e.cylinder(knob,20,24);for(let i=0;i<32;i++){const a=i*Math.PI/16;e.box(knob,[1.5,20,2],[19.5*Math.cos(a),0,19.5*Math.sin(a)],q(0,-a*180/Math.PI,0));}
 const slider=kinematic('yellow-slider',yellow,[-5,31,59]);e.cylinder(slider,4,15);const slot=e.object('slider-slot','#141c2a',[-5,25,59],q(),true);e.box(slot,[52,1,14]);
 const button=kinematic('blue-button',blue,[-72,34,59]);e.cylinder(button,10,20);
 const cp=G.cup,primaryAxis=vec(...cp.primary_axis),distalAnchor=vec(...cp.distal_anchor),cupAnchor=vec(...cp.cup_anchor);
 const arm=e.object('cup-arm',blue,cp.arm_pivot,q());
 for(let i=1;i<cp.arm_path.length;i++){const a=vec(...cp.arm_path[i-1]),b=vec(...cp.arm_path[i]),d=b.clone().sub(a);e.box(arm,[d.length()+1,9,7],a.clone().add(b).multiplyScalar(.5).toArray(),new THREE.Quaternion().setFromUnitVectors(vec(1,0,0),d.normalize()));}
 e.cylinder(arm,5,14,distalAnchor.toArray(),q(0,0,90));e.cylinder(arm,4,7,distalAnchor.clone().add(vec(-9,0,0)).toArray(),q(0,0,90),'#e4d6b7');
 const driveAnchor=e.object('cup-arm-axle',navy,cp.arm_pivot,q(),true);
 e.cylinder(driveAnchor,10,25,[0,0,0],new THREE.Quaternion().setFromUnitVectors(vec(0,1,0),primaryAxis));
 const armJoint=e.world.createImpulseJoint(RAPIER.JointData.revolute(vec(),vec(),primaryAxis),driveAnchor.body,arm.body,true);armJoint.setContactsEnabled(false);arm.body.setLinearDamping(.02);arm.body.setAngularDamping(.02);
 const initialAnchor=localPoint(arm,distalAnchor);
 const cup=e.object('free-throwing-cup',pink,initialAnchor.clone().sub(cupAnchor).toArray());
 e.box(cup,[6,4,5],[-16,13,0]);
 e.cylinder(cup,cp.bottom_radius+1.6,2.2,[0,-1.1,0]);
 for(let i=0;i<48;i++){
  const a=i*Math.PI/24,b=(i+1)*Math.PI/24,points=[];
  for(const [y,r]of [[0,cp.bottom_radius],[0,cp.bottom_radius+1.6],[cp.depth,cp.rim_radius+1.6],[cp.depth,cp.rim_radius]])for(const t of [a,b])points.push([r*Math.cos(t),y,r*Math.sin(t)]);
  e.convex(cup,points,[[0,2,3],[0,3,1],[2,4,5],[2,5,3],[4,6,7],[4,7,5],[6,0,1],[6,1,7],[0,6,4],[0,4,2],[1,3,5],[1,5,7]]);
 }
 cup.body.setLinearDamping(.02);cup.body.setAngularDamping(G.physics.cup_angular_damping);
 const hinge=e.world.createImpulseJoint(RAPIER.JointData.revolute(distalAnchor.clone().multiplyScalar(e.physical(1)),cupAnchor.clone().multiplyScalar(e.physical(1)),vec(...cp.hinge_axis)),arm.body,cup.body,true);hinge.setContactsEnabled(false);
 const stop=e.object('original-fixed-cup-stop',navy,cp.stop_center,q(),true);e.cylinder(stop,cp.stop_radius,cp.stop_length,[0,0,0],q(90,0,0));
 const inlet=e.object('low-inlet',navy,[129,239,0],q(),true);e.ring(inlet,9,12,4,[0,0,0]);
 const ball=e.object('steel-ball','#bdc4cb',position(cup).add(vec(0,G.ball_radius+.04,0)).toArray());e.sphere(ball,G.ball_radius);ball.body.setLinearDamping(G.physics.ball_linear_damping);ball.body.setAngularDamping(G.physics.ball_angular_damping);ball.colliders[0].setDensity(G.physics.steel_density/G.physics.scale**3);ball.colliders[0].setRestitution(G.physics.restitution);ball.body.recomputeMassPropertiesFromColliders();ball.material.metalness=.58;ball.material.roughness=.24;
 const armAngle=()=>{const r=rotation(arm);return 2*Math.atan2(vec(r.x,r.y,r.z).dot(primaryAxis),r.w);};
 const actualKnob=()=>armAngle()*180/Math.PI/cp.knob_to_arm_ratio;
 let knobDegrees=0,sliderMm=0,pressMm=0,selected=null,movement=null,fallen=false,events=[];
 const oldSubmit=e.interface.submit;
 e.interface.submit=a=>{
  if(e.interface.busy())return{accepted:false,error:'busy'};
  if(a.action==='select'){selected=a.control;return{accepted:true,error:null};}
  if(['turn','slide','press'].includes(a.action)){
   const start=a.action==='turn'?knobDegrees:a.action==='slide'?sliderMm:pressMm,target=a.action==='turn'?start+a.degrees:a.action==='slide'?clamp(a.position,...G.slider.travel_mm):clamp(a.depth,0,14);
   const r=oldSubmit({action:'wait',duration:a.duration});if(r.accepted)movement={kind:a.action,start,target,time:0,duration:a.duration};return r;
  }
  if(['wait','look','front'].includes(a.action)){movement=null;return oldSubmit(a);}
  return{accepted:false,error:'Only the original controls can be operated.'};
 };
 e.beforeServo=dt=>{
  if(movement){movement.time+=dt;const t=Math.min(1,movement.time/movement.duration),v=movement.start+(movement.target-movement.start)*t;if(movement.kind==='turn')knobDegrees=v;else if(movement.kind==='slide')sliderMm=v;else pressMm=v;}
  const sharedTarget=rad(sliderMm*G.slider.tilt_deg_per_mm),sharedActual=trayAngle(yellowTray);
  const sharedRate=movement?.kind==='slide'&&movement.time<movement.duration?rad((movement.target-movement.start)*G.slider.tilt_deg_per_mm/movement.duration):0;
  const sharedTorque=clamp(link.drive_stiffness_nm_rad*(sharedTarget-sharedActual)+link.drive_damping_nm_s_rad*(sharedRate-yellowTray.body.angvel().z),-link.drive_torque_nm,link.drive_torque_nm);
  yellowTray.body.addTorque(vec(0,0,sharedTorque*G.physics.scale**2),true);
  const actualSliderMm=actualSlider(),roll=actualSliderMm*G.slider.tilt_deg_per_mm;
  // Finite hand torque through the native knob/arm shaft. A blocked cup resists
  // the drive; it is never dragged through a rim by an imposed arm pose.
  const actual=armAngle(),desired=rad(knobDegrees*cp.knob_to_arm_ratio),error=Math.atan2(Math.sin(desired-actual),Math.cos(desired-actual));
  const requestedRate=movement?.kind==='turn'&&movement.time<movement.duration?rad((movement.target-movement.start)*cp.knob_to_arm_ratio/movement.duration):0;
  const torque=clamp(cp.drive_stiffness_nm_rad*error+cp.drive_damping_nm_s_rad*(requestedRate-vec().copy(arm.body.angvel()).dot(primaryAxis)),-cp.drive_torque_nm,cp.drive_torque_nm);
  arm.body.addTorque(primaryAxis.clone().multiplyScalar(torque*G.physics.scale**2),true);
  const shaft=actualKnob();
  knob.body.setNextKinematicRotation(q(0,shaft,0));slider.body.setNextKinematicTranslation(vec(-5+actualSliderMm,31,59).multiplyScalar(e.physical(1)));button.body.setNextKinematicTranslation(vec(-72,34-pressMm,59).multiplyScalar(e.physical(1)));
  saw.body.setNextKinematicRotation(q(0,0,pressMm*.7));upper.body.setNextKinematicRotation(q(0,0,3+pressMm*.7));ladder.body.setNextKinematicTranslation(vec(-123,115+pressMm,8).multiplyScalar(e.physical(1)));lowerYellow.body.setNextKinematicRotation(q(0,0,pressMm*.7));lowerPink.body.setNextKinematicRotation(q(0,0,Math.sin(rad(shaft))*8));lowerBlue.body.setNextKinematicRotation(q(0,0,roll));screw.body.setNextKinematicRotation(q(0,shaft,0));
 };
 // A finite footprint and an upward contact from the actual connector floor.
 // Rim brushes and a ball merely passing just above the target do not count.
 function support(){
  const p=localOf(connector,position(ball)),normal=vec(0,1,0).applyQuaternion(rotation(connector));
  const whole=clearance([p.x,p.z],G.connector.outline)>=G.ball_radius;
  let contact=false;
  if(Math.abs(p.y-G.ball_radius)<.12){
   for(const c of connectorFloor){
    const h=ball.colliders[0].contactCollider(c,e.physical(.05));
    if(!h||h.distance>e.physical(.05)||vec().copy(h.normal2).dot(normal)<.95)continue;
    e.world.contactPair(c,ball.colliders[0],(m,flipped)=>{
     if(vec().copy(m.normal()).multiplyScalar(flipped?-1:1).dot(normal)<.95)return;
     for(let i=0;i<m.numSolverContacts();i++)if(m.solverContactDist(i)<=e.physical(.05))contact=true;
    });
    if(contact)break;
   }
  }
  return {contact,whole,local:p.toArray()};
 }
 e.goal=()=>{const s=support();return !fallen&&s.contact&&s.whole;};
 // Read-only diagnostics: inspect every physical step, independently of goal.
 // Endpoint queries cannot establish whether the passive cup touched the stop.
 const cupHandles=new Set(cup.colliders.map(c=>c.handle));
 const contactAudit={time:0,steps:0,stopEpisodes:[],stopSolverContacts:0,stopMinSolverDistanceMm:null,linkageMaxAngleDifferenceDeg:0,linkageMaxAnchorDriftMm:0,ballSamples:[]};let stopEpisode=null,nextSample=0;
 e.stepHook=(dt,stage)=>{
  if(stage!=='after')return;contactAudit.time+=dt;contactAudit.steps++;
  const contacts=[];
  for(const a of stop.colliders)e.world.contactPairsWith(a,b=>{
   if(!cupHandles.has(b.handle))return;
   e.world.contactPair(a,b,(m,flipped)=>{for(let i=0;i<m.numSolverContacts();i++){
    const distance=m.solverContactDist(i)/e.physical(1);
    contactAudit.stopSolverContacts++;contactAudit.stopMinSolverDistanceMm=contactAudit.stopMinSolverDistanceMm===null?distance:Math.min(contactAudit.stopMinSolverDistanceMm,distance);
    if(distance<=.05)contacts.push({distanceMm:distance,point:vec().copy(m.solverContactPoint(i)).divideScalar(e.physical(1)).toArray(),normal:vec().copy(m.normal()).multiplyScalar(flipped?-1:1).toArray()});
   }});
  });
  if(contacts.length){
   if(!stopEpisode){stopEpisode={start:contactAudit.time,end:contactAudit.time,steps:0,minDistanceMm:Math.min(...contacts.map(c=>c.distanceMm)),first:contacts,armDegrees:armAngle()*180/Math.PI};contactAudit.stopEpisodes.push(stopEpisode);}
   stopEpisode.end=contactAudit.time;stopEpisode.steps++;stopEpisode.minDistanceMm=Math.min(stopEpisode.minDistanceMm,...contacts.map(c=>c.distanceMm));
  }else stopEpisode=null;
  const p=position(ball),ls=linkageState();contactAudit.linkageMaxAngleDifferenceDeg=Math.max(contactAudit.linkageMaxAngleDifferenceDeg,Math.abs(ls.angleDifferenceDeg));contactAudit.linkageMaxAnchorDriftMm=Math.max(contactAudit.linkageMaxAnchorDriftMm,...ls.pivotDriftMm,...ls.rodAnchorDriftMm);
  if(contactAudit.time>=nextSample){nextSample+=1/60;contactAudit.ballSamples.push({time:contactAudit.time,position:p.toArray(),velocity:vec().copy(ball.body.linvel()).divideScalar(e.physical(1)).toArray(),connector:support(),stopContact:contacts.length>0,linkage:ls});if(contactAudit.ballSamples.length>3600)contactAudit.ballSamples.shift();}
  if(!fallen&&p.y<31){fallen=true;e.fail('The ball fell to the base.');}
 };
 function upwardContact(o){let answer=false;for(const c of o.colliders){const h=ball.colliders[0].contactCollider(c,e.physical(.05));if(h&&h.distance<=e.physical(.05)&&h.normal2.y>.1&&h.point2.y<ball.body.translation().y)answer=true;}return answer;}
 e.diagnostics=()=>({controls:{knobDegrees,actualArmDegrees:armAngle()*180/Math.PI,actualKnobDegrees:actualKnob(),sliderMm,pressMm},cupPosition:position(cup).toArray(),cupRoll:2*Math.atan2(rotation(cup).z,rotation(cup).w)*180/Math.PI,cupHingeAnchor:localPoint(cup,cupAnchor).toArray(),armHingeAnchor:localPoint(arm,distalAnchor).toArray(),cupStopContact:e.touching(cup,stop),distalAxis:vec(...cp.hinge_axis).applyQuaternion(rotation(arm)).toArray(),cupNormal:vec(0,1,0).applyQuaternion(rotation(cup)).toArray(),ballPosition:position(ball).toArray(),ballVelocity:vec().copy(ball.body.linvel()).multiplyScalar(1000/G.physics.scale).toArray(),ballLocal:{cup:localOf(cup,position(ball)).toArray(),yellow:localOf(yellowTray,position(ball)).toArray(),pink:localOf(pinkTray,position(ball)).toArray()},bearing:{cup:upwardContact(cup),yellow:upwardContact(yellowTray),pink:upwardContact(pinkTray),connector:support()},fallen,controlPixels:{rotary:e.pixel(knob),slider:e.pixel(slider),button:e.pixel(button)}});
 const originalDiagnostics=e.diagnostics;e.diagnostics=()=>({...originalDiagnostics(),actualSliderMm:actualSlider(),linkage:linkageState(),contactAudit});
 e.publicText=()=>`Rotary ${actualKnob().toFixed(1)}° (request ${knobDegrees.toFixed(1)}°) · Slider ${actualSlider().toFixed(1)} mm (request ${sliderMm.toFixed(1)} mm) · Button ${pressMm.toFixed(1)} mm. Deliver the whole ball onto the dark connector beyond the pink maze.`;
 const oldGesture=e.interface.gesture;
 e.interface.gesture=a=>{if(a.type==='pick'){const id=e.pickPixel(a.x,a.y,true),control=id==='pink-rotary-knob'?'rotary':id==='yellow-slider'?'slider':id==='blue-button'?'button':null;return control?{action:'select',control}:null;}if(a.type==='drag'&&selected){if(selected==='rotary')return{action:'turn',degrees:Math.round(a.dx*360),duration:.15};if(selected==='slider')return{action:'slide',position:Math.round((sliderMm+a.dx*60)*10)/10,duration:.15};return{action:'press',depth:Math.round((pressMm+a.dy*40)*10)/10,duration:.15};}if(a.type==='release'){selected=null;return null;}return ['orbit','zoom'].includes(a.type)?oldGesture(a):null;};
 e.interface.controls={hint:'Click and drag the pink knob horizontally, yellow slider horizontally, or blue button vertically. Q/E turns the rotary knob; A/D shifts the shared slider; W/S moves the button. Time buttons let the ball continue. Right-drag orbits; mouse wheel zooms.',buttons:[
 {label:'Rotary −30° · Q',key:'q',action:{action:'turn',degrees:-30,duration:1}},{label:'Rotary +30° · E',key:'e',action:{action:'turn',degrees:30,duration:1}},
 ...[[-20,'a'],[-10,null],[0,null],[10,null],[20,'d']].map(([position,key])=>({label:`Slider ${position} mm`,...(key?{key}:{}),action:{action:'slide',position,duration:.5}})),
 {label:'Press button · S',key:'s',action:{action:'press',depth:14,duration:.5}},{label:'Release button · W',key:'w',action:{action:'press',depth:0,duration:.5}},
 ...[.1,.5,1,3].map(duration=>({label:`Advance ${duration} s`,action:{action:'wait',duration}})),{label:'Initial view',action:{action:'front'}}]};
 // Hardware shares an ideal fixed/linkage assembly: its own housing/axles do not
 // collide with each other. Both freely simulated bodies retain every hardware
 // contact, including cup-stop, cup-ball, ball-rims and ball-connector.
 // The cup/arm joint already has contacts disabled: the finite axle passes
 // through its bearing bracket. Use matching groups so the independent audit
 // also respects this declared joint, while the ball still contacts the axle.
 for(const o of e.objects.values())for(const c of o.colliders)c.setCollisionGroups(o===rod?0:o===ball?0x0001000f:o===cup?0x0002000b:o===arm?0x00040001:0x00080003);
 // Every enabled collision pair includes the free ball, cup or arm. Audit from
 // those three bodies only: each still tests its contacts against every other
 // collider allowed by the masks, including moving trays, neighbours and rims.
 for(const o of e.objects.values())o.auditStatic=o!==ball&&o!==cup&&o!==arm;
 e.simulate(.2);e.interface.render();return e.interface;
}};
