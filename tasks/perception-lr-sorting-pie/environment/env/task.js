import {engine,THREE,vec,q,position,rotation} from './engine.js';
import {circle,regular,plate,hull} from './geometry.js';
const ID='perception-lr-sorting-pie';
function fruit(e,o,kind,color){
 if(kind==='grapes'){for(let k=0;k<3;k++)for(let j=0;j<3-k;j++)e.capsule(o,6,0,[(j-(2-k)/2)*10,5+k*8,(j%2)*4-2],q(),color);e.box(o,[3,9,3],[0,27,0],q(0,0,-20),'#617838');}
 else if(kind==='banana'){for(let j=0;j<6;j++){const x=-20+j*8,y=8-4*Math.sin(j*Math.PI/5);e.capsule(o,5,4,[x,y,0],q(0,0,90),color);}e.box(o,[3,4,3],[-23,11,0],q(),'#69723c');}
 else if(kind==='apple'){e.capsule(o,12,3,[-4,13,0],q(),color);e.capsule(o,12,3,[4,13,0],q(),color);e.box(o,[3,8,3],[0,30,0],q(0,0,14),'#74523a');}
 else if(kind==='lemon'){e.capsule(o,11,14,[0,11,0],q(0,0,90),color);}
 else{hull(e,o,[[0,6],[4,11],[14,14],[24,10],[28,3]].flatMap(([y,r])=>circle(r,32).map(([x,z])=>[x,y,z])),color);}
}
function icon(e,base,kind,at){
 const can=document.createElement('canvas');can.width=128;can.height=128;const c=can.getContext('2d');c.fillStyle='#fff6de';c.fillRect(0,0,128,128);c.fillStyle='#74613f';
 if(kind==='banana'){c.lineWidth=22;c.strokeStyle='#74613f';c.beginPath();c.arc(64,36,34,.15,Math.PI-.15);c.stroke();}
 else if(kind==='grapes'){for(let j=0;j<3;j++)for(let k=0;k<3-j;k++){c.beginPath();c.arc(40+k*24+j*12,40+j*24,13,0,Math.PI*2);c.fill();}}
 else if(kind==='lemon'){c.beginPath();c.ellipse(64,64,39,24,-.3,0,Math.PI*2);c.fill();}
 else {c.beginPath();c.arc(kind==='apple'?49:64,65,kind==='apple'?24:34,0,Math.PI*2);c.fill();if(kind==='apple'){c.beginPath();c.arc(78,65,24,0,Math.PI*2);c.fill();}c.fillRect(61,24,6,18);}
 const tex=new THREE.CanvasTexture(can);tex.colorSpace=THREE.SRGBColorSpace;const mesh=new THREE.Mesh(new THREE.PlaneGeometry(.042,.042),new THREE.MeshBasicMaterial({map:tex,side:THREE.DoubleSide}));mesh.rotation.x=-Math.PI/2;mesh.position.set(at[0]/1000,.009,at[1]/1000);base.group.add(mesh);
}
export default {id:ID,canvas:[960,720],async create({canvas,seed}){
 const ids=['apple','grapes','banana','orange'];
 const e=await engine(canvas,{physicsScale:1000,physicsStep:1/480,solverIterations:24,softCcdPrediction:3,translation:250,rotation:90,moveTime:1,catchup:.25,releaseTime:1.5,stableTime:.5,normalizedPick:true,handForce:6,handTorque:.08,handFrequency:40,density:500,friction:.55,tableX:760,tableZ:580,cameraTarget:[0,30,45],distance:850,elevation:58,azimuth:7,pickable:ids}),types=['apple','grapes','banana','orange','lemon'],colors=['#79b93b','#963a89','#edcb34','#eb8b24','#edca31'];
 const pan=e.object('pie-pan','#d4ae70',[0,0,0],q(),true);e.cylinder(pan,145,8,[0,4,0]);
 for(let j=0;j<64;j++){const a=j*Math.PI/32,b=(j+1)*Math.PI/32;hull(e,pan,[[8,145,139],[36,145,139]].flatMap(([y,r,R])=>[a,b].flatMap(t=>[[r*Math.cos(t),y,r*Math.sin(t)],[R*Math.cos(t),y,R*Math.sin(t)]])));}
 const coords=[],examples=[];
 for(let i=0;i<5;i++){const a=-Math.PI/2+i*2*Math.PI/5,b=a+Math.PI/5;e.box(pan,[140,25,4],[70*Math.cos(a),20,70*Math.sin(a)],q(0,-a*180/Math.PI,0));const at=[77*Math.cos(b),77*Math.sin(b)];coords.push(at);icon(e,pan,types[i],[112*Math.cos(b),112*Math.sin(b)]);const sample=e.object('sample-'+i,colors[i],[47*Math.cos(b),8,47*Math.sin(b)],q(),true);fruit(e,sample,types[i],colors[i]);examples.push(sample);}
 const slots=seed%2?[2,0,3,1]:[1,3,0,2],pieces=ids.map((id,i)=>{const o=e.object(id,['#da3b31','#6fa93a','#f0cf36','#d9b832'][i],[-150+slots[i]*100,0,220],q());fruit(e,o,id,o.color);return o;});
 const occupied=pieces.map(o=>{const points=[];for(const m of o.group.children){const a=m.geometry?.attributes?.position;if(!a)continue;m.updateMatrix();for(let i=0;i<a.count;i++)points.push(vec().fromBufferAttribute(a,i).applyMatrix4(m.matrix).multiplyScalar(1000));}return [...new Map(points.map(v=>[v.toArray().map(x=>x.toFixed(4)).join(','),v])).values()];});
 const fits=(o,i)=>{const p=position(o),r=rotation(o),a=-Math.PI/2+i*2*Math.PI/5,b=a+2*Math.PI/5;return (e.supports(pan,o)||e.supports(examples[i],o))&&occupied[i].every(v=>{const w=v.clone().applyQuaternion(r).add(p);return w.y>=6.5&&Math.hypot(w.x,w.z)<=139.8&&Math.cos(a)*w.z-Math.sin(a)*w.x>=1.2&&Math.sin(b)*w.x-Math.cos(b)*w.z>=1.2;});};
 e.goal=()=>e.empty()&&pieces.every(fits)&&e.quiet(pieces,3,.2);
 e.diagnostics=()=>({seed,order:ids,clearance:95,targets:Object.fromEntries(ids.map((id,i)=>[id,[coords[i][0],8,coords[i][1]]])),fits:pieces.map(fits)});
 e.publicText=()=>null;e.simulate(.5);return e.interface;
}};
