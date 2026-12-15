import {visual} from './visual.js';
import {setup,apply,complete,point,capSlots,carrierSlots,STEP} from './mechanism.js';
export default {id:'exploration-space-beans',canvas:[960,720],async create({canvas,seed=1}){
 const initial=setup(seed),rings=initial.rings,v=visual(canvas);let pending=null,time=0,phase='active';v.rest(rings);
 const failure=error=>({accepted:false,error});
 function submit(a){
  if(pending)return failure('The toy is moving.');
  if(a.action==='front'){v.front();time+=.025;return {accepted:true};}
  if(a.action==='look'){
   for(const k of ['horizontal','vertical','zoom'])if(a[k]!==undefined&&(!Number.isFinite(a[k])||Math.abs(a[k])>(k==='zoom'?100:180)))return failure('Invalid view increment.');
   v.moveView(a.horizontal??0,a.vertical??0,a.zoom??0);time+=.025;return {accepted:true};
  }
  if(phase!=='active')return failure('The task is complete.');
  if(a.action==='wait'){const d=a.duration??.25;if(!Number.isFinite(d)||d<.025||d>30)return failure('Invalid duration.');pending={op:null,elapsed:0,duration:d};return {accepted:true};}
  if(!['slide','twist','transfer'].includes(a.action))return failure('Unknown action.');
  if(!Number.isFinite(a.x)||!Number.isFinite(a.y)||a.x<0||a.x>1||a.y<0||a.y>1||!Number.isInteger(a.steps)||Math.abs(a.steps)>10)return failure('Invalid coordinate or increment.');
  const key=v.hit(a.x,a.y),kind=a.action,prefix={slide:'ring',twist:'end',transfer:'disk'}[kind];
  if(!key||!key.startsWith(prefix+'-'))return failure('Select the visible part for this action.');
  const ids=key.split('-').slice(1).map(Number),op={kind,steps:a.steps};
  if(kind==='slide'){op.side=ids[0];op.face=ids[1];}else if(kind==='twist')op.side=ids[0];else op.face=ids[0];
  pending={op,elapsed:0,duration:.16+Math.abs(op.steps)*(kind==='slide'?.18:kind==='twist'?.5:.8)};return {accepted:true};
 }
 function animate(op,t){
  if(!op)return;const angle=op.steps*t;
  if(op.kind==='slide'){
   for(let i=0;i<10;i++)v.beads[rings[op.side][op.face][i]].position.set(...point(op.side,op.face,i+angle));
  }else if(op.kind==='twist'){
   const a=angle*Math.PI/2,q=new v.T.Quaternion().setFromAxisAngle(new v.T.Vector3(1,0,0),a);v.caps[op.side].rotation.x=a;
   for(let f=0;f<4;f++)for(const i of capSlots(op.side))v.beads[rings[op.side][f][i]].position.set(...point(op.side,f,i)).applyQuaternion(q);
  }else{
   const b=op.face*Math.PI/2,axis=new v.T.Vector3(0,Math.cos(b),Math.sin(b)),q=new v.T.Quaternion().setFromAxisAngle(axis,angle*Math.PI);v.disks[op.face].quaternion.copy(q);
   for(let s=0;s<2;s++)for(const i of carrierSlots(s))v.beads[rings[s][op.face][i]].position.set(...point(s,op.face,i)).applyQuaternion(q);
  }
 }
 function advance(dt){
  if(!Number.isFinite(dt)||dt<0)throw Error('Invalid dt');time+=dt;if(!pending)return;
  pending.elapsed=Math.min(pending.duration,pending.elapsed+dt);const linear=pending.elapsed/pending.duration,t=linear*linear*(3-2*linear);animate(pending.op,t);
  if(linear>=1-1e-9){if(pending.op)apply(rings,pending.op);pending=null;v.rest(rings);if(complete(rings))phase='success';}
 }
 return {submit,advance,busy:()=>Boolean(pending),time:()=>time,observe:()=>({feedback:{},text:null}),status:()=>({phase,termination:phase==='success'?'success':null}),
  snapshot:()=>({seed,rings:rings.map(s=>s.map(r=>[...r])),reference:initial.reference,targets:v.targets(rings),camera:v.cameraState(),pending:pending?structuredClone(pending):null,time,phase,
   positions:v.beads.map(b=>b.position.toArray())}),
  // Ordinary UI uses ray-selected visible coordinates, exactly as public actions.
  identify:(x,y)=>v.hit(x,y),gesture:e=>{
   if(e.type==='zoom')return {action:'look',zoom:Math.sign(e.delta)*25};
   if(e.type==='pick'){const key=v.hit(e.x,e.y);return key?{action:{ring:'slide',end:'twist',disk:'transfer'}[key.split('-')[0]],x:e.x,y:e.y,steps:1}:null;}
   if(e.type==='release'||e.type==='drag')return null;
   return {action:'look',horizontal:(e.dx??0)*-180,vertical:(e.dy??0)*100};
  },
  controls:{hint:'Click a visible bead, end shell or central disk for one positive increment. Right-drag to orbit. Use the action JSON editor for negative or multiple increments.',buttons:[
   {label:'Initial view',action:{action:'front'}},{label:'Orbit 90°',action:{action:'look',horizontal:90}},
   {label:'Look below',action:{action:'look',vertical:-90}},{label:'Look above',action:{action:'look',vertical:90}}]},
  render:v.render,destroy:v.destroy};
}};
