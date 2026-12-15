import * as THREE from 'three';
import {boxes,radius,goal,ballRadius} from './geometry.js';
export function createView(canvas){
 const renderer=new THREE.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});renderer.setSize(960,720,false);renderer.setPixelRatio(1);renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
 const scene=new THREE.Scene();scene.background=new THREE.Color('#e7edf4');
 const camera=new THREE.PerspectiveCamera(42,960/720,.001,3),toy=new THREE.Group();scene.add(toy);
 scene.add(new THREE.HemisphereLight(0xffffff,0x6e7d90,2.7));const light=new THREE.DirectionalLight(0xffffff,3.2);light.position.set(.2,.4,.3);light.castShadow=true;light.shadow.mapSize.set(2048,2048);Object.assign(light.shadow.camera,{left:-.16,right:.16,top:.16,bottom:-.16,near:.05,far:1});light.shadow.bias=-.00003;light.shadow.normalBias=.0005;scene.add(light);
 const cache={};const mat=c=>cache[c]??=new THREE.MeshStandardMaterial({color:c,roughness:.57});
 for(const b of boxes){const mesh=new THREE.Mesh(new THREE.BoxGeometry(...b.s),mat(b.color));mesh.position.set(...b.p);if(b.q)mesh.quaternion.fromArray(b.q);mesh.castShadow=mesh.receiveShadow=true;toy.add(mesh)}
 const cupMat=mat(0xf4b92e),floor=new THREE.Mesh(new THREE.CylinderGeometry(goal.r,goal.r,.002,48),cupMat);floor.position.set(goal.x,goal.y-.002,goal.z);toy.add(floor);
 for(let i=0;i<32;i++){const a=(i+.5)*Math.PI*2/32;if(Math.cos(a-(goal.mouthAngle??0))>.60)continue;const m=new THREE.Mesh(new THREE.BoxGeometry(.004,.008,.0038),cupMat);m.position.set(goal.x+Math.cos(a)*goal.r,goal.y+.002,goal.z+Math.sin(a)*goal.r);m.rotation.y=-a;toy.add(m)}
 const shell=new THREE.Mesh(new THREE.SphereGeometry(radius,64,40),new THREE.MeshPhysicalMaterial({color:0xb7d9ee,transparent:true,opacity:.095,roughness:.13,clearcoat:1,depthWrite:false}));toy.add(shell);
 // Source-like vertical equatorial joining rim makes the clear globe readable.
 const hoop=new THREE.Mesh(new THREE.TorusGeometry(radius,.0027,12,96),cupMat);toy.add(hoop);
 // Two molded attachment struts are physical boxes only if added to geometry; no fake blockers.
 const ball=new THREE.Mesh(new THREE.SphereGeometry(ballRadius,36,24),new THREE.MeshStandardMaterial({color:0xf9fbff,metalness:.66,roughness:.22}));ball.castShadow=true;scene.add(ball);
 // Native toy-like finish marking is tied to the actual target bowl, not a diagnostic overlay.
 const label=document.createElement('canvas');label.width=256;label.height=64;const cx=label.getContext('2d');cx.fillStyle='#354956';cx.font='bold 40px sans-serif';cx.textAlign='center';cx.fillText('FINISH',128,46);const tex=new THREE.CanvasTexture(label);const print=new THREE.Mesh(new THREE.PlaneGeometry(.023,.006),new THREE.MeshBasicMaterial({map:tex,transparent:true,side:THREE.DoubleSide,depthWrite:false}));print.rotation.x=-Math.PI/2;print.position.set(goal.x,goal.y-.00094,goal.z);toy.add(print);
 function render(s){toy.quaternion.fromArray(s.quaternion);ball.position.fromArray(s.ball);ball.quaternion.fromArray(s.ballQuaternion);const a=s.camera.azimuth*Math.PI/180,e=s.camera.elevation*Math.PI/180,d=s.camera.distance;camera.position.set(d*Math.sin(a)*Math.cos(e),.018+d*Math.sin(e),d*Math.cos(a)*Math.cos(e));camera.lookAt(0,.018,0);renderer.render(scene,camera)}
 return {render,destroy(){scene.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material){for(const m of Array.isArray(o.material)?o.material:[o.material])m.dispose()}});tex.dispose();renderer.dispose()}};
}
