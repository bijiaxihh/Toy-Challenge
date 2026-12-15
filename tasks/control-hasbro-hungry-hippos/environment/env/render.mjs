import * as THREE from '/shell/vendor/three.module.js';
import {G,hoodShell,bodyShell} from './physics.mjs';

// Every coloured part in the playing area uses the physics' finite material
// corners. Eyes and nostrils are flat paint, not additional collision solids.
const FACES=[[0,4,6,2],[1,3,7,5],[0,1,5,4],[2,6,7,3],[0,2,3,1],[4,5,7,6]];
const PRISM_FACES=[[0,3,2,1],[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]];
const COLOURS=['#70ad45','#e8b83f','#e28aaf','#ee8943'];
const turn=(p,a)=>({x:p.x*Math.cos(a)-p.y*Math.sin(a),y:p.x*Math.sin(a)+p.y*Math.cos(a),z:p.z});
const xyz=p=>Array.isArray(p)?p:[p.x,p.y,p.z];

export function createRenderer(canvas,board){
  canvas.width=960;canvas.height=720;
  const ctx=canvas.getContext('2d');
  const gl=new THREE.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});
  gl.setPixelRatio(1);gl.setSize(960,720,false);gl.setClearColor(0x000000,0);
  gl.outputColorSpace=THREE.SRGBColorSpace;
  const scene=new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xfff8e9,0x63666a,2.35));
  const key=new THREE.DirectionalLight(0xffffff,2.0);key.position.set(-.3,-.6,1.1);scene.add(key);
  const fill=new THREE.DirectionalLight(0xffdfbc,.6);fill.position.set(.5,.5,.35);scene.add(fill);
  const materials=[],textures=[],objects=new Map();
  const material=(colour,extra={})=>{const m=new THREE.MeshStandardMaterial({color:colour,roughness:.43,metalness:0,...extra});materials.push(m);return m;};
  const palette=COLOURS.map(c=>material(c));
  const plateMaterial=material('#aaa69a',{metalness:.35,roughness:.48});
  const white=material('#fffdf4',{roughness:.26});

  function facePaint(colour){
    const c=document.createElement('canvas');c.width=256;c.height=256;const p=c.getContext('2d');
    p.fillStyle=colour;p.fillRect(0,0,256,256);
    for(const y of [55,201]){
      p.fillStyle='#fdf4d1';p.beginPath();p.ellipse(61,y,26,23,0,0,Math.PI*2);p.fill();
      p.fillStyle='#222f21';p.beginPath();p.arc(69,y,12,0,Math.PI*2);p.fill();
      p.fillStyle='#ffffff';p.beginPath();p.arc(72,y-4,4,0,Math.PI*2);p.fill();
    }
    p.fillStyle='rgba(37,55,27,.64)';
    for(const y of [84,172]){p.beginPath();p.ellipse(211,y,10,17,0,0,Math.PI*2);p.fill();}
    const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;textures.push(t);
    return material('#ffffff',{map:t,roughness:.5});
  }
  const faces=COLOURS.map(facePaint);
  function group(g,start,count,materialIndex){
    const last=g.groups.at(-1);
    if(last&&last.materialIndex===materialIndex&&last.start+last.count===start)last.count+=count;
    else g.addGroup(start,count,materialIndex);
  }

  function shellGeometry(shell){
    const positions=[],uv=[],indices=[],lookup=new Map(),g=new THREE.BufferGeometry();
    const lo=shell.bounds.lo,hi=shell.bounds.hi;
    // Smooth only the real outer fillet. Interior and lip faces retain hard
    // normals; no vertices are moved away from the shared collision mesh.
    shell.indices.forEach((triangle,k)=>{
      const outer=shell.surfaceTags[k]==='outer';
      for(const id of triangle){
        const key=outer?`outer:${id}`:`face:${k}:${id}`;
        if(!lookup.has(key)){
          lookup.set(key,positions.length/3);const p=shell.vertices[id];positions.push(...p);
          uv.push((p[0]-lo[0])/(hi[0]-lo[0]),(p[1]-lo[1])/(hi[1]-lo[1]));
        }
        indices.push(lookup.get(key));
      }
      group(g,k*3,3,outer?1:0);
    });
    g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();
    return g;
  }
  const hoodGeometry=shellGeometry(hoodShell),bodyGeometry=shellGeometry(bodyShell);
  const hoods=COLOURS.map((_,i)=>{
    const group=new THREE.Group(),mesh=new THREE.Mesh(hoodGeometry,[palette[i],faces[i]]);
    group.add(mesh);scene.add(group);return{group,mesh};
  });
  for(let k=0;k<4;k++){
    const body=new THREE.Mesh(bodyGeometry,[palette[k],palette[k]]);body.rotation.z=k*Math.PI/2;scene.add(body);
  }
  const axisY=new THREE.Vector3(0,1,0),axisZ=new THREE.Vector3(0,0,1);
  const hoodRotation=new THREE.Quaternion();

  function boxGeometry(corners,indices=FACES){
    const positions=[],uv=[];
    for(const f of indices){
      for(const [index,u,v] of [[f[0],0,0],[f[1],1,0],[f[2],1,1],[f[0],0,0],[f[2],1,1],[f[3],0,1]]){
        positions.push(...xyz(corners[index]));uv.push(u,v);
      }
    }
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    indices.forEach((_,i)=>g.addGroup(i*6,6,i));g.computeVertexNormals();return g;
  }
  function box(key,corners,colour=0,paint=false,override=null,indices=FACES){
    const mats=indices.map((_,i)=>override??(paint&&i===5?faces[colour]:palette[colour]));
    let o=objects.get(key);
    if(!o){o=new THREE.Mesh(boxGeometry(corners,indices),mats);scene.add(o);objects.set(key,o);}
    else{
      const a=o.geometry.attributes.position;let offset=0;
      for(const f of indices)for(const i of [f[0],f[1],f[2],f[0],f[2],f[3]]){a.setXYZ(offset++,...xyz(corners[i]));}
      a.needsUpdate=true;o.geometry.computeVertexNormals();o.geometry.computeBoundingSphere();
    }
    return o;
  }
  function corners(lo,hi,transform=p=>p){return Array.from({length:8},(_,i)=>transform({x:i&1?hi[0]:lo[0],y:i&2?hi[1]:lo[1],z:i&4?hi[2]:lo[2]}));}

  // Exact pond, hole shafts, well floors and outer wall triangles. No circular
  // overlay fills the holes, and no extra mouth floor seals the open hood.
  const boardGeometry=new THREE.BufferGeometry();
  boardGeometry.setAttribute('position',new THREE.Float32BufferAttribute(board.triangles.flat(2),3));
  boardGeometry.computeVertexNormals();
  board.triangles.forEach((triangle,k)=>group(boardGeometry,k*3,3,triangle.every(p=>p[2]<-.06)?1:0));
  const pond=new THREE.Mesh(boardGeometry,[material('#c33e39',{side:THREE.DoubleSide,roughness:.48}),material('#d5cdbd',{side:THREE.DoubleSide,roughness:.95})]);scene.add(pond);

  // Flat cosmetic base below the lowest real well; it adds no rim or playfield.
  const base=new THREE.Shape(),r=.022,e=.256;
  base.moveTo(-e+r,-e);base.lineTo(e-r,-e);base.quadraticCurveTo(e,-e,e,-e+r);
  base.lineTo(e,e-r);base.quadraticCurveTo(e,e,e-r,e);base.lineTo(-e+r,e);
  base.quadraticCurveTo(-e,e,-e,e-r);base.lineTo(-e,-e+r);base.quadraticCurveTo(-e,-e,-e+r,-e);
  const baseGeometry=new THREE.ShapeGeometry(base);
  const baseMesh=new THREE.Mesh(baseGeometry,material('#b33b37',{roughness:.66,side:THREE.DoubleSide}));baseMesh.position.z=-.046;scene.add(baseMesh);

  const ballGeometry=new THREE.SphereGeometry(G.ballRadius,24,16);
  const ballMeshes=new Map();
  const mainCamera=new THREE.OrthographicCamera(-.325,.325,.284,-.284,.01,4);
  mainCamera.up.set(0,0,1);mainCamera.position.set(.10,-.55,.90);mainCamera.lookAt(0,0,0);
  const sideCamera=new THREE.OrthographicCamera(-.126,.126,.126,-.126,.01,2);
  sideCamera.up.set(0,0,1);sideCamera.position.set(-.129,-.6,.24);sideCamera.lookAt(-.129,0,.018);
  const detailCamera=new THREE.OrthographicCamera(-.128,.128,.128,-.128,.01,2);
  detailCamera.up.set(0,0,1);detailCamera.position.set(-.129,-.32,.6);detailCamera.lookAt(-.129,0,.018);
  // The inset is explicitly labelled as a center cutaway. These planes expose
  // the actual mouth/neck interior without adding or changing any solid.
  const sectionPlanes=[new THREE.Plane(new THREE.Vector3(0,1,0),0),new THREE.Plane(new THREE.Vector3(0,-1,0),.05)];
  const main={x:8,y:103,w:716,h:600},side={x:738,y:169,w:208,h:208};

  function update(s){
    const {hoodPose,guide}=s;
    const active=new Map((s.hippos??[{angle:0,q:s.q}]).map(h=>[((Math.round(h.angle/(Math.PI/2))%4)+4)%4,h.q]));
    for(let k=0;k<4;k++){
      const q=active.get(k),travel=q?.n??0;
      const azimuth=k*Math.PI/2,angle=(q?.theta??guide.restingTheta)+guide.angle;
      const pivot={x:-.14+travel*guide.axis.x,y:travel*guide.axis.y,z:guide.restHeight+travel*guide.axis.z+hoodPose.localPivotHeight};
      hoods[k].group.position.set(...xyz(turn(pivot,azimuth)));
      hoods[k].group.quaternion.setFromAxisAngle(axisZ,azimuth).multiply(hoodRotation.setFromAxisAngle(axisY,-angle));
      hoods[k].mesh.position.z=-hoodPose.localPivotHeight;
    }
    for(const panel of s.neck??[]){
      box(`neck:0:${panel.id}`,panel.corners,0,false,null,PRISM_FACES);
      for(let k=1;k<4;k++){
        const shift=(active.get(k)?.n??0)-s.q.n;
        box(`neck:${k}:${panel.id}`,panel.corners.map(p=>turn({x:p.x+shift*guide.axis.x,y:p.y+shift*guide.axis.y,z:p.z+shift*guide.axis.z},k*Math.PI/2)),k,false,null,PRISM_FACES);
      }
    }
    for(const f of s.feeders??[]){
      const dx=f.toward[0]-f.p[0],dy=f.toward[1]-f.p[1],length=Math.hypot(dx,dy),u={x:dx/length,y:dy/length},v={x:-dy/length,y:dx/length};
      const co=Math.cos(-.30),si=Math.sin(-.30);
      box(`feed:${f.id}`,corners([-.006,-.006,-.0015],[.006,.006,.0015],p=>{
        const x=co*p.x-si*p.z,z=si*p.x+co*p.z;
        return{x:f.p[0]+u.x*x+v.x*p.y,y:f.p[1]+u.y*x+v.y*p.y,z:-.006+f.h+z};
      }),0,false,plateMaterial);
    }
    for(const b of s.balls??[]){
      let o=ballMeshes.get(b.id);if(!o){o=new THREE.Mesh(ballGeometry,white);scene.add(o);ballMeshes.set(b.id,o);}
      o.position.set(b.p.x,b.p.y,b.p.z);o.visible=true;
    }
  }
  function renderView(camera,v,section=false){
    gl.clippingPlanes=section?sectionPlanes:[];
    gl.setViewport(v.x,720-v.y-v.h,v.w,v.h);gl.setScissor(v.x,720-v.y-v.h,v.w,v.h);gl.setScissorTest(true);gl.render(scene,camera);
  }
  function render(s,info={}){
    const goal=info.goal??2;
    update(s);
    gl.setScissorTest(false);gl.clear();renderView(mainCamera,main);
    if(info.debug===true)renderView(sideCamera,side,true);else renderView(detailCamera,side);
    gl.setScissorTest(false);
    const bg=ctx.createLinearGradient(0,0,0,720);bg.addColorStop(0,'#f5f1e6');bg.addColorStop(1,'#e9e0d0');ctx.fillStyle=bg;ctx.fillRect(0,0,960,720);
    // Keep both physical camera viewports, without researcher HUD or labels.
    ctx.drawImage(gl.domElement,0,0);
  }
  return{render,dispose(){for(const o of objects.values())o.geometry.dispose();hoodGeometry.dispose();bodyGeometry.dispose();boardGeometry.dispose();baseGeometry.dispose();ballGeometry.dispose();materials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());gl.dispose();}};
}
