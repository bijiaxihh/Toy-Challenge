import {picturePort} from './picture.js';
import { SOURCE } from './source-data.js';
export { SOURCE };

// Coordinates are cubie pitches. Positive turns are clockwise viewed inward.
// This is the source's ideal permission constraint, not a pawl/force model.
export const TURN_SECONDS_PER_QUARTER = 0.35; // uncalibrated display timing
export const FACE_NORMALS = Object.freeze({U:[0,1,0],D:[0,-1,0],R:[1,0,0],L:[-1,0,0],F:[0,0,1],B:[0,0,-1]});
export const FACE_BASES = Object.freeze({
  U:{u:[1,0,0],v:[0,0,-1]},D:{u:[1,0,0],v:[0,0,1]},
  R:{u:[0,0,-1],v:[0,1,0]},L:{u:[0,0,1],v:[0,1,0]},
  F:{u:[1,0,0],v:[0,1,0]},B:{u:[-1,0,0],v:[0,1,0]}
});
export const FACE_COLORS = Object.freeze({U:'#38383c',D:'#eeeeea',R:'#a93846',L:'#e7ce35',F:'#26528c',B:'#7d9d42'});
export const ARROW_FACES = Object.freeze(SOURCE.arrowFaces);
const I=()=>[[1,0,0],[0,1,0],[0,0,1]];
const clone=x=>structuredClone(x);
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const mv=(m,v)=>m.map(r=>dot(r,v));
const mm=(a,b)=>a.map(r=>[0,1,2].map(j=>r.reduce((s,x,k)=>s+x*b[k][j],0)));
const near=(a,b,eps=1e-8)=>a.every((x,i)=>Math.abs(x-b[i])<eps);
const normalize=v=>{const length=Math.hypot(...v);return v.map(x=>x/length);};
function rotation(n,a,integer=false){
  const c=Math.cos(a),s=Math.sin(a),k=[[0,-n[2],n[1]],[n[2],0,-n[0]],[-n[1],n[0],0]];
  return n.map((x,i)=>n.map((y,j)=>{
    const v=(i===j?c:0)+(1-c)*x*y+s*k[i][j];return integer?Math.round(v):v;
  }));
}
function homeFromId(id){return [...id].reduce((p,f)=>p.map((x,i)=>x+FACE_NORMALS[f][i]),[0,0,0]);}
function stickers(id,home){
  return [...id].map(f=>{
    const normal=[...FACE_NORMALS[f]],{u,v}=FACE_BASES[f];
    const hasArrow=id.length===2&&[...ARROW_FACES[f]].some(a=>id.includes(a));
    const arrow=hasArrow?(['U','R','F'].includes(f)?'white':'black'):null;
    const sign=arrow==='white'?-1:1;
    return {homeFace:f,normal,color:FACE_COLORS[f],colorName:SOURCE.nativeColourFrame[f],u:[...u],v:[...v],
      facelet:[dot(home,u),dot(home,v)],arrow,
      arrowTangent:arrow?cross(normal,home).map(x=>x*sign):null};
  });
}
function makeState(){
  return {cubies:SOURCE.initialPoses.map(p=>{
    const id=p.piece,home=homeFromId(id);
    return {id,home,pos:[...home],ori:I(),stickers:stickers(id,home)};
  }),active:null,revision:0};
}
export const createSolvedState=()=>makeState();
// Legal outer turns from the completed picture; no direct centre rotations or
// edited poses. Only the historical inventory/colours/arrows come from SOURCE.
export const CONSTRUCTION = [["U",2],["D",-2],["F",-3],["B",3],["R",1],["L",3],["U",-2],["D",2],["F",-3],["B",3],["R",-3],["U",-2],["R",-3]];
export function createInitialState(){
  const state=createSolvedState();
  for(const [face,q] of CONSTRUCTION){
    if(!planTurn(state,face,q).accepted)throw new Error('Unreachable picture setup');
    advance(state,state.active.duration);
  }
  state.revision=0;
  return state;
}

export function permission(state,face){
  const n=FACE_NORMALS[face];if(!n)throw new RangeError('Unknown internal face');
  const arrows=[];
  for(const c of state.cubies)for(const s of c.stickers){
    if(s.arrow&&near(mv(c.ori,s.normal),n)&&Math.abs(dot(c.pos,n)-1)<1e-8)
      arrows.push({cubieId:c.id,type:s.arrow,position:[...c.pos],tangent:mv(c.ori,s.arrowTangent)});
  }
  const white=arrows.filter(a=>a.type==='white').length,black=arrows.length-white;
  const allowed=white&&black?[]:white?[1]:black?[-1]:[1,-1];
  return {face,white,black,allowed,clockwise:allowed.includes(1),counterClockwise:allowed.includes(-1),arrows};
}
export function planTurn(state,face,signedQuarterTurns,options={}){
  if(!FACE_NORMALS[face])throw new RangeError('Unknown internal face');
  if(!Number.isInteger(signedQuarterTurns)||![-3,-2,-1,1,2,3].includes(signedQuarterTurns))throw new RangeError('Use signed 90, 180 or 270 degree turns');
  if(state.active)return {accepted:false,blocked:false,reason:'motion-in-progress'};
  const p=permission(state,face);
  if(!p.allowed.includes(Math.sign(signedQuarterTurns)))return {accepted:false,blocked:true,reason:'native-arrow-constraint',permission:p};
  const duration=options.duration??Math.abs(signedQuarterTurns)*TURN_SECONDS_PER_QUARTER;
  if(!Number.isFinite(duration)||duration<=0)throw new RangeError('Duration must be positive');
  const axis=[...FACE_NORMALS[face]],moving=state.cubies.filter(c=>Math.abs(dot(c.pos,axis)-1)<1e-8);
  if(moving.length!==9)throw new Error('A turn requires a complete aligned outer layer');
  state.active={face,axis,signedQuarterTurns,duration,elapsed:0,movingIds:moving.map(c=>c.id),
    from:moving.map(c=>({id:c.id,pos:[...c.pos],ori:clone(c.ori)}))};
  return {accepted:true,blocked:false,permission:p,motion:motionInfo(state)};
}
function motionInfo(state){
  const a=state.active;if(!a)return null;
  const progress=Math.min(1,a.elapsed/a.duration);
  return {face:a.face,axis:[...a.axis],signedQuarterTurns:a.signedQuarterTurns,
    angleRadians:-a.signedQuarterTurns*Math.PI/2*progress,progress,duration:a.duration,
    remaining:Math.max(0,a.duration-a.elapsed),movingIds:[...a.movingIds]};
}
export function advance(state,dt){
  if(!Number.isFinite(dt)||dt<0)throw new RangeError('Advance time must be finite and nonnegative');
  const a=state.active;if(!a)return snapshot(state);
  a.elapsed=Math.min(a.duration,a.elapsed+dt);
  const done=a.elapsed>=a.duration,angle=-a.signedQuarterTurns*Math.PI/2*(a.elapsed/a.duration),r=rotation(a.axis,angle,done);
  for(const start of a.from){
    const c=state.cubies.find(c=>c.id===start.id);c.pos=mv(r,start.pos);c.ori=mm(r,start.ori);
    if(done){c.pos=c.pos.map(Math.round);c.ori=c.ori.map(row=>row.map(Math.round));}
  }
  if(done){state.active=null;state.revision++;}
  return snapshot(state);
}
// Author check helper only. The ordinary UI uses planTurn/advance.
export function turn(state,face,signedQuarterTurns){
  const outcome=planTurn(state,face,signedQuarterTurns);
  if(outcome.accepted)advance(state,state.active.duration);
  return {...outcome,snapshot:snapshot(state)};
}
export function isMonochrome(state){
  if(state.active)return false;
  // Actual centre positions define the cube frame, so whole-object orientation
  // is irrelevant to the colour condition. No source ID or action-history test.
  const centers=state.cubies.filter(c=>c.stickers.length===1);
  if(centers.length!==6)return false;
  const sides=centers.map(c=>({normal:normalize(c.pos),color:c.stickers[0].colorName,count:0}));
  for(const s of sides)if(sides.filter(t=>Math.abs(dot(s.normal,t.normal))<1e-8).length!==4)return false;
  const first=sides[0].normal,second=sides.find(s=>Math.abs(dot(first,s.normal))<1e-8)?.normal;
  if(!second)return false;
  const reference=[first,second,cross(first,second)];
  const occupied=new Set();
  for(const c of state.cubies){
    if(c.ori.some((row,i)=>c.ori.some((other,j)=>Math.abs(dot(row,other)-(i===j?1:0))>1e-8))||dot(cross(c.ori[0],c.ori[1]),c.ori[2])<1-1e-8)return false;
    const grid=reference.map(n=>dot(c.pos,n));
    if(grid.some(x=>Math.abs(x-Math.round(x))>1e-8||Math.abs(x)>1+1e-8))return false;
    const key=grid.map(Math.round).join(',');if(occupied.has(key))return false;occupied.add(key);
    for(const s of c.stickers){
      const normal=mv(c.ori,s.normal),side=sides.find(x=>near(normal,x.normal));
      if(!side||side.color!==s.colorName||Math.abs(dot(c.pos,side.normal)-1)>1e-8)return false;
      side.count++;
    }
  }
  return occupied.size===26&&sides.every(s=>s.count===9);
}
// Read the two visible marks on their current material surfaces. No cubie ID,
// saved solution orientation, world axis, camera or turn history enters the match.
export function pictureConnections(state){
  const rings=[],beads=[];
  for(const c of state.cubies)for(const s of c.stickers){
    const port=picturePort(s.homeFace,s.facelet);if(!port)continue;
    const basis=(coeff)=>mv(c.ori,s.u.map((x,i)=>coeff[0]*x+coeff[1]*s.v[i]));
    const end=basis(port.point).map((x,i)=>x+c.pos[i]);
    (port.kind==='ring'?rings:beads).push({colour:s.colorName,end,normal:mv(c.ori,s.normal),out:basis(port.out)});
  }
  return rings.map(r=>({colour:r.colour,connected:beads.some(b=>r.colour===b.colour&&
    near(r.end,b.end)&&near(r.normal,b.normal)&&near(r.out,b.out.map(x=>-x)))}));
}
export function isSolved(state){
  if(!isMonochrome(state))return false;
  const joints=pictureConnections(state);
  return joints.length===6&&joints.every(p=>p.connected);
}
export function snapshot(state){return {cubies:clone(state.cubies),busy:!!state.active,motion:motionInfo(state),solved:isSolved(state),revision:state.revision};}
