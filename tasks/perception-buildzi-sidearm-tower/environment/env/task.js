import {engine,vec,q,position,rotation,axis,localPoint,THREE} from './engine.js';
const CELLS=await(await fetch(new URL('./pieces.json',import.meta.url))).json();
const COLORS={pink_U:'#f14c9f',red_V:'#f34032',green_N:'#82dc43',orange_W:'#f9a329',cyan_X:'#65d1cd',blue_F:'#267bc7',yellow_L:'#f1df36',purple_T:'#8e3a9e'};
const CENTERS=Object.fromEntries(Object.entries(CELLS).map(([id,c])=>[id,[c.reduce((s,p)=>s+p[0]+.5,0)/5,c.reduce((s,p)=>s+p[1]+.5,0)/5]]));
const UNIT=25,EDGE=.25,DEPTH=25;
// Shared plastic manufacturing approximation: every exposed profile edge is
// inset 0.25 mm from the nominal cell grid. Internal cell joins remain solid.
// The same allowance applies to all eight shapes, not a special yellow slot.
function addPiece(e,o,id){
 const cells=CELLS[id],center=CENTERS[id],has=(x,y)=>cells.some(p=>p[0]===x&&p[1]===y),rectangles=[];
 for(const [x,y]of cells){
  const x0=x*UNIT+(!has(x-1,y)?EDGE:0),x1=(x+1)*UNIT-(!has(x+1,y)?EDGE:0);
  const y0=y*UNIT+(!has(x,y-1)?EDGE:0),y1=(y+1)*UNIT-(!has(x,y+1)?EDGE:0);
  e.box(o,[x1-x0,y1-y0,DEPTH-2*EDGE],[(x0+x1)/2-center[0]*UNIT,(y0+y1)/2-center[1]*UNIT,0]).visible=false;
  rectangles.push([x0,x1,y0,y1]);
 }
 // Render the exact rectangle union once, eliminating artificial cell seams.
 const xs=[...new Set(rectangles.flatMap(r=>r.slice(0,2)))].sort((a,b)=>a-b),ys=[...new Set(rectangles.flatMap(r=>r.slice(2)))].sort((a,b)=>a-b);
 const filled=(i,j)=>i>=0&&j>=0&&i<xs.length-1&&j<ys.length-1&&rectangles.some(([x0,x1,y0,y1])=>(xs[i]+xs[i+1])/2>x0&&(xs[i]+xs[i+1])/2<x1&&(ys[j]+ys[j+1])/2>y0&&(ys[j]+ys[j+1])/2<y1);
 const edges=[];
 for(let i=0;i<xs.length-1;i++)for(let j=0;j<ys.length-1;j++)if(filled(i,j)){
  if(!filled(i,j-1))edges.push([[xs[i],ys[j]],[xs[i+1],ys[j]]]);
  if(!filled(i+1,j))edges.push([[xs[i+1],ys[j]],[xs[i+1],ys[j+1]]]);
  if(!filled(i,j+1))edges.push([[xs[i+1],ys[j+1]],[xs[i],ys[j+1]]]);
  if(!filled(i-1,j))edges.push([[xs[i],ys[j+1]],[xs[i],ys[j]]]);
 }
 const outline=[edges[0][0]],start=edges[0][0].join(',');let next=edges[0][1];
 while(next.join(',')!==start){outline.push(next);const edge=edges.find(e=>e[0][0]===next[0]&&e[0][1]===next[1]);if(!edge)throw Error('Invalid solid profile');next=edge[1];}
 const shape=new THREE.Shape(outline.map(p=>new THREE.Vector2((p[0]-center[0]*UNIT)/1000,(p[1]-center[1]*UNIT)/1000)));
 const geometry=new THREE.ExtrudeGeometry(shape,{depth:(DEPTH-2*EDGE)/1000,bevelEnabled:false,steps:1});geometry.translate(0,0,-(DEPTH-2*EDGE)/2000);
 const mesh=new THREE.Mesh(geometry,o.material);mesh.castShadow=true;mesh.receiveShadow=true;mesh.userData.piece=id;o.group.add(mesh);return geometry;
}
export default {id:'spatial-support-buildzi-sidearm-tower',canvas:[960,720],async create({canvas,seed}){
 const e=await engine(canvas,{physicsScale:1000,physicsStep:1/1920,solverIterations:64,contactFrequency:120,
  softCcdPrediction:3,maxPenetrationMm:.6,auditInterval:1/60,translation:160,rotation:90,moveTime:1,
  catchup:.35,releaseTime:.6,stableTime:1,normalizedPick:true,handForce:5,handTorque:.04,handFrequency:45,
  density:1050,friction:.5,tableX:900,tableZ:650,cameraTarget:[35,155,0],distance:1050,elevation:29,azimuth:18});
 const objects={},visuals=[];
 for(const id of Object.keys(CELLS)){
  const c=CENTERS[id],built=['pink_U','red_V','green_N','orange_W'].includes(id);
  const loose={cyan_X:[-210,DEPTH/2,110],blue_F:[-170,DEPTH/2,-100],yellow_L:[190,DEPTH/2,150],purple_T:[235,DEPTH/2,-60]};
  const o=e.object(id,COLORS[id],built?[c[0]*UNIT,c[1]*UNIT,0]:loose[id],built?q():q(90,0,id==='blue_F'?20:0));
  visuals.push(addPiece(e,o,id));objects[id]=o;
 }
 // The source product photograph is the public colored construction target.
 // It is shown as a reference card, not an alignment/coordinate overlay.
 const texture=await new THREE.TextureLoader().loadAsync(new URL('./target-photo.jpg',import.meta.url).href);
 texture.colorSpace=THREE.SRGBColorSpace;
 const mat=new THREE.SpriteMaterial({map:texture,depthTest:true});
 const card=new THREE.Sprite(mat);card.position.set(.31,.255,-.17);card.scale.set(.12,.213,1);e.scene.add(card);
 function relationships(){
  const contacts=Object.fromEntries(Object.entries(objects).map(([id,o])=>[id,Object.entries(objects).filter(([other,p])=>other!==id&&e.touching(o,p,.12)).map(([other])=>other)]));
  const tableContacts=Object.keys(objects).filter(id=>e.supports(e.table,objects[id],.12));
  const connected=new Set(tableContacts),queue=[...tableContacts];
  while(queue.length)for(const next of contacts[queue.shift()])if(!connected.has(next)){connected.add(next);queue.push(next);}
  // Match the colored cell arrangement, after removing whole-tower translation
  // and yaw. Depth is intentionally not a target coordinate: real contact and
  // free stability determine admissible overlap. Face flips/symmetric shapes
  // work through cell geometry, not a required quaternion or exact contact graph.
  const base=objects.pink_U,origin=position(base),right=axis(base,vec(1,0,0));right.y=0;right.normalize();
  const errors={};
  for(const [id,o]of Object.entries(objects)){
   const c=CENTERS[id],actual=CELLS[id].map(([x,y])=>localPoint(o,vec((x+.5-c[0])*UNIT,(y+.5-c[1])*UNIT,0)).sub(origin)).map(p=>[p.dot(right),p.y]);
   const desired=CELLS[id].map(([x,y])=>[(x+.5-CENTERS.pink_U[0])*UNIT,(y+.5-CENTERS.pink_U[1])*UNIT]);
   // One-to-one bottleneck assignment prevents one projected cell from being
   // counted twice. It still accepts equivalent faces and symmetric pieces.
   const dp=Array(32).fill(Infinity);dp[0]=0;
   for(let mask=0;mask<31;mask++){
    const k=mask.toString(2).replaceAll('0','').length;
    for(let j=0;j<5;j++)if(!(mask&(1<<j))){const n=mask|(1<<j),d=Math.hypot(actual[k][0]-desired[j][0],actual[k][1]-desired[j][1]);dp[n]=Math.min(dp[n],Math.max(dp[mask],d));}
   }
   errors[id]=dp[31];
  }
  return {contacts,tableContacts,connected:[...connected],shapeDeviationMm:errors};
 }
 e.goal=()=>{
  if(!e.empty()||!e.quiet(Object.values(objects),2,.06))return false;
  const r=relationships();
  // Half of a visible cell is a coarse recognition margin, not a placement
  // sweet-spot. Physics handles whether that arrangement actually stands.
  return r.tableContacts.length===1&&r.tableContacts[0]==='pink_U'&&r.connected.length===8&&
   e.touching(objects.pink_U,objects.yellow_L,.12)&&e.supports(objects.yellow_L,objects.purple_T,.12)&&
   Object.values(r.shapeDeviationMm).every(v=>v<UNIT*.5);
 };
 e.diagnostics=()=>({seed,nominalCellMm:UNIT,profileEdgeInsetMm:EDGE,...relationships()});
 e.publicText=()=>e.empty()?'Reproduce the colored upright tower and leave it standing freely.':'One or both hands hold a block. Release both hands to complete the tower.';
 e.simulate(2);
 const destroy=e.interface.destroy;e.interface.destroy=()=>{texture.dispose();mat.dispose();visuals.forEach(g=>g.dispose());destroy();};
 return e.interface;
}};
