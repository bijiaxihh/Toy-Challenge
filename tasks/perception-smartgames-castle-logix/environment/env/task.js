import{engine,vec,q,position,axis,localOf,localPoint,THREE}from'./engine.js';
import {cylinderPrisms,boreContainment} from './bore-containment.js';
const LENGTHS={short:48,medium:96,long:144};
const SHAFTS=Object.fromEntries(Object.entries(LENGTHS).map(([id,L])=>[id,cylinderPrisms(9,L)]));
function castleBlock(e,o,width,holes,color){
 e.perforated(o,[[-width/2,-24],[width/2,-24],[width/2,24],[-width/2,24]],holes.map(x=>({x,y:0,r:12})),48,[0,0,0],q(90));
 const canvas=document.createElement('canvas');canvas.width=width*4;canvas.height=192;const c=canvas.getContext('2d');c.fillStyle='#dfbd7f';c.fillRect(0,0,canvas.width,canvas.height);c.fillStyle=color;c.fillRect(6,12,canvas.width-12,174);c.fillStyle='#dfbd7f';
 for(let x=24;x<canvas.width;x+=48){c.fillRect(x,0,20,26);c.fillRect(x,65,12,55);}
 const t=new THREE.CanvasTexture(canvas);t.colorSpace=THREE.SRGBColorSpace;const m=new THREE.Mesh(new THREE.PlaneGeometry(width/1000,.048),new THREE.MeshStandardMaterial({map:t,roughness:.8}));m.position.z=.0241;m.userData.piece=o.id;o.group.add(m);
}
function tower(e,o,L){
 e.cylinder(o,9,L);const n=24,pts=[[0,L/2+33,0],...Array.from({length:n},(_,i)=>[20*Math.cos(i*2*Math.PI/n),L/2,20*Math.sin(i*2*Math.PI/n)])],faces=[];
 for(let i=0;i<n;i++){faces.push([0,(i+1)%n+1,i+1]);if(i>0&&i<n-1)faces.push([1,i+1,i+2]);}e.convex(o,pts,faces,[0,0,0],q(),'#1e588f');e.capsule(o,7,0,[0,L/2+37,0],q(),'#f5ce32');
}
function card(e,objs,targets){
 const s=new THREE.Scene();s.background=new THREE.Color('#f6f2db');s.add(new THREE.HemisphereLight('#fff','#a09075',2));const l=new THREE.DirectionalLight('#fff',3);l.position.set(.3,.8,.6);s.add(l);
 for(const[id,p]of Object.entries(targets)){const a=objs[id].group.clone(true);a.position.set(...p.map(v=>v/1000));a.quaternion.copy(q());s.add(a);}
 const c=new THREE.OrthographicCamera(-.105,.105,.13,-.13,.01,2);c.position.set(.17,.19,.9);c.lookAt(0,.09,0);const rt=new THREE.WebGLRenderTarget(420,520);e.renderer.setRenderTarget(rt);e.renderer.render(s,c);e.renderer.setRenderTarget(null);
 const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:rt.texture,depthTest:true}));sp.position.set(.225,.19,-.1);sp.scale.set(.17,.21,1);e.scene.add(sp);return()=>{rt.dispose();sp.material.dispose();};
}
export default{id:'perception-smartgames-castle-logix',canvas:[960,720],async create({canvas,seed}){
 const e=await engine(canvas,{physicsScale:1000,physicsStep:1/960,solverIterations:32,contactFrequency:100,softCcdPrediction:2,maxPenetrationMm:1,auditInterval:1/30,translation:180,rotation:90,moveTime:1,catchup:.3,releaseTime:.8,stableTime:.7,normalizedPick:true,handForce:5,handTorque:.06,handFrequency:40,density:600,friction:.6,tableX:700,tableZ:480,cameraTarget:[25,90,0],distance:790,elevation:29,azimuth:12});
 const o={};o.blue=e.object('blue','#dfbd7f',[0,24,0]);castleBlock(e,o.blue,144,[-48,0,48],'#2474ab');
 for(const[id,w,x,z,col]of[['red',48,-205,-50,'#ce3435'],['green',96,-170,-125,'#87b342'],['orange',96,170,-120,'#ed812e']]){o[id]=e.object(id,'#dfbd7f',[x,24,z]);castleBlock(e,o[id],w,w===48?[0]:[-24,24],col);}
 for(const[id,L]of Object.entries(LENGTHS)){const i=Object.keys(LENGTHS).indexOf(id);o[id]=e.object(id,'#dfbd7f',[-160+i*170,20,130],q(0,0,90));tower(e,o[id],L);}
 const order=seed%2===0?['long','short','medium']:['short','long','medium'],targets={blue:[0,24,0]};for(let i=0;i<3;i++)targets[order[i]]=[-48+i*48,LENGTHS[order[i]]/2,0];
 const dispose=card(e,o,targets);
 function relations(){return Object.fromEntries(order.map((id,i)=>{
  const p=position(o[id]),at=localOf(o.blue,p),shaft=axis(o[id],vec(0,1,0)),holeX=-48+i*48;
  const parts=SHAFTS[id].map(part=>({...part,vertices:part.vertices.map(v=>{const p=localOf(o.blue,localPoint(o[id],vec(...v)));return[p.x-holeX,p.y,p.z];})}));
  const fit=boreContainment(parts,{radius:12,facets:24,halfDepth:24,tolerance:.3});
  return[id,{distance:Math.hypot(at.x-holeX,at.z,p.y-LENGTHS[id]/2),up:shaft.y,onTable:e.supports(e.table,o[id],.3),threaded:fit.contained,bore:fit}];
 }));}
 e.goal=()=>{if(!e.empty()||!e.quiet(Object.values(o),3,.1))return false;return e.supports(e.table,o.blue,.3)&&axis(o.blue,vec(0,1,0)).y>.995&&Object.values(relations()).every(r=>r.up>.995&&r.onTable&&r.threaded);};
 e.diagnostics=()=>({targetOrder:order,relations:relations()});e.publicText=()=>null;e.simulate(1.5);const destroy=e.interface.destroy;e.interface.destroy=()=>{dispose();destroy();};return e.interface;
}};
