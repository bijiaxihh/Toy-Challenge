import {IMAGE_WIDTH,IMAGE_HEIGHT} from './control-layout.js';
import {engine,THREE,vec,q,position,rotation,axis,localOf,localPoint} from './engine.js';
export default{
 id:'spatial-align-lego-duplo-garage-pdf',canvas:[IMAGE_WIDTH,IMAGE_HEIGHT],
 async create({canvas,seed}){
  const e=await engine(canvas,{physicsScale:1000,translation:60,rotation:45,moveTime:.3,catchup:0,releaseTime:2,waitTime:2,
    handForce:15,handTorque:.3,stableTime:.6,density:900,friction:.6,distance:650,maxPenetrationMm:.3,physicsStep:1/1920,contactFrequency:800,solverIterations:40,pickable:[...'ABCDEFGHIJK']});
  const pieces=[],links=[],blocked=new Set(),linkEvents=[],colors=['#289ac2','#72b93b','#f0cd48','#f3f0dc'];
  function brick(id,nx,nz,height,color,pos,yaw=0,roof=false){
   const o=e.object(id,color,pos,q(0,yaw,0));Object.assign(o,{nx,nz,height,roof,studs:[],topStuds:[]});pieces.push(o);
   const sx=nx*16,sz=nz*16,wall=1.2;
   e.box(o,[sx,2,sz],[0,height-1,0]);
   for(const x of [-1,1])e.box(o,[wall,height-2,sz],[x*(sx-wall)/2,(height-2)/2,0]);
   for(const z of [-1,1])e.box(o,[sx-2*wall,height-2,wall],[0,(height-2)/2,z*(sz-wall)/2]);
   for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
    const x=(i-(nx-1)/2)*16,z=(j-(nz-1)/2)*16;o.studs.push(vec(x,height,z));
    if(!roof){o.topStuds.push(vec(x,height,z));e.cylinder(o,4.8,4.4,[x,height+2.2,z]);}
   }
   for(let i=0;i<nx-1;i++)for(let j=0;j<nz-1;j++)
    e.ring(o,3.2,4.8,height-3,[(i-(nx-2)/2)*16,(height-3)/2,(j-(nz-2)/2)*16],q(90,0,0),undefined,16);
   if(roof){
    // PDF-derived 2x3 curved slope: inner two columns have a flat studded
    // top; the outer one-pitch band falls away. This curve is an explicitly
    // registered approximation, shared by render and collision.
    const top=19.2,low=height,slices=8;
    e.box(o,[32,top-height,sz],[8,(height+top)/2,0]);
    for(let i=0;i<slices;i++){
     const x0=-24+i*16/slices,x1=x0+16/slices;
     const curve=x=>low+(top-low)*Math.sqrt(Math.max(0,1-((x+8)/16)**2));
     const y0=curve(x0),y1=curve(x1),bottom=height-.01;
     const pts=[[x0,bottom,-sz/2],[x1,bottom,-sz/2],[x1,y1,-sz/2],[x0,y0,-sz/2],
                [x0,bottom,sz/2],[x1,bottom,sz/2],[x1,y1,sz/2],[x0,y0,sz/2]];
     const faces=[[0,2,1],[0,3,2],[4,5,6],[4,6,7],[0,1,5],[0,5,4],
                  [3,7,6],[3,6,2],[0,4,7],[0,7,3],[1,2,6],[1,6,5]];
     e.convex(o,pts,faces);
    }
    for(const x of [0,16])for(const z of [-8,8]){
     o.topStuds.push(vec(x,top,z));e.cylinder(o,4.8,4.4,[x,top+2.2,z]);
    }
   }
   return o;
  }
  for(let i=0;i<4;i++)brick('ABCD'[i],2,2,19.2,colors[i],[-48,i*19.2,0]);
  for(let i=0;i<4;i++)brick('EFGH'[i],2,2,19.2,colors[i],[48,i*19.2,0]);
  const plate=brick('I',6,2,9.6,'#f4f0dd',[0,0,110]);
  brick('J',3,2,9.6,'#36b2c4',[-55,0,-80],0,true);
  brick('K',3,2,9.6,'#36b2c4',[55,0,-80],180,true);
  e.finalizeCylinderContacts();
  const component=(id,skip=null)=>{
   const set=new Set([id]);for(let i=0;i<11;i++)for(const link of links)if(link!==skip&&(set.has(link.a.id)||set.has(link.b.id))){set.add(link.a.id);set.add(link.b.id);}return set;
  };
  const pairKey=(a,b)=>[a.id,b.id].sort().join(':');
  function connect(a,b,initial=false,mates=null){
   if(links.some(l=>pairKey(l.a,l.b)===pairKey(a,b)))return;
   const joint=e.fixedJoint(a,b);joint.setContactsEnabled(false);
   links.push({a,b,joint,initial,mates:mates??matchingStuds(a,b)});
   linkEvents.push({time:e.elapsed,type:initial?'initial':'engage',a:a.id,b:b.id,
    relativePosition:localOf(a,position(b)).toArray(),relativeQuaternion:rotation(a).invert().multiply(rotation(b)).toArray()});
  }
  for(const letters of ['ABCD','EFGH'])for(let i=0;i<3;i++)connect(e.objects.get(letters[i]),e.objects.get(letters[i+1]),true);
  function matchingStuds(a,b){
   if(axis(a,vec(0,1,0)).dot(axis(b,vec(0,1,0)))<.9995)return [];
   const pairs=[],used=new Set(),slop=e.seatingContactToleranceMm();
   const relative=rotation(b).invert().multiply(rotation(a));
   for(let i=0;i<a.topStuds.length;i++){
    const p=localOf(b,localPoint(a,a.topStuds[i]));
    // The pitch cell identifies a cavity only; it is not clearance or an
    // attraction radius. Physical containment/contact below defines the fit.
    const j=b.studs.findIndex(h=>Math.abs(p.x-h.x)<8&&Math.abs(p.z-h.z)<8);
    if(j<0)continue;
    // All studs whose grid cells lie over this underside must seat before
    // capture. A subset may not freeze the other studs while half inserted.
    if(used.has(j)||p.y<-.35||p.y>.35)return [];
    for(const y of [0,4.4])for(let k=0;k<32;k++){
     const theta=k*Math.PI/16;
     const v=vec(4.8*Math.sin(theta),y,4.8*Math.cos(theta)).applyQuaternion(relative).add(p);
     if(v.y<-.35||v.y>b.height-2+slop||
        Math.abs(v.x)>b.nx*8-1.2+slop||Math.abs(v.z)>b.nz*8-1.2+slop)return [];
    }
    used.add(j);pairs.push({lower:i,upper:j});
   }
   // This tests the actual polygonal studs, cavity walls, roof solids and
   // underside tube sectors. The pose is retained without any correction.
   if(pairs.length<2||!e.seatingPairClear(a,b))return [];
   return pairs;
  }
  function directedLink(a,b){return links.find(l=>l.a===a&&l.b===b);}
  let separated=0;
  e.stepHook=(dt,when)=>{
   if(when==='before'){
    for(const link of [...links]){
     const left=e.hands.left,right=e.hands.right;if(!left||!right)continue;
     const whole=component(link.a.id);
     if(!whole.has(left.id)||!whole.has(right.id))continue;
     const lowerSide=component(link.a.id,link),upperSide=component(link.b.id,link);
     if(lowerSide.has(link.b.id))continue; // a parallel path carries the load
     const lowerHand=lowerSide.has(left.id)?left:lowerSide.has(right.id)?right:null;
     const upperHand=upperSide.has(left.id)?left:upperSide.has(right.id)?right:null;
     if(!lowerHand||!upperHand||lowerHand===upperHand)continue;
     const normal=axis(link.a,vec(0,1,0));
     const offset=h=>h.target.clone().sub(vec().copy(e.objects.get(h.id).body.translation())).divideScalar(e.objects.get(h.id).physicsScale);
     const relativePull=offset(upperHand).sub(offset(lowerHand)).dot(normal);
     const tensile=Math.min(Math.max(0,upperHand.forceN?.dot(normal)??0),Math.max(0,-(lowerHand.forceN?.dot(normal)??0)));
     // Same disclosed 8 mm / 1.2 N finite detent approximation, now applied
     // only to opposing hands across this exact connection and its normal.
     if(relativePull>.008&&tensile>1.2){
      e.world.removeImpulseJoint(link.joint,true);links.splice(links.indexOf(link),1);
      blocked.add(pairKey(link.a,link.b));separated++;
      linkEvents.push({time:e.elapsed,type:'separate',a:link.a.id,b:link.b.id,relativePullMm:relativePull*1000,tensileN:tensile});
     }
    }
   }else{
    for(const a of pieces)for(const b of pieces)if(a!==b&&!component(a.id).has(b.id)){
     const key=pairKey(a,b),mates=matchingStuds(a,b);
     if(blocked.has(key)){if(!mates.length&&!matchingStuds(b,a).length)blocked.delete(key);continue;}
     if(mates.length)connect(a,b,false,mates);
    }
   }
  };
  function shapeMatches(){
   // Completion is the actual mating topology, not closeness to a world or
   // plate-space target coordinate. Mates are captured only at real seating.
   // Retained fixed links preserve that relative pose; equal-colour swaps and
   // quarter-turn symmetries of square bricks are accepted.
   const columns=[];
   for(const side of [-1,1]){
    const holes=side<0?[0,1]:[10,11];
    const top=pieces.find(o=>o.nx===2&&o.color===colors[3]&&
     directedLink(o,plate)?.mates.length===2&&
     directedLink(o,plate).mates.every(m=>holes.includes(m.upper)));
    if(!top)return false;
    let upper=top;const chain=[top.id];
    for(let ci=2;ci>=0;ci--){
     const lower=pieces.find(o=>o.nx===2&&o.color===colors[ci]&&directedLink(o,upper)?.mates.length===4);
     if(!lower)return false;chain.push(lower.id);upper=lower;
    }
    columns.push(chain);
    const roofHoles=side<0?[0,1,2,3,4,5]:[6,7,8,9,10,11];
    const roof=pieces.find(o=>o.roof&&directedLink(plate,o)?.mates.length===6&&
     directedLink(plate,o).mates.every(m=>roofHoles.includes(m.lower))&&
     axis(o,vec(-1,0,0)).dot(axis(plate,vec(side,0,0)))>.99);
    if(!roof)return false;
   }
   return new Set(columns.flat()).size===8&&axis(plate,vec(0,1,0)).y>.995;
  }
  e.goal=()=>e.empty()&&component('I').size===11&&links.length>=10&&shapeMatches()&&e.quiet(pieces);
  e.diagnostics=()=>({seed,connections:links.map(l=>[l.a.id,l.b.id]),connectionMates:links.map(l=>({a:l.a.id,b:l.b.id,mates:l.mates})),connectedCount:component('I').size,
    shapeMatched:shapeMatches(),separated,grips:Object.fromEntries(Object.entries(e.hands).map(([k,h])=>[k,h?{id:h.id,target:h.target.toArray(),forceN:h.forceN?.toArray()??null}:null])),linkEvents:linkEvents.map(x=>({...x})),clutchApproximation:{type:'actual-pose finite detent after whole-stud cavity seating; two opposed hands across link',contactSlopMm:e.seatingContactToleranceMm(),normalPullMm:8,tensileN:1.2}});
  // Static reference assembly uses the same geometry, only in a separate render scene.
  const reference=new THREE.Scene();reference.background=new THREE.Color('#f5f6eb');
  reference.add(new THREE.HemisphereLight('#ffffff','#d5c5a8',3));
  const targets={I:[0,76.8,0],J:[-24,86.4,0],K:[24,86.4,0]};
  for(const o of pieces){const clone=o.group.clone(true);clone.position.copy(vec(...(targets[o.id]??position(o).toArray())).multiplyScalar(.001));clone.quaternion.copy(rotation(o));reference.add(clone);}
  const camera=new THREE.PerspectiveCamera(38,1,.001,3);camera.position.set(.2,.19,.3);camera.lookAt(0,.055,0);
  e.reference={scene:reference,camera};
  let dragHand='right';
  e.interface.controls={
   hint:'Click a piece to grasp with the first free hand (right, then left). Mouse-up keeps holding. Drag moves along the table; Alt-drag lifts, Shift-drag turns, Alt+Shift-drag rolls. Right-drag changes view. The per-hand buttons move or release either held piece. Use the ordinary action form for exact physical amounts.',
   moveDuration:{label:'Movement duration (seconds)',note:'Leave blank for automatic duration.'},
   buttons:['right','left'].flatMap(hand=>[
    ...[['Right','right',4],['Left','right',-4],['Away','away',4],['Near','away',-4],['Up','lift',4],['Down','lift',-4],
        ['Yaw +','yaw',5],['Yaw -','yaw',-5],['Pitch +','pitch',5],['Pitch -','pitch',-5],['Roll +','roll',5],['Roll -','roll',-5]]
      .map(([label,field,value])=>({label:hand+' '+label,action:{action:'move',hand,[field]:value},repeat:true})),
    {label:'Release '+hand,action:{action:'release',hand}}
   ]).concat([{label:'Wait 1 s',action:{action:'wait',duration:1}},{label:'Initial view',action:{action:'front'}}])
  };
  e.interface.gesture=a=>{
   if(a.type==='pick'){
    const hand=!e.hands.right?'right':!e.hands.left?'left':null;
    if(!hand)return null;const x=a.x*IMAGE_WIDTH,y=a.y*IMAGE_HEIGHT;
    const id=e.pickPixel(x,y);if(!pieces.some(o=>o.id===id))return null;
    dragHand=hand;return {action:'pick',x,y,hand};
   }
   if(a.type==='release')return null;
   if(a.type==='orbit')return {action:'look',horizontal:-a.dx*180,vertical:a.dy*120};
   if(a.type==='zoom')return {action:'look',zoom:-a.delta*.04};
   if(a.type!=='drag'||!e.hands[dragHand])return null;
   if(a.rotate)return {action:'move',hand:dragHand,...(a.alt?{roll:a.dx*180}:{yaw:-a.dx*180,pitch:-a.dy*180})};
   if(a.alt)return {action:'move',hand:dragHand,lift:-a.dy*250};
   const o=e.objects.get(e.hands[dragHand].id),v=position(o).multiplyScalar(.001);
   const project=p=>p.project(e.camera);const origin=project(v.clone()),px=project(v.clone().add(vec(.001,0,0))),pz=project(v.clone().add(vec(0,0,.001)));
   const xx=(px.x-origin.x)*IMAGE_WIDTH/2,xz=(pz.x-origin.x)*IMAGE_WIDTH/2;
   const yx=-(px.y-origin.y)*IMAGE_HEIGHT/2,yz=-(pz.y-origin.y)*IMAGE_HEIGHT/2;
   const d=xx*yz-xz*yx;if(Math.abs(d)<1e-8)return null;
   const dx=a.dx*IMAGE_WIDTH,dy=a.dy*IMAGE_HEIGHT;
   return {action:'move',hand:dragHand,right:(dx*yz-xz*dy)/d,away:-(xx*dy-dx*yx)/d};
  };
  return e.interface;
 }
};
