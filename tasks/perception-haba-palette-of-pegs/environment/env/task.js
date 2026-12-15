import{engine,vec,q,position,axis,THREE}from'./engine.js';
const C=['#d83435','#ed923b','#d3ca28','#72a343','#52a5c7','#30458c','#994c99','#d84f83'];
function card(e,objects,target){const s=new THREE.Scene();s.background=new THREE.Color('#f9f5e5');s.add(new THREE.HemisphereLight('#fff','#a09075',2));const l=new THREE.DirectionalLight('#fff',3);l.position.set(.3,.8,.6);s.add(l);for(const[id,o]of Object.entries(objects)){const a=o.group.clone(true);if(target[id])a.position.set(...target[id].map(v=>v/1000));else a.position.copy(o.body.translation()).multiplyScalar(.001);a.quaternion.copy(q());s.add(a);}const c=new THREE.OrthographicCamera(-.13,.13,.13,-.13,.01,2);c.position.set(.2,.7,.45);c.lookAt(0,.02,0);const rt=new THREE.WebGLRenderTarget(440,440);e.renderer.setRenderTarget(rt);e.renderer.render(s,c);e.renderer.setRenderTarget(null);const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:rt.texture,depthTest:true}));sp.position.set(.235,.18,-.12);sp.scale.set(.19,.19,1);e.scene.add(sp);return()=>{rt.dispose();sp.material.dispose();};}
export default{id:'perception-haba-palette-of-pegs',canvas:[960,720],async create({canvas,seed}){
 const e=await engine(canvas,{physicsScale:1000,physicsStep:1/960,solverIterations:32,contactFrequency:100,softCcdPrediction:2,maxPenetrationMm:1,auditInterval:1/30,translation:180,rotation:90,moveTime:1,catchup:.3,releaseTime:.8,stableTime:.6,normalizedPick:true,handForce:5,handTorque:.06,handFrequency:40,density:600,friction:.6,tableX:720,tableZ:470,cameraTarget:[25,55,0],distance:760,elevation:40,azimuth:8});
 const o={},spots=[];o.board=e.object('board','#dfc594',[0,9,0],q(),true);e.box(o.board,[212,18,212]);
 for(let z=0;z<4;z++)for(let x=0;x<4;x++){const i=z*4+x,p=[(x-1.5)*48,38,(z-1.5)*48];spots.push(p);const a=e.object('peg_'+i,C[(x+z*2)%8],p,q(),true);e.cylinder(a,9,40);o['peg_'+i]=a;}
 const ids=['ring_0','ring_1','ring_2','ring_3'],slots=seed%2===0?[1,7,10,12]:[2,4,11,13],targets={};
 for(let i=0;i<4;i++){const id=ids[i];o[id]=e.object(id,C[[2,5,6,0][i]],[-115+i*65,7,166]);e.ring(o[id],12,22,14,[0,0,0],q(90),undefined,48);targets[id]=[spots[slots[i]][0],25,spots[slots[i]][2]];}
 const dispose=card(e,o,targets);
 function relations(){return Object.fromEntries(ids.map(id=>[id,{distance:position(o[id]).distanceTo(vec(...targets[id])),up:Math.abs(axis(o[id],vec(0,1,0)).y),supported:e.supports(o.board,o[id],.3)}]));}
 e.goal=()=>e.empty()&&e.quiet(ids.map(id=>o[id]),3,.1)&&Object.values(relations()).every(r=>r.distance<6&&r.up>.99&&r.supported);
 e.diagnostics=()=>({targetSlots:slots,relations:relations()});e.publicText=()=>null;e.simulate(1);const destroy=e.interface.destroy;e.interface.destroy=()=>{dispose();destroy();};return e.interface;
}};
