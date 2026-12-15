import {engine,position,rotation,vec,q} from './engine.js';
import {buildGeometry,G} from './geometry.js';

export default {id:'spatial-avoidance-caged-star-pdf',canvas:[960,720],async create({canvas,seed}){
 const e=await engine(canvas,{physicsScale:1000,refreshCageCache:true,physicsStep:1/12000,solverIterations:24,contactFrequency:360,
  softCcdPrediction:.5,maxPenetrationMm:.3,auditInterval:1/12000,translation:80,rotation:90,moveTime:1,
  catchup:.3,releaseTime:.3,waitTime:1,stableTime:.1,normalizedPick:true,handForce:8,handTorque:.2,
  handFrequency:60,density:8500,friction:.3,pickable:['star'],oneHand:true,
  tableX:700,tableZ:600,cameraTarget:[0,74,0],distance:330,elevation:16,azimuth:18,maxViewDistance:1500});
 const scene=buildGeometry(e),{star,cage,envelope}=scene,trace=[];let last=-1,cleared=false,minEnvelopeGap=null;
 e.pick('star','right');
 e.goal=()=>{
  const p=position(star);if(Math.hypot(p.x,p.z)<5&&p.y>20&&p.y<125){cleared=false;return false;}
  let gap=Infinity;
  for(const c of star.colliders)for(const hull of envelope){
    const hit=c.contactShape(hull,vec(),q(),1);
    if(hit)gap=Math.min(gap,hit.distance);
    if(hit&&hit.distance<-.01){cleared=false;minEnvelopeGap=gap;return false;}
  }
  cleared=true;minEnvelopeGap=Number.isFinite(gap)?gap:null;return true;
 };
 e.stepHook=(dt,phase)=>{if(phase!=='after'||e.elapsed-last<1/60)return;last=e.elapsed;
  trace.push({time:e.elapsed,position:position(star).toArray(),quaternion:rotation(star).toArray(),velocity:e.speed(star),holding:e.hands.right?.id??null});};
 e.diagnostics=()=>({reconstruction:'User PDF image; declared engineered dimensions; no original version or scores inherited',
  completeStarClear:cleared,minEnvelopeGap,trace,geometry:G});
 globalThis.cagedStar={e,...scene};return e.interface;
}};
