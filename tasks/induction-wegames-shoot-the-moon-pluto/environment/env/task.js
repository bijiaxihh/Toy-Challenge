// Source-constrained development candidate. No model readiness is implied.
import {engine,vec,q,position,rotation,THREE,RAPIER,clamp} from './engine.js';
import {surfaceSweepPrediction} from './sweep-prediction.js';
const g=await(await fetch(new URL('./geometry.json',import.meta.url))).json();
const ID='spatial-trajectory-wegames-shoot-the-moon-pluto';
export default {id:ID,canvas:[960,720],async create({canvas,seed}){
  const e=await engine(canvas,{
    physicsScale:1000,physicsStep:g.physics_dt,contactFrequency:g.contact_frequency,
    solverIterations:g.solver_iterations,maxPenetrationMm:g.contact_error_stop_mm,
    density:g.wood_density,friction:g.wood_friction,softCcdPrediction:2,
    stableTime:g.well_rest_confirmation_s,translation:100,rotation:120,moveTime:.6,
    tableX:410,tableZ:640,cameraTarget:[0,25,15],distance:770,elevation:58,azimuth:12,
    pickable:[],
  });
  const wooden=e.object('wooden-board','#d6b07b',[0,0,0],q(),true);
  e.box(wooden,[g.board_width,3.5,g.board_length],[0,1.75,0]);
  e.perforated(wooden,[[-g.board_width/2,-g.board_length/2],
    [g.board_width/2,-g.board_length/2],[g.board_width/2,g.board_length/2],
    [-g.board_width/2,g.board_length/2]],
    g.well_z.map(z=>({x:0,y:z,r:g.well_radius})),g.well_depth,
    [0,g.board_thickness-g.well_depth/2,0],q(90,0,0));
  const wells=g.well_z.map((z,i)=>{
    const o=e.object(`felt-${g.well_labels[i].toLowerCase()}`,'#25673b',[0,3.75,z],q(),true);
    e.cylinder(o,g.well_radius,.5);
    o.colliders[0].setFriction(g.felt_friction);
    return o;
  });
  // The original continuous slot: bottom, top and real lateral end walls.
  const front=e.object('front-slot','#c59760',[0,0,g.front_z],q(),true);
  const floor=g.front_slot_axis_y-g.front_slot_height/2;
  const ceiling=g.front_slot_axis_y+g.front_slot_height/2;
  e.box(front,[g.front_width,floor,g.front_depth],[0,floor/2,0]);
  e.box(front,[g.front_width,g.front_height-ceiling,g.front_depth],
    [0,(ceiling+g.front_height)/2,0]);
  const sideWidth=g.front_width/2-g.front_slot_half_width;
  for(const s of [-1,1])e.box(front,[sideWidth,g.front_slot_height,g.front_depth],
    [s*(g.front_slot_half_width+sideWidth/2),g.front_slot_axis_y,0]);
  const rear=e.object('rear-pivot-support','#c59760',[0,0,g.rear_z],q(),true);
  e.box(rear,[g.rear_width,g.rear_cutout_floor_y,g.rear_depth],[0,g.rear_cutout_floor_y/2,0]);
  e.box(rear,[g.rear_width,g.rear_height-g.rear_cutout_ceiling_y,g.rear_depth],
    [0,(g.rear_cutout_ceiling_y+g.rear_height)/2,0]);
  const rearSide=(g.rear_width-g.rear_cutout_width)/2;
  for(const s of [-1,1])e.box(rear,[rearSide,g.rear_cutout_ceiling_y-g.rear_cutout_floor_y,g.rear_depth],
    [s*(g.rear_cutout_width/2+rearSide/2),(g.rear_cutout_ceiling_y+g.rear_cutout_floor_y)/2,0]);
  const rods={},joints={},anchors={};
  for(const [name,s]of [['left',-1],['right',1]]){
    const p=vec(s*g.pivot_half_spacing,g.rear_pivot_y,g.rear_z);
    const axis=vec(s*g.initial_front_half_spacing,g.front_slot_axis_y,g.front_z).sub(p).normalize();
    const rod=e.object(`${name}-rod`,'#a9afb5',p.toArray(),new THREE.Quaternion().setFromUnitVectors(vec(0,1,0),axis));
    e.capsule(rod,g.rod_radius,g.rod_length-2*g.rod_radius,[0,g.rod_length/2,0]);
    const shaftMass=g.steel_density*Math.PI*g.rod_radius**2*g.rod_length/1e9;
    const crossInertia=shaftMass*(3*g.rod_radius**2+g.rod_length**2)/12;
    rod.colliders[0].setMassProperties(shaftMass,vec(),vec(crossInertia,shaftMass*g.rod_radius**2/2,crossInertia),q());
    e.cylinder(rod,g.handle_radius,g.handle_length,[0,g.handle_start+g.handle_length/2,0],q(),'#393632');
    rod.colliders[1].setDensity(1100/1e9);
    for(const c of rod.colliders){c.setFriction(g.rod_friction);c.setRestitution(g.ball_restitution);}
    rod.body.recomputeMassPropertiesFromColliders();
    rod.body.setLinearDamping(.005);rod.body.setAngularDamping(.02);
    rod.material.metalness=.88;rod.material.roughness=.2;
    const anchor=e.object(`${name}-pivot-anchor`,'#777777',p.toArray(),rotation(rod),true);
    // Separate noncolliding anchor: disabling joint-neighbour contact does not
    // disable shaft contact against the actual rear wood or front slot.
    const locks=RAPIER.JointAxesMask.LinX|RAPIER.JointAxesMask.LinY|RAPIER.JointAxesMask.LinZ|RAPIER.JointAxesMask.AngX;
    const joint=e.world.createImpulseJoint(RAPIER.JointData.generic(vec(),vec(),vec(0,1,0),locks),anchor.body,rod.body,true);
    joint.setContactsEnabled(false);
    rods[name]=rod;joints[name]=joint;anchors[name]=anchor;
  }
  // Ball height is computed from actual perpendicular distance to both rods.
  const lineStart=position(rods.right),lineAxis=vec(0,1,0).applyQuaternion(rotation(rods.right));
  const lineDistance=y=>{
    const v=vec(0,y,g.launch_z).sub(lineStart);return v.addScaledVector(lineAxis,-v.dot(lineAxis)).length();
  };
  let lo=g.rear_pivot_y,hi=g.rear_pivot_y+2*g.ball_radius;
  for(let n=0;n<60;n++){const mid=(lo+hi)/2;if(lineDistance(mid)>g.ball_radius+g.rod_radius)hi=mid;else lo=mid;}
  const ball=e.object('steel-ball','#c4c9cd',[0,(lo+hi)/2+.005,g.launch_z]);
  e.sphere(ball,g.ball_radius);ball.colliders[0].setMass(g.ball_mass);
  ball.colliders[0].setFriction(g.rod_friction);ball.colliders[0].setRestitution(g.ball_restitution);
  ball.body.recomputeMassPropertiesFromColliders();
  ball.body.setLinearDamping(g.ball_linear_damping_s_inv);ball.body.setAngularDamping(g.ball_angular_damping_s_inv);
  ball.material.metalness=.95;ball.material.roughness=.12;
  // Source labels are ordinary printing, with no target arrows or error HUD.
  const printed=[];
  function print(text,z,width=54){
    const c=document.createElement('canvas');c.width=512;c.height=128;const cx=c.getContext('2d');
    cx.fillStyle='#29251f';cx.font='bold 64px sans-serif';cx.textAlign='center';cx.textBaseline='middle';cx.fillText(text,256,64,500);
    const texture=new THREE.CanvasTexture(c),material=new THREE.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false});
    const geometry=new THREE.PlaneGeometry(width/1000,width/4000),mesh=new THREE.Mesh(geometry,material);
    mesh.rotation.x=-Math.PI/2;mesh.position.set(0,(g.board_thickness+.04)/1000,z/1000);wooden.group.add(mesh);
    printed.push({geometry,material,texture});
  }
  g.well_labels.forEach((label,i)=>{print(label,g.well_z[i]+24,48);print(String(g.well_scores[i]),g.well_z[i]-24,30);});
  print('SHOOT THE MOON',-170,56);
  const materialPoint=vec(0,g.handle_start+g.handle_length/2,0);
  const point=name=>materialPoint.clone().applyQuaternion(rotation(rods[name])).add(position(rods[name]));
  const rodAngularState=()=>Object.fromEntries(['left','right'].map(h=>{
    const angular=vec().copy(rods[h].body.angvel()),shaft=vec(0,1,0).applyQuaternion(rotation(rods[h]));
    return[h,{angularVelocity:angular.toArray(),shaftDirection:shaft.toArray(),shaftSpinRad_s:angular.dot(shaft),quaternion:rotation(rods[h]).toArray()}];
  }));
  const held={left:false,right:false},targets={left:point('left').x,right:point('right').x};
  const forces={left:0,right:0};let transition=null,selected=null,score=null,settledWell=null,restAge=0;
  function mechanicalEnergy(){
    let value=0;
    for(const o of [ball,rods.left,rods.right]){
      const b=o.body,v=vec().copy(b.linvel()).multiplyScalar(.001);
      const w=vec().copy(b.angvel()).applyQuaternion(rotation(o).invert())
        .applyQuaternion(new THREE.Quaternion().copy(b.principalInertiaLocalFrame()).invert());
      const inertia=vec().copy(b.principalInertia()).multiplyScalar(1e-6);
      value+=.5*b.mass()*v.lengthSq()+.5*(inertia.x*w.x*w.x+inertia.y*w.y*w.y+inertia.z*w.z*w.z)
        +b.mass()*9.81*b.worldCom().y/1000;
    }
    return value;
  }
  const initialEnergy=mechanicalEnergy();let handWork=0,maxEnergyExcess=0,preStepPoints=null;
  const oldSubmit=e.interface.submit;
  const good=()=>({accepted:true,error:null}),bad=error=>({accepted:false,error});
  e.interface.submit=a=>{
    if(e.interface.busy())return bad('busy');
    if(a.action==='camera')return oldSubmit({action:'look',horizontal:a.yaw_deg??0,vertical:a.pitch_deg??0});
    if(a.action==='initial_view')return oldSubmit({action:'front'});
    if(a.action==='zoom')return oldSubmit({action:'look',zoom:a.mm});
    if(a.action==='grasp_handle'){
      if(!Object.hasOwn(held,a.handle))return bad('Choose left or right handle');
      // Re-selecting a held handle is a no-op grip, not a release/re-grasp:
      // preserve its loaded target while letting ordinary pointer drag resume.
      if(held[a.handle]){selected=a.handle;return good();}
      held[a.handle]=true;targets[a.handle]=point(a.handle).x;selected=a.handle;rods[a.handle].body.wakeUp();return good();
    }
    if(a.action==='release_handle'){
      if(!Object.hasOwn(held,a.handle))return bad('Choose left or right handle');
      if(!held[a.handle])return bad('That handle is not held');
      held[a.handle]=false;forces[a.handle]=0;return good();
    }
    if(a.action==='move_handles'){
      if(!(Number.isFinite(a.duration_s)&&a.duration_s>0))return bad('Positive duration_s required');
      const shift={left:a.left_mm??0,right:a.right_mm??0};
      for(const h of ['left','right'])if(!Number.isFinite(shift[h])||(!held[h]&&shift[h]!==0))return bad('Each moving handle must be held');
      // Continue from the held grip target without a zero-time unload. Nonzero
      // endpoints remain relative to the actual handle; zero retains its target.
      const start={...targets};
      const end=Object.fromEntries(['left','right'].map(h=>[h,shift[h]===0?targets[h]:point(h).x+shift[h]]));
      const result=oldSubmit({action:'wait',duration:a.duration_s});
      if(result.accepted){transition={start,end,time:0,duration:a.duration_s};Object.assign(targets,start);}return result;
    }
    if(a.action==='wait'){
      if(!(Number.isFinite(a.seconds)&&a.seconds>0))return bad('Positive seconds required');
      // Waiting preserves the already held hand position and force; resetting
      // the spring target to the deflected shaft would silently relax the grip.
      transition=null;
      return oldSubmit({action:'wait',duration:a.seconds});
    }
    return bad('Use the handles, waiting or camera controls');
  };
  e.beforeServo=dt=>{
    if(transition){
      transition.time=Math.min(transition.duration,transition.time+dt);
      const u=transition.time/transition.duration,s=u*u*(3-2*u);
      for(const h of ['left','right'])targets[h]=transition.start[h]+s*(transition.end[h]-transition.start[h]);
    }
    for(const h of ['left','right']){
      forces[h]=0;if(!held[h])continue;
      const p=point(h),b=rods[h].body,v=b.velocityAtPoint(p);
      const force=clamp(g.hand_spring_N_m*(targets[h]-p.x)/1000-g.hand_damping_Ns_m*v.x/1000,-g.hand_force_cap_N,g.hand_force_cap_N);
      b.addForceAtPoint(vec(force*1000,0,0),p,true);forces[h]=force;
    }
  };
  function captured(){
    const p=position(ball),v=e.speed(ball);
    if(v.linear>g.well_rest_speed_mm_s||v.angular>g.well_rest_angular_rad_s)return null;
    for(let i=0;i<wells.length;i++){
      // A shallow native recess allows the sphere to extend above its rim.
      // Actual felt support and collisions determine natural off-centre rest.
      if(Math.hypot(p.x,p.z-g.well_z[i])<=g.well_radius&&
        Math.abs(p.y-(4+g.ball_radius))<=.15&&e.supports(wells[i],ball,.05))return i;
    }
    return null;
  }
  e.goal=()=>captured()===5;
  const samples=[];let nextSample=0;
  const contacts=()=>{
    const out=[];
    for(const o of [...Object.values(rods),front,rear,wooden,...wells])for(const c of o.colliders){
      const hit=ball.colliders[0].contactCollider(c,.1);
      if(hit)out.push({object:o.id,distance_mm:hit.distance,normal:hit.normal2});
    }
    return out;
  };
  const slotManifolds=()=>{
    const out=[];
    for(const h of ['left','right'])for(const a of rods[h].colliders)for(const b of front.colliders){
      e.world.contactPair(a,b,(m,flipped)=>out.push({rod:h,flipped,normal:m.normal(),
        localNormal1:m.localNormal1(),localNormal2:m.localNormal2(),
        contacts:Array.from({length:m.numContacts()},(_,i)=>({distance:m.contactDist(i),point1:m.localContactPoint1(i),point2:m.localContactPoint2(i),impulse:m.contactImpulse(i)})),
        solverContacts:Array.from({length:m.numSolverContacts()},(_,i)=>({point:m.solverContactPoint(i),distance:m.solverContactDist(i)}))}));
    }
    return out;
  };
  const recentPhysics=[];
  const sweepPrediction=surfaceSweepPrediction(e,rods,ball,g);
  e.stepHook=(dt,stage)=>{
    if(stage==='before'){preStepPoints={left:point('left').x,right:point('right').x};sweepPrediction.before(dt);return;}
    if(stage==='integrated'){sweepPrediction.integrated();return;}
    if(stage!=='after')return;
    for(const h of ['left','right'])handWork+=forces[h]*(point(h).x-preStepPoints[h])/1000;
    const energy=mechanicalEnergy();maxEnergyExcess=Math.max(maxEnergyExcess,energy-initialEnergy-handWork);
    recentPhysics.push({time:e.interface.time()+dt,energy,handWork,rodAngularState:rodAngularState(),
      handles:{left:point('left').toArray(),right:point('right').toArray()},slotManifolds:slotManifolds()});
    if(recentPhysics.length>12)recentPhysics.shift();
    const now=captured();restAge=now!==null&&now===settledWell?restAge+dt:0;settledWell=now;
    if(now!==null&&restAge>=g.well_rest_confirmation_s){score=g.well_scores[now];if(now!==5)e.fail(`Scored ${score} in ${g.well_labels[now]}. Reset to try for Pluto.`);}
    const p=position(ball);
    if(p.y<g.ball_radius-1&&(Math.abs(p.x)>g.board_width/2+g.ball_radius||Math.abs(p.z)>g.board_length/2+g.ball_radius))e.fail('Ball lost off the game board. Reset to try again.');
    if(![...p.toArray(),...vec().copy(ball.body.linvel()).toArray()].every(Number.isFinite))throw Error('Nonfinite ball state');
    if(e.interface.time()+dt>=nextSample){
      samples.push({time:e.interface.time()+dt,ball:p.toArray(),velocity:vec().copy(ball.body.linvel()).toArray(),
        handles:{left:point('left').toArray(),right:point('right').toArray()},forces:{...forces},
        rodAnchors:{left:position(rods.left).toArray(),right:position(rods.right).toArray()},rodAngularState:rodAngularState(),
        mechanicalEnergyJ:energy,handWorkJ:handWork,contacts:contacts()});nextSample+=.02;
    }
  };
  e.diagnostics=()=>({reconstruction:g.reconstruction_version,jointApproximation:'no-twist-eyelet-v003',shaftRepresentation:'capsule-middle-original-cylinder-inertia-v004',held:{...held},targets:{...targets},forces:{...forces},
    handlePositions:{left:point('left').toArray(),right:point('right').toArray()},
    handlePixels:{left:e.pixel(rods.left,materialPoint),right:e.pixel(rods.right,materialPoint)},
    ballVelocity:vec().copy(ball.body.linvel()).toArray(),ballAngularVelocity:vec().copy(ball.body.angvel()).toArray(),
    ballContacts:contacts(),capturedWell:captured(),score,restAge,
    energy:{initialJ:initialEnergy,currentJ:mechanicalEnergy(),handWorkJ:handWork,maxUnexplainedIncreaseJ:Math.max(maxEnergyExcess,mechanicalEnergy()-initialEnergy-handWork)},
    rodAngularState:rodAngularState(),jointErrorsMm:Object.fromEntries(['left','right'].map(h=>[h,position(rods[h]).distanceTo(position(anchors[h]))])),
    trajectory:samples,slotManifolds:slotManifolds(),recentPhysics,sweepPrediction:sweepPrediction.diagnostics(),
  });
  e.interface.observe=()=>({feedback:{held:{...held},handlePositionsMm:{left:point('left').x,right:point('right').x},
    inPlay:e.interface.status().phase==='active',score},
    text:`Handles: left ${point('left').x.toFixed(1)} mm (${held.left?'held':'free'}), right ${point('right').x.toFixed(1)} mm (${held.right?'held':'free'}). ${score===null?'Ball in play.':`Score ${score}.`} Goal: actual rest in PLUTO 5000.`});
  e.interface.controls={hint:'Click each handle to grasp it. Drag a held handle sideways; releasing the mouse keeps it held. Use the release buttons to let go. Right-drag changes view. Wait advances the ball while preserving the grip targets. Both handles can be moved together with the Open/Close buttons.',buttons:[
    {label:'Grasp left',action:{action:'grasp_handle',handle:'left'}},
    {label:'Grasp right',action:{action:'grasp_handle',handle:'right'}},
    {label:'Release left',action:{action:'release_handle',handle:'left'}},
    {label:'Release right',action:{action:'release_handle',handle:'right'}},
    {label:'Open 5 mm each',action:{action:'move_handles',left_mm:-5,right_mm:5,duration_s:.4}},
    {label:'Close 5 mm each',action:{action:'move_handles',left_mm:5,right_mm:-5,duration_s:.4}},
    ...[.05,.2,1].map(seconds=>({label:`Wait ${seconds} s`,action:{action:'wait',seconds}})),
    {label:'Initial view',action:{action:'initial_view'}}]};
  e.interface.gesture=a=>{
    if(a.type==='pick'){
      const id=e.pickPixel(a.x,a.y,true),h=id==='left-rod'?'left':id==='right-rod'?'right':null;
      if(h){selected=h;return {action:'grasp_handle',handle:h};}return null;
    }
    if(a.type==='orbit')return{action:'camera',yaw_deg:-a.dx*180,pitch_deg:a.dy*120};
    if(a.type==='zoom')return{action:'zoom',mm:-Math.sign(a.delta)*45};
    if(a.type==='drag'&&selected&&held[selected]){
      // Project the horizontal handle axis at its actual depth, so dragging
      // remains geometric after camera rotation rather than screen-X magic.
      const p=point(selected),p1=p.clone().add(vec(10,0,0));
      const screen=v=>v.clone().multiplyScalar(.001).project(e.camera);
      const a0=screen(p),a1=screen(p1),dx=(a1.x-a0.x)/2,dy=-(a1.y-a0.y)/2;
      const amount=10*(a.dx*dx+a.dy*dy)/(dx*dx+dy*dy||1);
      return{action:'move_handles',left_mm:selected==='left'?amount:0,right_mm:selected==='right'?amount:0,duration_s:.05};
    }
    return null;
  };
  const oldDestroy=e.interface.destroy;e.interface.destroy=()=>{printed.forEach(o=>{o.geometry.dispose();o.material.dispose();o.texture.dispose();});oldDestroy();};
  e.interface.render();return e.interface;
}};
