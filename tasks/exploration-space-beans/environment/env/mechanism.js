// Ideal indexed groove mechanics. Every transition preserves individual bead IDs.
// No colour-dependent action, solver shortcut, or required manipulation sequence.
import {BOTTOM_PATHS} from './endgames.js';
export const COUNT=10, STEP=36, A=68, R=22, HEIGHT=60, BEAD=6;
export const COLORS=['#ffd43d','#24cad0','#a57ce9','#ff7296','#81cf46','#ef9950','#e7e8df','#659aed'];
export const mod=(n,m)=>((n%m)+m)%m;
export const capSlots=side=>side===0?[5,6,7,8,9]:[0,1,2,3,4];
export const carrierSlots=side=>side===0?[1,2,3]:[6,7,8];
export function fresh(){return Array.from({length:2},(_,s)=>Array.from({length:4},(_,f)=>Array.from({length:COUNT},(_,i)=>(s*4+f)*COUNT+i)));}
export function colour(id){return Math.floor(id/COUNT);}
export function complete(rings){return rings.every(end=>end.every(ring=>ring.every(b=>colour(b)===colour(ring[0]))));}
export function apply(rings,op){
 const before=rings.map(end=>end.map(r=>[...r]));
 if(op.kind==='slide'){
  for(let i=0;i<COUNT;i++)rings[op.side][op.face][mod(i+op.steps,COUNT)]=before[op.side][op.face][i];
 }else if(op.kind==='twist'){
  for(let f=0;f<4;f++)for(const i of capSlots(op.side))rings[op.side][mod(f+op.steps,4)][i]=before[op.side][f][i];
 }else if(op.kind==='transfer'){
  if(mod(op.steps,2))for(let side=0;side<2;side++)for(const i of carrierSlots(side))rings[1-side][op.face][mod(i+5,COUNT)]=before[side][op.face][i];
 }else throw Error('Unknown mechanism operation');
}
export function inverse(op){return {...op,steps:-op.steps};}
export function setup(seed){
 const variant=mod(Math.max(1,Math.trunc(seed))-1,256),rings=fresh();
 const increments=[1,-2,-1,2];
 const shifts=[increments[variant%4],increments[mod(Math.floor(variant/4)+1,4)]];
 // Sixteen bottom-ring patterns and four offsets at each end make 256
 // reproducible reachable instances. Front/top rings are initially unchanged.
 const scramble=BOTTOM_PATHS[Math.floor(variant/16)].map(code=>code==='T'
  ?{kind:'transfer',face:2,steps:1}
  :{kind:'slide',side:code[0]==='L'?0:1,face:2,steps:Number(code.slice(1))});
 for(let side=0;side<2;side++)scramble.push(
  {kind:'twist',side,steps:1},{kind:'slide',side,face:3,steps:shifts[side]},
  {kind:'twist',side,steps:-1},{kind:'slide',side,face:3,steps:-shifts[side]});
 for(const op of scramble)apply(rings,op);
 return {rings,scramble,reference:scramble.slice().reverse().map(inverse)};
}
export function point(side,face,slot){
 const a=(-72+slot*STEP)*Math.PI/180,b=face*Math.PI/2;
 return [(side?A:-A)+R*Math.cos(a),HEIGHT*Math.cos(b)+R*Math.sin(a)*Math.sin(b),HEIGHT*Math.sin(b)-R*Math.sin(a)*Math.cos(b)];
}
