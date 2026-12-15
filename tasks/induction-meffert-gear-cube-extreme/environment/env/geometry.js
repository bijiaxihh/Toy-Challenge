import * as THREE from '/shell/vendor/three.module.js';
import {D,H,BODY,ROTOR,INNER,HOUSING_BORE,BEARING_BACK,AXLE_BORE,BORE_END} from './mechanics.js';
export function rotorGeometry(piece){
  const faces=Array.from({length:7},()=>[]),slices=144,rings=14;
  const radius=a=>ROTOR-.65*(1+Math.cos(12*a))/2;
  function point(a,r,cap){
   const w=piece.u.map((x,k)=>x*r*Math.cos(a)+piece.v[k]*r*Math.sin(a));
   let length=INNER,face=0;
   if(cap){length=Infinity;for(const f of piece.faces){const k=Math.floor(f/2),limit=(Math.sign(piece.p[k])*H-piece.p[k]*D-w[k])/piece.axis[k];if(limit<length){length=limit;face=f+1;}}}
   return{p:w.map((x,k)=>x+piece.axis[k]*length),face};
  }
  function tri(a,b,c,material){faces[material].push(...a,...b,...c);}
  for(let a=0;a<slices;a++){
   const p=a*Math.PI*2/slices,q=(a+1)*Math.PI*2/slices;
   for(let r=0;r<rings;r++){
    const A=point(p,radius(p)*r/rings,true),B=point(q,radius(q)*r/rings,true),C=point(q,radius(q)*(r+1)/rings,true),E=point(p,radius(p)*(r+1)/rings,true);
    const material=r===rings-1?0:point((p+q)/2,radius((p+q)/2)*(r+.5)/rings,true).face;
    tri(A.p,C.p,B.p,material);tri(A.p,E.p,C.p,material);
   }
   const A=point(p,radius(p),false).p,B=point(q,radius(q),false).p,C=point(q,radius(q),true).p,E=point(p,radius(p),true).p;
   tri(A,B,C,0);tri(A,C,E,0);
   const I=point(p,AXLE_BORE,false).p,J=point(q,AXLE_BORE,false).p,K=J.map((x,k)=>x+piece.axis[k]*(BORE_END-INNER)),L=I.map((x,k)=>x+piece.axis[k]*(BORE_END-INNER));
   tri(I,J,B,0);tri(I,B,A,0);tri(I,K,J,0);tri(I,L,K,0);tri(piece.axis.map(x=>x*BORE_END),K,L,0);
  }
  const geometry=new THREE.BufferGeometry(),positions=[];
  faces.forEach((points,i)=>{const start=positions.length/3;positions.push(...points);geometry.addGroup(start,points.length/3,i);});
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.computeVertexNormals();return geometry;
 }
export function housingGeometry(piece){
  // Exact cuboid minus an open cylindrical bore, with a rear bearing web.
  // The two outer cube faces show the U bases visible in the source photos.
  const positions=[],sqrt2=Math.SQRT2;
  const transform=([x,y,z])=>piece.u.map((u,k)=>u*x+piece.v[k]*(y-z)/sqrt2+piece.axis[k]*(y+z)/sqrt2);
  const tri=(a,b,c)=>positions.push(...transform(a),...transform(b),...transform(c));
  const box=new THREE.BoxGeometry(BODY*2,BODY*2,BODY*2),pos=box.getAttribute('position'),idx=box.index;
  for(let side=0;side<6;side++)if(side!==2&&side!==4){const group=box.groups[side];for(let a=group.start;a<group.start+group.count;a+=3){const points=[];for(let k=0;k<3;k++){const j=idx.getX(a+k);points.push([pos.getX(j),pos.getY(j),pos.getZ(j)]);}tri(...points);}}
  box.dispose();
  const outline=[new THREE.Vector2(-BODY,-BODY),new THREE.Vector2(BODY,-BODY),new THREE.Vector2(BODY,BODY),new THREE.Vector2(HOUSING_BORE,BODY)];
  const slices=144;
  for(let a=1;a<=slices/2;a++){const angle=a*Math.PI/(slices/2);outline.push(new THREE.Vector2(HOUSING_BORE*Math.cos(angle),BODY-sqrt2*HOUSING_BORE*Math.sin(angle)));}
  outline.push(new THREE.Vector2(-BODY,BODY));
  for(const indexes of THREE.ShapeUtils.triangulateShape(outline,[])){
   const points=indexes.map(i=>[outline[i].x,outline[i].y]);
   tri(...points.map(([x,y])=>[x,y,BODY]));
   tri(...[points[0],points[2],points[1]].map(([x,z])=>[x,BODY,z]));
  }
  const circle=(angle,length)=>{const y=HOUSING_BORE*Math.sin(angle);return[HOUSING_BORE*Math.cos(angle),(length+y)/sqrt2,(length-y)/sqrt2];};
  const centre=[0,BEARING_BACK/sqrt2,BEARING_BACK/sqrt2];
  for(let a=0;a<slices;a++){
   const p=a*Math.PI*2/slices,q=(a+1)*Math.PI*2/slices;
   const A=circle(p,BEARING_BACK),B=circle(q,BEARING_BACK),C=circle(q,sqrt2*BODY-Math.abs(HOUSING_BORE*Math.sin(q))),E=circle(p,sqrt2*BODY-Math.abs(HOUSING_BORE*Math.sin(p)));
   tri(A,C,B);tri(A,E,C);tri(centre,A,B);
  }
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.computeVertexNormals();return geometry;
 }
