import {engine, THREE, vec, q, position, rotation, localOf, localPoint} from './engine.js';
import {HELD_START_ACTIONS, HELD_START_PROVENANCE} from './held-start.js';
import {CELLS} from './layout.js';
import {FORMED_TERMINAL, FORMATION_PROVENANCE} from './formed-terminal.js';
import {NATIVE_BINDINGS, OMITTED_NATIVE_BODIES, NATIVE_PROVENANCE} from './native-bindings.js';

const ID = 'spatial-support-topple-peripheral-yellow';
const COLOR = {yellow:'#f5d632',orange:'#ed8b31',purple:'#ad91d1',pink:'#df3f99'};
const PITCH = 32, CELL_R = 17, BOARD_Y = 101.5;
const COUNTER_R = 14, BASE_H = 2.6, STEM_H = 6.5, STACK_PITCH = 7.9;
const horizontal = q(90,0,0);
const xz = (i,j) => [(j-i)*PITCH/Math.SQRT2,(i+j)*PITCH/Math.SQRT2];
const height = level => 4+(5-level)*8;

export default {id:ID,canvas:[960,720],async create({canvas,seed}) {
  const e = await engine(canvas, {
    physicsScale:1000,physicsStep:1/240,solverIterations:16,contactFrequency:400,
    maxPenetrationMm:.5,auditInterval:1/60,
    density:1050,friction:.35,translation:60,rotation:90,moveTime:1,
    catchup:.25,releaseTime:.4,stableTime:.6,waitTime:1,
    normalizedPick:true,oneHand:true,handForce:2,handTorque:.02,
    tableX:400,tableZ:430,cameraTarget:[0,70,15],distance:690,
    elevation:37,azimuth:0,pickable:['new_yellow']
  });

  const bearingFaces=new Map();
  // The base/stand is a free assembly resting on the table, not anchored.
  const stand = e.object('stand','#3d4cb9');
  e.cylinder(stand,43,2,[0,1,0]);
  e.ring(stand,41.5,43,6,[0,5,0],horizontal,undefined,32);
  e.cylinder(stand,41.5,1.5,[0,7.25,0]);
  e.box(stand,[12,126,2.5],[0,71,0]);
  e.box(stand,[2.5,126,12],[0,71,0]);
  e.capsule(stand,2,0,[0,134,0]);

  // Hollow stepped shells retain the real underside cavity and low mass.
  const board = e.object('board','#3f4fc3',[0,BOARD_Y+.02,0]);
  const seats = [];
  for (const cell of CELLS) {
    const [x,z] = xz(cell.i,cell.j), h = height(cell.level);
    e.ring(board,CELL_R-1.5,CELL_R,h-1.5,[x,(h-1.5)/2,z],horizontal,undefined,24);
    const first = board.colliders.length;
    e.cylinder(board,CELL_R,1.5,[x,h-.75,z]);
    for(const c of board.colliders.slice(first))bearingFaces.set(c.handle,[h]);
    const rimFirst=board.colliders.length;
    e.ring(board,CELL_R-1.2,CELL_R,1.2,[x,h+.6,z],horizontal,undefined,24);
    for(const c of board.colliders.slice(rimFirst))bearingFaces.set(c.handle,[h+1.2]);
    seats.push({...cell,x,z,h,body:board.body,id:`seat_${cell.i}_${cell.j}`,
      colliders:board.colliders.slice(first)});
  }

  function counter(id,color,pos) {
    const o = e.object(id,COLOR[color],pos);
    // Shallow molded underside: outer rim, six radial ribs, and roof.
    e.ring(o,12.6,14,1.2,[0,.6,0],horizontal,undefined,24);
    for (let k=0;k<6;k++) {
      const a=k*Math.PI/3, r=(6.5+12.6)/2;
      e.box(o,[12.6-6.5,1.2,1],[r*Math.cos(a),.6,r*Math.sin(a)],q(0,-a*180/Math.PI,0));
    }
    const roofFirst=o.colliders.length;
    e.cylinder(o,14,1.4,[0,1.9,0]);
    for(const c of o.colliders.slice(roofFirst))bearingFaces.set(c.handle,[BASE_H]);
    const stemFirst=o.colliders.length;
    e.cylinder(o,6,6.5,[0,BASE_H+STEM_H/2,0]);
    for(const c of o.colliders.slice(stemFirst))bearingFaces.set(c.handle,[BASE_H+STEM_H]);
    o.colorName=color;
    return o;
  }

  const old=[];
  for (const seat of seats) {
    for (let k=0;k<seat.bottom_to_top.length;k++) {
      const color=seat.bottom_to_top[k],id=`old_${seat.i}_${seat.j}_${k}_${color}`;
      const o=counter(id,color,[seat.x,BOARD_Y+.04+seat.h+k*STACK_PITCH,seat.z]);
      o.cell={i:seat.i,j:seat.j,level:seat.level,stackIndex:k};
      o.originalLower=k===0?board:old.at(-1);
      old.push(o);
    }
  }
  const yellow=counter('new_yellow','yellow',[100,.02,145]);
  const all=[stand,board,...old,yellow];
  for(const o of all){o.body.setLinearDamping(.1);o.body.setAngularDamping(.2);}
  // Restore the authentic native formation state once, with actual sleep and
  // contact caches. The rendered/semantic bodies bind to their captured handles.
  const nativeBytes=new Uint8Array(await (await fetch(new URL('./formed-native.bin',import.meta.url))).arrayBuffer());
  const handleMap=e.restoreNative(nativeBytes,NATIVE_BINDINGS,OMITTED_NATIVE_BODIES);
  for(const seat of seats){seat.body=board.body;seat.colliders=seat.colliders.map(c=>e.world.getCollider(handleMap.get(c.handle)));}
  const remappedBearingFaces=[...bearingFaces].map(([h,faces])=>[handleMap.get(h),faces]);
  bearingFaces.clear();for(const [h,faces] of remappedBearingFaces){if(h===undefined)throw Error('Unbound bearing face');bearingFaces.set(h,faces);}
  for(const o of all){
    const expected=FORMED_TERMINAL[o.id];
    if(!expected||position(o).distanceTo(vec(...expected.position))>1e-5)throw Error('Native source pose mismatch: '+o.id);
  }
  const initialization={...FORMATION_PROVENANCE,...NATIVE_PROVENANCE,method:'Restore authentic native A58 world once; preserve actual contacts and sleep, no forced state correction',restoredBodyCount:all.length,nativeRestoreAudit:handleMap.nativeAudit};
  // Native die = 2: every level-2 stack is eligible, with no preferred cell.
  const targets=seats.filter(s=>s.level===2);
  const targetHandles=new Set(targets.flatMap(s=>s.colliders.map(c=>c.handle)));
  const oldIds=new Set(old.map(o=>o.id));
  let picked=false;
  e.canPick=id=>{if(id==='new_yellow')picked=true;return null;};

  // Merge only the existing render triangles per body. Their coordinates,
  // normals, material and collision geometry remain unchanged; this avoids
  // thousands of separate draw calls for the molded rims and ribs.
  const mergedGeometries=[];
  for(const o of all){
    const positions=[],normals=[];
    for(const mesh of [...o.group.children]){
      if(!mesh.isMesh||!mesh.visible)continue;
      mesh.updateMatrix();
      const g=mesh.geometry.index?mesh.geometry.toNonIndexed():mesh.geometry.clone();
      g.applyMatrix4(mesh.matrix);
      for(const x of g.attributes.position.array)positions.push(x);
      for(const x of g.attributes.normal.array)normals.push(x);
      g.dispose();o.group.remove(mesh);
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    g.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
    const mesh=new THREE.Mesh(g,o.material);mesh.castShadow=true;mesh.receiveShadow=true;
    mesh.userData.piece=o.id;o.group.add(mesh);mergedGeometries.push(g);
  }

  // Read actual contact manifolds once per diagnostic/goal tick. Source shape
  // components remain separate colliders, but no force is added by this graph.
  const owners=new Map();
  for(const o of e.objects.values())for(const c of o.colliders)owners.set(c.handle,o);
  let lastTime=-Infinity,cached=null;
  function relations(force=false) {
    const t=e.interface.time();
    if(!force&&cached&&t-lastTime<1/60-1e-9)return cached;
    lastTime=t;
    const seen=new Set(), contacts=[],edges=[],bearings=[],targetSeeds=new Set();
    for(const o of all)for(const a of o.colliders)e.world.contactPairsWith(a,b=>{
      const other=owners.get(b.handle);if(!other||other===o)return;
      const key=[a.handle,b.handle].sort((x,y)=>x-y).join(':');
      if(seen.has(key))return;seen.add(key);
      e.world.contactPair(a,b,(m,flipped)=>{
        const ny=m.normal().y*(flipped?-1:1);
        let impulse=0,minDist=Infinity,near=false;
        for(let k=0;k<m.numContacts();k++){
          const d=m.contactDist(k);minDist=Math.min(minDist,d);
          if(d<=e.physical(.04)){near=true;impulse+=m.contactImpulse(k);}
        }
        if(!near)return;
        const lower=ny>=0?o:other,upper=ny>=0?other:o;
        // A bearing patch is an actual upward contact on an exposed horizontal
        // material face, below the upper body's COM. Stem-side rubbing is not
        // continuity of the earlier top-face bearing.
        if(Math.abs(ny)>1e-6&&(lower===board||lower.colorName)){
          const upperCom=vec().copy(upper.body.worldCom());
          const lowerCollider=ny>=0?a:b,levels=bearingFaces.get(lowerCollider.handle)??[];
          for(let k=0;k<m.numSolverContacts();k++){
            const point=vec().copy(m.solverContactPoint(k)),dist=m.solverContactDist(k);
            if(dist>e.physical(.04)||point.y>=upperCom.y)continue;
            const lp=localOf(lower,point),level=levels.find(y=>Math.abs(lp.y-y)<=.04);
            if(level===undefined)continue;
            bearings.push({lower:lower.id,upper:upper.id,faceY:level,point:point.toArray(),localPoint:lp.toArray(),forceN:Math.abs(ny)*impulse/(1000/240),collider:lowerCollider.handle});
          }
        }
        contacts.push({a:o.id,b:other.id,minDistanceMm:minDist,normalY:ny,
          upwardForceN:Math.abs(ny)*impulse/(1000/240)});
        if(Math.abs(ny)>1e-6&&impulse>0){
          edges.push([lower.id,upper.id]);
          const lowerCollider=ny>=0?a:b;
          if(lower===board&&targetHandles.has(lowerCollider.handle))targetSeeds.add(upper.id);
        }
      });
    });
    const reached=new Set(['table']);
    for(let changed=true;changed;){changed=false;for(const [a,b] of edges)if(reached.has(a)&&!reached.has(b)){reached.add(b);changed=true;}}
    for(let changed=true;changed;){changed=false;for(const [a,b]of edges)if(targetSeeds.has(a)&&!targetSeeds.has(b)){targetSeeds.add(b);changed=true;}}
    const fellToTable=old.filter(o=>contacts.some(c=>(c.a===o.id&&['table','floor'].includes(c.b))||(c.b===o.id&&['table','floor'].includes(c.a)))).map(o=>o.id);
    const targetContact=targets.some(target=>e.supports(target,yellow,.04));
    cached={time:t,picked,handsEmpty:e.empty(),boardSupported:reached.has('board'),
      allOldSupported:old.every(o=>reached.has(o.id)),unsupportedOld:old.filter(o=>!reached.has(o.id)).map(o=>o.id),
      fellToTable,targetContact,newSupported:reached.has('new_yellow'),targetChainSupported:targetSeeds.has('new_yellow'),
      supportEdges:edges,contacts,bearings,quiet:e.quiet(all,3,.12),
      eligibleCornerCenters:targets.map(target=>({i:target.i,j:target.j,center:localPoint(board,vec(target.x,target.h,target.z)).toArray()})),
      boardNormal:vec(0,1,0).applyQuaternion(rotation(board)).toArray(),
      masses:Object.fromEntries(all.map(o=>[o.id,o.body.mass()]))};
    return cached;
  }

  const com=o=>vec().copy(o.body.worldCom());
  const bearingKey=p=>`${p.lower}:${p.faceY}`;
  function beginBearing(o,patch){
    const lower=e.objects.get(patch.lower);
    return {lower:patch.lower,faceY:patch.faceY,patches:[bearingKey(patch)],
      comAnchorLocal:localOf(lower,com(o)).toArray(),lossSeen:false};
  }
  const supportHistory=new Map(old.filter(o=>o.cell.stackIndex>0).map(o=>[o.id,
    beginBearing(o,{lower:o.originalLower.id,faceY:BASE_H+STEM_H})]));
  let newSupportHistory=null;
  const toppleEvents=[];let lastRuleTime=-Infinity;
  function followBearing(o,h,r,held=false){
    const patches=r.bearings.filter(p=>p.upper===o.id&&(p.lower===board.id||oldIds.has(p.lower)));
    const loaded=patches.find(p=>p.forceN>0);
    if(held)return loaded?beginBearing(o,loaded):null;
    if(!h)return loaded?beginBearing(o,loaded):null;
    const lower=e.objects.get(h.lower),expected=localPoint(lower,vec(...h.comAnchorLocal));
    const actual=com(o),descent=expected.y-actual.y;
    const reportFall=()=>{
      toppleEvents.push({time:r.time,piece:o.id,formerLower:h.lower,formerFaceY:h.faceY,
        comAnchorLocal:h.comAnchorLocal,expectedCom:expected.toArray(),actualCom:actual.toArray(),descentMm:descent});
      e.fail(o===yellow?'The new yellow counter fell off its stack or the board.':'An existing counter fell off its stack.');
      return h;
    };
    // Once the former material bearing has been lost, check its history before
    // even a renewed contact with that same face is allowed to replace it.
    if(h.lossSeen&&descent>BASE_H)return reportFall();
    const same=patches.find(p=>h.patches.includes(bearingKey(p)));
    if(same){
      const next=beginBearing(o,same);
      // Real simultaneous bearing permits an ordinary hand-off to another
      // support face. No original-body-ID lock or final-quiet exception.
      next.patches=[...new Set(patches.map(bearingKey))];
      return next;
    }
    h.lossSeen=true;
    // Keep the existing one-base-thickness physical descent test. Compare COM
    // in gravity after carrying the old anchor with its support, not an origin
    // on a body that may flip or a new arbitrary edge in the contact graph.
    if(descent>BASE_H)return reportFall();
    // A genuinely bearing new face may take over while the relation remains
    // continuous. A later landing cannot erase an already observed fall.
    return loaded?beginBearing(o,loaded):h;
  }
  e.goal=()=>{if(!picked||!e.empty()||e.interface.status().phase!=='active')return false;
    const r=relations();return r.boardSupported&&r.allOldSupported&&r.newSupported&&r.targetChainSupported&&r.quiet;};
  e.stepHook=(dt,when)=>{
    if(when!=='after'||e.interface.status().phase!=='active')return;
    const r=relations();
    if(r.fellToTable.length)return e.fail('An existing counter fell off the board onto the table.');
    if(r.time===lastRuleTime)return;lastRuleTime=r.time;
    const newOnTable=r.contacts.some(c=>(c.a===yellow.id&&['table','floor'].includes(c.b))||(c.b===yellow.id&&['table','floor'].includes(c.a)));
    if(e.empty()&&newSupportHistory&&newOnTable)return e.fail('The new yellow counter fell off its stack or the board.');
    newSupportHistory=followBearing(yellow,newSupportHistory,r,!e.empty());
    if(e.interface.status().phase!=='active')return;
    for(const o of old){const h=supportHistory.get(o.id);if(!h)continue;
      supportHistory.set(o.id,followBearing(o,h,r));
      if(e.interface.status().phase!=='active')return;
    }
  };
  e.diagnostics=()=>({seed,initialization,bodyCom:Object.fromEntries(all.map(o=>[o.id,{local:o.body.localCom(),world:o.body.worldCom()}])),developmentStage:'actual-formed-43-held-contact-finish',relations:relations(true),toppleEvents,newSupportHistory,
    sourceOldCount:34,authoredAddedCount:9,loadedOldCount:old.length,die:2,declaredGeometry:{pitch:PITCH,cellRadius:CELL_R,counterRadius:COUNTER_R,stackPitch:STACK_PITCH}});
  e.publicText=()=>e.interface.status().phase==='failed'?e.interface.status().termination:
    e.empty()?'The die is 2. Leave the yellow supported through a level-two stack and let the board settle without a topple.':'A hand holds the yellow counter. Finish its placement on any level-two stack, then release without toppling a counter.';
  e.simulate(.1);
  const prepared=[];
  for(const action of HELD_START_ACTIONS){
    const result=e.interface.submit(action);
    if(!result.accepted)throw Error('Held-start public preparation rejected: '+JSON.stringify({action,result}));
    for(let tick=0;tick<30000&&e.interface.busy()&&e.interface.status().phase==='active';tick++)e.interface.advance(.02);
    if(e.interface.busy()||e.interface.status().phase!=='active')throw Error('Held-start public preparation did not finish active');
    const state=e.interface.snapshot();
    prepared.push({action,time:state.time,hands:state.hands});
  }
  const beforeFront=e.interface.snapshot();
  const front=e.interface.submit({action:'front'});
  if(!front.accepted)throw Error('Held-start front command rejected');
  const controller=Object.fromEntries(Object.entries(e.hands).map(([name,hand])=>[name,hand?{id:hand.id,targetMm:hand.target.toArray(),quaternion:hand.quat.toArray()}:null]));
  initialization.heldStart={...HELD_START_PROVENANCE,prepared,physicalTime:beforeFront.time,controller,viewOnlyFinalAction:{action:'front'}};
  const destroy=e.interface.destroy;e.interface.destroy=()=>{mergedGeometries.forEach(g=>g.dispose());destroy();};
  return e.interface;
}};
