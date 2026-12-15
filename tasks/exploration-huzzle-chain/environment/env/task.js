import {engine,q} from './engine.js';
import {link,separatingGap,reconstruction} from './chain-geometry.js';
import {aperture,separation} from './chain-separation.js';
import {IMAGE_WIDTH,IMAGE_HEIGHT} from './control-layout.js';
const ID='spatial-avoidance-huzzle-chain-guided-transfer';
export default {id:ID,canvas:[IMAGE_WIDTH,IMAGE_HEIGHT],async create({canvas,seed}){
 const e=await engine(canvas,{physicsScale:1000,physicsStep:1/1920,solverIterations:32,contactFrequency:400,
  maxPenetrationMm:.3,auditInterval:1/60,translation:35,rotation:60,moveTime:1,catchup:.1,releaseTime:.3,
  waitTime:1,stableTime:.2,normalizedPick:true,handForce:4,handTorque:.03,density:6600,friction:.25,
  tableX:300,tableZ:260,cameraTarget:[0,28,-4],distance:220,elevation:25,azimuth:8,pickable:['1','2','3']});
 // Candidate source-relative phase14 registration; not validated. Dimensions and hidden depth are
 // declared engineering approximations; all three whole bodies remain free.
 const A=link(e,e.object('1','#6d766e',[20,43.01,-4],q(0,0,180)),'1');
 const B=link(e,e.object('2','#68736d',[-3,37.01,-9],q(0,0,0)),'2');
 const C=link(e,e.object('3','#727b70',[8,23.01,0],q(0,90,0)),'3');
 e.pick('1','left');e.pick('2','right');
 for(const o of[A,B,C])aperture(o,o.id);
 let relations=null;e.goal=()=>{if(!e.empty())return false;relations=[separation(B,A),separation(B,C)];return relations.every(x=>x.separated);};
 e.diagnostics=()=>({seed,geometryRevision:reconstruction.revision,separation:[separation(B,A),separation(B,C)],
  wholeSolidSeparatingGapsMm:[separatingGap(B,A),separatingGap(B,C)],
  sourceSegment:'source14 1–3–2 chain, natural tabletop support; reconstructed pose and numerical dimensions approximate',independentBodies:['1','2','3']});
 e.publicText=()=> 'Initially left hand:1; right hand:2. Remove the whole two-dot link from both others and let go. Contact, backtracking and table support are allowed.';

 globalThis.chain={e,A,B,C};return e.interface;
}};
