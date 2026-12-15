import{engine,vec,q,position,axis,localPoint,THREE}from'./engine.js';
const N=19,PITCH=8;
function targetMask(alt){const pts=alt?[[5,5],[13,5],[13,13],[9,13],[9,9]]:[[5,5],[5,13],[13,13],[13,9],[9,9]],set=new Set();for(let i=1;i<pts.length;i++){const[a,b]=[pts[i-1],pts[i]],n=Math.max(Math.abs(a[0]-b[0]),Math.abs(a[1]-b[1]));for(let j=0;j<=n;j++)set.add(`${a[0]+(b[0]-a[0])*j/n},${a[1]+(b[1]-a[1])*j/n}`);}return{points:pts,set};}
export default{id:'perception-kido-magnatab',canvas:[960,720],async create({canvas,seed}){
 const e=await engine(canvas,{physicsScale:1000,physicsStep:1/480,solverIterations:20,contactFrequency:80,softCcdPrediction:2,maxPenetrationMm:1,auditInterval:1/30,translation:120,rotation:90,moveTime:1,catchup:.2,releaseTime:.5,stableTime:.5,normalizedPick:true,handForce:3,handTorque:.04,handFrequency:40,density:600,friction:.6,pickable:['stylus'],tableX:650,tableZ:440,cameraTarget:[20,30,0],distance:610,elevation:62,azimuth:4});
 const board=e.object('board','#ed3f48',[0,7,0],q(),true);e.box(board,[190,14,215]);
 const stylus=e.object('stylus','#ede6d7',[-165,6,30],q(0,0,90));e.cylinder(stylus,5,80);e.cylinder(stylus,2.5,8,[0,-44,0],q(),'#af9c75');
 const balls=[],mat=new THREE.MeshStandardMaterial({color:'#b9bec1',metalness:.85,roughness:.25}),holeMat=new THREE.MeshStandardMaterial({color:'#292323',roughness:1}),geom=new THREE.SphereGeometry(.0025,12,8),holeGeom=new THREE.CylinderGeometry(.0033,.0033,.0003,16);
 for(let z=0;z<N;z++)for(let x=0;x<N;x++){const px=(x-9)*PITCH,pz=(z-9)*PITCH-10,hole=new THREE.Mesh(holeGeom,holeMat);hole.position.set(px/1000,.0142,pz/1000);e.scene.add(hole);const m=new THREE.Mesh(geom,mat);m.position.set(px/1000,.0095,pz/1000);e.scene.add(m);balls.push({x,z,px,pz,h:.0,v:0,latched:false,mesh:m});}
 const target=targetMask(seed%2===0),canvas2=document.createElement('canvas');canvas2.width=420;canvas2.height=460;const c=canvas2.getContext('2d');c.fillStyle='#ef4148';c.fillRect(0,0,420,460);for(let z=0;z<N;z++)for(let x=0;x<N;x++){c.beginPath();c.arc(30+x*20,35+z*20,6,0,Math.PI*2);c.fillStyle=target.set.has(`${x},${z}`)?'#e6ebec':'#292323';c.fill();}
 const texture=new THREE.CanvasTexture(canvas2);texture.colorSpace=THREE.SRGBColorSpace;const card=new THREE.Sprite(new THREE.SpriteMaterial({map:texture,depthTest:true}));card.position.set(.20,.125,-.09);card.scale.set(.16,.175,1);e.scene.add(card);
 // Each captive steel bead has one vertical degree of freedom between physical
 // socket limits. A nearby magnetic tip pulls it up; the aperture lip retains it.
 // The broad nonmagnetic end presses a bead back through the lip.
 e.stepHook=(dt,phase)=>{if(phase!=='after')return;const tip=localPoint(stylus,vec(0,-48,0)),eraser=localPoint(stylus,vec(0,40,0));for(const b of balls){const d=Math.hypot(tip.x-b.px,tip.z-b.pz),vertical=tip.y-(9.5+b.h),pull=d<4&&vertical>-1&&vertical<9;const press=Math.hypot(eraser.x-b.px,eraser.z-b.pz)<5&&eraser.y<18&&eraser.y>12;
  if(press){b.latched=false;b.v=-25;}if(!b.latched){const force=pull?1000-30*b.v:-150-25*b.v;b.v+=force*dt;b.h=Math.max(0,Math.min(6.0,b.h+b.v*dt));if(b.h<=0)b.v=Math.max(0,b.v);if(b.h>=6&&pull){b.latched=true;b.v=0;}}else b.h=6;b.mesh.position.y=(9.5+b.h)/1000;}};
 function score(){const raised=balls.filter(b=>b.latched).map(b=>`${b.x},${b.z}`);return{raised,missing:[...target.set].filter(k=>!raised.includes(k)),extra:raised.filter(k=>!target.set.has(k))};}
 e.goal=()=>{const s=score();return e.empty()&&s.missing.length===0&&s.extra.length===0;};e.diagnostics=()=>({targetPoints:target.points,...score()});e.publicText=()=>null;e.simulate(.5);const destroy=e.interface.destroy;e.interface.destroy=()=>{texture.dispose();card.material.dispose();mat.dispose();holeMat.dispose();geom.dispose();holeGeom.dispose();destroy();};return e.interface;
}};
