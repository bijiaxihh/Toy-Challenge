import {engine,THREE,vec,q,position,rotation,axis} from './engine.js';
import {circle,hull} from './geometry.js';
import {assembly} from './assembly.js';
const ID='perception-brio-magnetic-clown';
function frustum(e,o,R,r,h,y=0,color){return hull(e,o,[[y-h/2,R],[y+h/2,r]].flatMap(([Y,r])=>circle(r,48).map(([x,z])=>[x,Y,z])),color);}
function face(o){const can=document.createElement('canvas');can.width=256;can.height=192;const c=can.getContext('2d');c.clearRect(0,0,256,192);for(const x of [81,175]){c.fillStyle='#fff6e9';c.beginPath();c.ellipse(x,60,23,31,0,0,Math.PI*2);c.fill();c.fillStyle='#222527';c.beginPath();c.ellipse(x,64,13,23,0,0,Math.PI*2);c.fill();c.fillStyle='#fff';c.beginPath();c.arc(x-4,57,4,0,Math.PI*2);c.fill();}c.fillStyle='#d53834';for(const x of [47,209]){c.beginPath();c.arc(x,112,18,0,Math.PI*2);c.fill();}c.beginPath();c.ellipse(128,106,19,14,0,0,Math.PI*2);c.fill();c.fillStyle='#fff7e9';c.beginPath();c.ellipse(128,143,39,24,0,0,Math.PI);c.fill();c.fillStyle='#d63832';c.beginPath();c.ellipse(128,143,29,16,0,0,Math.PI);c.fill();const tex=new THREE.CanvasTexture(can);tex.colorSpace=THREE.SRGBColorSpace;
 const g=new THREE.CylinderGeometry(.0252,.0252,.04,48,1,true,-.9,1.8),m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,side:THREE.DoubleSide}));o.group.add(m);
}
function painted(o,mesh,y0,h){const c=document.createElement('canvas');c.width=512;c.height=128;const x=c.getContext('2d');x.fillStyle='#faf6e9';x.fillRect(0,0,512,128);x.fillStyle='#cf3334';for(let i=0;i<8;i++){x.beginPath();x.moveTo(i*64,128);x.lineTo(i*64+64,128);x.lineTo(i*64+32,0);x.fill();}const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;const a=mesh.geometry.attributes.position.array,uv=[];for(let i=0;i<a.length;i+=3)uv.push((Math.atan2(a[i],a[i+2])+Math.PI)/(2*Math.PI),(a[i+1]*1000-y0)/h);mesh.geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));mesh.material=new THREE.MeshStandardMaterial({map:tex,roughness:.55});}
export default {id:ID,canvas:[960,720],async create({canvas,seed}){
 const ids=['collar','head','hat'];
 const e=await engine(canvas,{physicsScale:1000,physicsStep:1/960,solverIterations:32,softCcdPrediction:3,translation:250,rotation:90,moveTime:1,catchup:.3,releaseTime:1,stableTime:.45,normalizedPick:true,handForce:6,handTorque:.08,handFrequency:40,density:500,friction:.55,tableX:720,tableZ:520,cameraTarget:[-30,80,25],distance:740,elevation:44,azimuth:6,pickable:ids});
 const body=e.object('body','#d43435',[0,0,0],q(),true);e.cylinder(body,49,12,[0,6,0],q(),'#292c30');const low=frustum(e,body,49,42,38,31),high=frustum(e,body,42,28,35,67.5);painted(body,low.mesh,12,38);painted(body,high.mesh,50,35);body.top=85;
 const slots=seed%2?[1,2,0]:[2,0,1],pieces=ids.map((id,i)=>e.object(id,['#edc332','#dab581','#d63536'][i],[-120+slots[i]*120,[6.6,22.1,17.1][i],150],q(0,[0,29,-22][i],0)));
 const [collar,head,hat]=pieces;e.cylinder(collar,37,13);collar.bottom=-6.5;collar.top=6.5;
 e.cylinder(head,25,44);face(head);head.bottom=-22;head.top=22;
 e.cylinder(hat,31,5,[0,-14.5,0],q(),'#f5f0e6');frustum(e,hat,27,18,29,2.5);hat.bottom=-17;hat.top=17;
 for(const [y,r] of [[-2,4.2],[9,3.1]])e.capsule(hat,r,0,[0,y,24-y*.28],q(),'#fff8ed');
 const magnets=[body,...pieces];e.stepHook=(dt,phase)=>{if(phase!=='before')return;for(const a of magnets)for(const b of pieces){if(a===b)continue;const u=axis(a,vec(0,1,0)),v=axis(b,vec(0,1,0));if(u.dot(v)<.6)continue;const A=position(a).addScaledVector(u,a.top),B=position(b).addScaledVector(v,b.bottom),d=A.clone().sub(B),L=d.length();if(L>.15&&L<14&&d.dot(u)>-4){const F=d.multiplyScalar(Math.min(.65,1.7/(1+L*.15)**3)*1000/L);b.body.addForceAtPoint(F,B,true);if(!a.fixed)a.body.addForceAtPoint(F.clone().negate(),A,true);}}};
 const tex=await new THREE.TextureLoader().loadAsync(new URL('./reference.png',import.meta.url).href);tex.colorSpace=THREE.SRGBColorSpace;const ref=new THREE.Mesh(new THREE.PlaneGeometry(.1,.182),new THREE.MeshBasicMaterial({map:tex,side:THREE.DoubleSide}));ref.position.set(-.18,.118,-.06);e.scene.add(ref);
 const scorer=assembly(e,body,pieces),fits=scorer.fits;
 e.goal=()=>e.empty()&&e.quiet(pieces,3,.2)&&pieces.every(fits)&&scorer.faceVisible();
 e.diagnostics=()=>({seed,order:ids,clearance:240,targets:{collar:[0,91.5,0],head:[0,120,0],hat:[0,159,0]},fits:pieces.map(fits)});
 e.publicText=()=>null;e.simulate(.7);return e.interface;
}};
