import {createSimulation,C,THREE} from './sim.js';
import {createView,V} from './view.js';
export {C,THREE};
const interval=.25,ticksPerFrame=Math.round(interval/C.dt),middleEdge=V.middleEdge;
const local=s=>{const inv=new THREE.Quaternion().copy(s.root.rotation).invert(),c=new THREE.Vector3().copy(s.root.translation);return s.beads.map(b=>new THREE.Vector3().copy(b.position).sub(c).applyQuaternion(inv));};
class Flow{
 constructor(state){this.previous=local(state);this.bouts=[];this.current=null;this.samples=[];}
 sample(state,frame,eligible,evaluate){
  const positions=local(state),candidates=[];
  for(let i=0;i<positions.length;i++){
   const before=this.previous[i],after=positions[i],distance=after.distanceTo(before);
   if((Math.abs(before.y)<middleEdge||Math.abs(after.y)<middleEdge)&&distance>=2*C.beadRadius)candidates.push({id:i,distanceMm:distance*1000,from:before.toArray(),to:after.toArray()});
  }
  const accepted=evaluate(candidates),witnesses=accepted?[accepted]:[];
  this.previous=positions;this.samples.push({frame,moving:witnesses.length,candidateCount:candidates.length,witnesses});let completed=null;
  if(witnesses.length){
   if(!this.current)this.current={startFrame:frame-1,endFrame:frame,frames:0,eligible};
   this.current.endFrame=frame;this.current.frames++;
  }else if(this.current){completed={...this.current,duration:this.current.frames*interval};this.bouts.push(completed);this.current=null;}
  return completed;
 }
 snapshot(){return{current:this.current?{...this.current}:null,bouts:this.bouts.map(x=>({...x})),samples:this.samples.map(x=>({...x}))};}
}
export async function createFlowTask(seed=1){
 const demo=await createSimulation(seed),player=await createSimulation(seed);
 // Disclosed, lawful adult prehistory: wait1s upright, request90deg, wait4.25s.
 // The player receives no pre-roll; its full history begins at the public reset.
 demo.advance(1);const preparation=demo.submit({action:'tilt',angle:90});if(!preparation.accepted)throw Error('Adult prehistory action rejected');demo.advance(4.25);
 const view=createView({demo,player});let previousWorld={demo:demo.snapshot(),player:player.snapshot()};
 const variant=((Math.trunc(Number(seed)||1)-1 )%3+3)%3;
 const demoFlow=new Flow(demo.snapshot()),playerFlow=new Flow(player.snapshot());
 let tick=0,remainder=0,elapsed=0,stage='demonstration',phase='active',target=null,lastComparison=null,termination=null,demonstrationCompleteAt=null;
 const commands=[];
 function advance(dt){
  elapsed+=dt;remainder+=dt;let n=Math.floor((remainder+1e-12)/C.dt);remainder-=n*C.dt;
  while(n>0){
   if(tick===1*ticksPerFrame){const action={action:'tilt',angle:variant===2?0:120};demo.submit(action);commands.push({who:'demo',time:tick*C.dt,action});}
   if(tick===([2,3,2][variant])*ticksPerFrame){const action={action:'tilt',angle:0};demo.submit(action);commands.push({who:'demo',time:tick*C.dt,action});}
   const count=Math.min(n,ticksPerFrame-tick%ticksPerFrame);demo.advance(count*C.dt);player.advance(count*C.dt);tick+=count;n-=count;
   if(tick%ticksPerFrame===0){
    const frame=tick/ticksPerFrame,currentWorld={demo:demo.snapshot(),player:player.snapshot()};
    const d=demoFlow.sample(currentWorld.demo,frame,false,candidates=>view.witness('demo',previousWorld,currentWorld,candidates));
    const p=playerFlow.sample(currentWorld.player,frame,demonstrationCompleteAt!==null,candidates=>view.witness('player',previousWorld,currentWorld,candidates));previousWorld=currentWorld;
    if(d&&target===null)target={...d};
    if(target!==null&&demoFlow.current===null&&!demo.busy()&&demonstrationCompleteAt===null){stage='reproduce';demonstrationCompleteAt=frame*interval;}
    if(p?.eligible&&target&&stage==='reproduce'){
     lastComparison={targetFrames:target.frames,actualFrames:p.frames,errorFrames:p.frames-target.frames,targetDuration:target.duration,actualDuration:p.duration};
     phase=p.frames===target.frames?'success':'failed';termination=phase;
    }
   }
  }
 }
 function submit(action){const ack=player.submit(action);if(ack.accepted)commands.push({who:'player',time:tick*C.dt,action:{...action}});return ack;}
 return{demo,player,view,advance,submit,get time(){return elapsed;},get stage(){return stage;},get phase(){return phase;},get termination(){return termination;},busy:()=>player.busy(),
  snapshot:()=>({seed,variant,time:elapsed,physicsTime:tick*C.dt,stage,phase,termination,demonstrationCompleteAt,target:target?{...target}:null,lastComparison:lastComparison?{...lastComparison}:null,
   demo:demo.snapshot(),player:player.snapshot(),demoFlow:demoFlow.snapshot(),playerFlow:playerFlow.snapshot(),commands:commands.map(x=>({...x}))}),
  destroy(){view.destroy();demo.destroy();player.destroy();}};
}
