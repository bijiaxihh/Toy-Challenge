import * as T from './vendor/three.module.js';
import {C,COLORS} from './geometry.js';
export function createView(canvas){
 const renderer=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});renderer.setSize(1120,800,false);renderer.setPixelRatio(1);renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
 const scene=new T.Scene();scene.background=new T.Color('#e9e4dc');scene.add(new T.HemisphereLight(0xffffff,0x9fa9ad,2.4));
 const sun=new T.DirectionalLight(0xffffff,3);sun.position.set(-3,7,5);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-5,right:5,top:6,bottom:-5,near:.1,far:25});sun.shadow.normalBias=.006;scene.add(sun);
 const camera=new T.PerspectiveCamera(43,1120/800,.1,50);camera.position.set(3.25,3.35,6.25);camera.lookAt(0,.65,1.05);
 const materials=new Set(),geometries=new Set();
 function material(color,extra={}){const m=new T.MeshStandardMaterial({color,roughness:.4,...extra});materials.add(m);return m;}
 const navy=material('#234c80'),blue=material('#367dba'),purple=material('#72539b'),tan=material('#d5bf9b'),clear=material('#99baca',{transparent:true,opacity:.17,roughness:.12,side:T.DoubleSide,depthWrite:false});
 function mesh(g,m,parent=scene){geometries.add(g);const o=new T.Mesh(g,m);o.castShadow=o.receiveShadow=true;parent.add(o);return o;}
 function cylinder(r,h,m,x=0,y=0,z=0,parent=scene){const o=mesh(new T.CylinderGeometry(r,r,h,64),m,parent);o.position.set(x,y,z);return o;}
 function ring(r,y,t,m,parent){const o=mesh(new T.TorusGeometry(r,t,10,80),m,parent);o.rotation.x=Math.PI/2;o.position.y=y;return o;}
 function rod(a,b,r,m,parent){const aa=new T.Vector3(...a),bb=new T.Vector3(...b),d=bb.clone().sub(aa),o=mesh(new T.CylinderGeometry(r,r,d.length(),12),m,parent);o.position.copy(aa.add(bb).multiplyScalar(.5));o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());return o;}
 const table=mesh(new T.BoxGeometry(8,.16,9),tan);table.position.set(0,-.08,1);const edge=mesh(new T.BoxGeometry(8.04,.045,9.04),material('#b8a27d'));edge.position.set(0,-.14,1);
 const tower=new T.Group();scene.add(tower);
 const profile=[new T.Vector2(0,0)];for(let i=1;i<=20;i++){const r=C.baseRadius*i/20;profile.push(new T.Vector2(r,C.baseCurve-Math.sqrt(C.baseCurve*C.baseCurve-r*r)));}profile.push(new T.Vector2(C.baseRadius,C.baseHeight),new T.Vector2(0,C.baseHeight));mesh(new T.LatheGeometry(profile,96),navy,tower);
 ring(C.baseRadius-.015,C.baseHeight,.012,blue,tower);cylinder(.24,.055,blue,0,C.baseHeight+.027,0,tower);
 cylinder(C.tubeRadius,.05,navy,0,C.tubeBottom,0,tower);
 const tube=mesh(new T.CylinderGeometry(C.tubeRadius+.012,C.tubeRadius+.012,C.tubeTop-C.tubeBottom,64,1,true),clear,tower);tube.position.y=(C.tubeTop+C.tubeBottom)/2;
 for(let i=0;i<8;i++){const a=i*Math.PI/4,r=C.tubeRadius+.015;rod([r*Math.cos(a),C.tubeBottom,r*Math.sin(a)],[r*Math.cos(a),C.tubeTop,r*Math.sin(a)],.019,navy,tower);}
 for(const y of [C.tubeBottom,.51,.79,1.07,C.tubeTop])ring(C.tubeRadius+.012,y,.018,blue,tower);
 const net=mesh(new T.CylinderGeometry(C.rimRadius,C.tubeRadius,C.rimY-C.tubeTop,48,1,true),clear,tower);net.position.y=(C.rimY+C.tubeTop)/2;
 for(let i=0;i<24;i++){const a=i*Math.PI/12;rod([C.tubeRadius*Math.cos(a),C.tubeTop,C.tubeRadius*Math.sin(a)],[C.rimRadius*Math.cos(a),C.rimY,C.rimRadius*Math.sin(a)],.012,purple,tower);}
 for(let i=0;i<=4;i++){const f=i/4;ring(C.tubeRadius+(C.rimRadius-C.tubeRadius)*f,C.tubeTop+(C.rimY-C.tubeTop)*f,i===4?.025:.011,purple,tower);}
 const balls=COLORS.map(c=>{const group=new T.Group();scene.add(group);mesh(new T.SphereGeometry(C.ballRadius,32,20),material(c.hex),group);const seam=material('#925321');for(const axis of [0,1,2]){const r=mesh(new T.TorusGeometry(C.ballRadius+.001,.0025,6,48),seam,group);if(axis===1)r.rotation.x=Math.PI/2;if(axis===2)r.rotation.y=Math.PI/2;}return group;});
 return{render(s){const p=s.tower.position,q=s.tower.rotation;tower.position.set(p.x,p.y,p.z);tower.quaternion.set(q.x,q.y,q.z,q.w);balls.forEach((m,i)=>{const b=s.balls[i];m.position.set(b.position.x,b.position.y,b.position.z);m.quaternion.set(b.rotation.x,b.rotation.y,b.rotation.z,b.rotation.w);});renderer.render(scene,camera);},destroy(){for(const g of geometries)g.dispose();for(const m of materials)m.dispose();renderer.dispose();}};
}
