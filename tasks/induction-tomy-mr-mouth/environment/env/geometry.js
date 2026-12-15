export const C=Object.freeze({dt:1/240,gravity:9.81,turnPeriod:2,mouthPeriod:1.5,maxJawAngle:60*Math.PI/180,stable:.35,count:4,retrieveSpeed:4});
export const FROG_COLORS=['#218dbb','#e44454','#f4d73b','#1fa56a'];
export const ARM_NAMES=['blue','red','yellow','green'];
export const ARM_COLORS=['#218dbb','#e44454','#f4d73b','#1fa56a'];
export const HINGE=Object.freeze({x:0,y:1.25,z:-1.15});
export const LIFT=Object.freeze({mean:.49,amplitude:.45,period:3,phase:-.25});
export function liftAt(t,motion=LIFT){
 const w=2*Math.PI/motion.period,a=w*t+motion.phase;
 return{height:motion.mean+motion.amplitude*Math.cos(a),velocity:-motion.amplitude*w*Math.sin(a)};
}
// Taut rubber cheek approximation for the user-requested research variant.
// The bottom edge stays on the existing rim; the top edge follows the lid.
// Both the renderer and collision engine use these same finite-thickness solids.
export const CHEEK=Object.freeze({x:1.02,halfLength:.48,thickness:.025});
export function cheekPartsAt(jawAngle){
 const lower=z=>({y:HINGE.y,z});
 const upper=z=>{const p=rotate({x:0,y:.004,z:z-HINGE.z},quatX(jawAngle));return{y:p.y+HINGE.y,z:p.z+HINGE.z};};
 const outline=[lower(-CHEEK.halfLength),lower(CHEEK.halfLength),upper(CHEEK.halfLength),upper(-CHEEK.halfLength)];
 const y=outline.reduce((s,p)=>s+p.y,0)/4,z=outline.reduce((s,p)=>s+p.z,0)/4;
 return[-1,1].map(side=>({id:side<0?'left-cheek':'right-cheek',shape:'convex',position:{x:side*CHEEK.x,y,z},color:'#22884c',mesh:{
  positions:[-1,1].flatMap(face=>outline.flatMap(p=>[face*CHEEK.thickness/2,p.y-y,p.z-z])),
  indices:[0,1,2,0,2,3,4,6,5,4,7,6,0,5,1,0,4,5,3,6,7,3,2,6,0,7,4,0,3,7,1,6,2,1,5,6]
 }}));
}
export const sceneIndex=seed=>Math.abs(Math.trunc(seed)-1)%2;
export const quatY=a=>({x:0,y:Math.sin(a/2),z:0,w:Math.cos(a/2)});
export const quatX=a=>({x:Math.sin(a/2),y:0,z:0,w:Math.cos(a/2)});
export function multiply(a,b){return{x:a.w*b.x+a.x*b.w+a.y*b.z-a.z*b.y,y:a.w*b.y-a.x*b.z+a.y*b.w+a.z*b.x,z:a.w*b.z+a.x*b.y-a.y*b.x+a.z*b.w,w:a.w*b.w-a.x*b.x-a.y*b.y-a.z*b.z};}
export function rotate(v,q){const tx=2*(q.y*v.z-q.z*v.y),ty=2*(q.z*v.x-q.x*v.z),tz=2*(q.x*v.y-q.y*v.x);return{x:v.x+q.w*tx+q.y*tz-q.z*ty,y:v.y+q.w*ty+q.z*tx-q.x*tz,z:v.z+q.w*tz+q.x*ty-q.y*tx};}
export function motorAt(t,seed=1,liftMotion=LIFT){
 const direction=1;
 // Preserve the established reset orientation while changing rotation speed.
 const yaw=1.590102363259129+direction*2*Math.PI*t/C.turnPeriod;
 const opening=(1+Math.cos(2*Math.PI*(t+.75)/C.mouthPeriod+1.45))/2;
 const jawAngle=-C.maxJawAngle*opening*opening,rotation=quatY(yaw),jawPosition=rotate(HINGE,rotation);
 const lift=liftAt(t,liftMotion);jawPosition.y+=lift.height;
 return{yaw,omega:direction*2*Math.PI/C.turnPeriod,opening,jawAngle,rotation,jawPosition,jawRotation:multiply(rotation,quatX(jawAngle)),lift:lift.height,liftVelocity:lift.velocity};
}
const box=(id,size,position,color,role='wall')=>({id,shape:'box',size,position,color,role});
const cylinder=(id,radius,height,position,color,role='wall')=>({id,shape:'cylinder',radius,height,position,color,role});
const oval=(id,radii,position,color,role='wall')=>({id,shape:'ellipsoid',radii,position,color,role});
export const BASE_PARTS=[cylinder('yellow-base',1.38,.45,{x:0,y:.15,z:0},'#f5c932','outside')];
// Nested sleeves remain overlapped at full extension and retract into the
// original yellow foot. These same constant-size solids drive the colliders.
export function liftPartsAt(height){
 return[.72,.62,.52,.42,.32].map((radius,i)=>cylinder('lift-sleeve-'+i,radius,.30,{x:0,y:.26+height*i/4,z:0},i%2?'#e6b32c':'#f7ce4f','outside'));
}
function roundedRim(i){
 const angle=i*2*Math.PI/48,section=[[-.0575,-.30],[.020,-.30],[.100,-.24],[.160,-.06],[.130,.18],[.080,.30],[-.0575,.30]],positions=[],indices=[];
 // Adjacent convex sectors meet on radial planes. The original inner tangent
 // plane and rim height are retained; only the outside cheek is rounded.
 for(const side of[-1,1])for(const [z,y]of section)positions.push(side*(1.065+z)*Math.tan(Math.PI/48),y,z);
 const n=section.length;
 for(let j=1;j<n-1;j++)indices.push(0,j+1,j,n,n+j,n+j+1);
 for(let j=0;j<n;j++){const k=(j+1)%n;indices.push(j,k,n+j,k,n+k,n+j);}
 for(let j=0;j<indices.length;j+=3)[indices[j+1],indices[j+2]]=[indices[j+2],indices[j+1]];
 return{id:'rim-'+i,shape:'convex',size:[2*(1.065-.0575)*Math.tan(Math.PI/48),.60,.115],position:{x:1.065*Math.sin(angle),y:.95,z:1.065*Math.cos(angle)},yaw:angle,color:'#16994a',mesh:{positions,indices}};
}
export const BODY_PARTS=[
 cylinder('lower-head-neck',.94,.23,{x:0,y:.475,z:0},'#128b43','outside'),
 cylinder('bowl-floor',1.10,.09,{x:0,y:.605,z:0},'#179b4e','support'),
 cylinder('central-post',.10,.30,{x:0,y:.80,z:0},'#e6658c','support'),
 ...Array.from({length:48},(_,i)=>roundedRim(i))
];
export const JAW_PARTS=[
 // The lower face clears the bowl rim when closed. The curved green shell,
 // eye housings and eyes are solid parts shared by rendering and collision.
 cylinder('frog-lid',1.13,.085,{x:0,y:.045,z:1.10},'#168b46'),
 {id:'upper-head',shape:'dome',radii:[1.13,.42,1.10],position:{x:0,y:.0875,z:1.10},color:'#1fa852'},
 ...[-1,1].flatMap(side=>[
  oval('eye-housing-'+side,[.36,.32,.34],{x:side*.48,y:.43,z:.67},'#16994a'),
  oval('eye-white-'+side,[.26,.21,.24],{x:side*.48,y:.59,z:.76},'#fcf9e8'),
  oval('eye-pupil-'+side,[.16,.125,.11],{x:side*.48,y:.69,z:.91},'#142823'),
  oval('eye-highlight-'+side,[.045,.035,.025],{x:side*.48-.045,y:.735,z:.995},'#ffffff')
 ])
].map(part=>({...part,position:{...part.position,z:part.position.z+.05+(part.id.startsWith('eye-')?.70:0)}}));
const lobes=[[0,0,.12],[-.12,-.09,.085],[.12,-.09,.085],[-.12,.09,.085],[.12,.09,.085],[0,-.17,.07],[0,.17,.07]];
export const FROG_PARTS=lobes.map(([x,z,r],i)=>cylinder('fly-lobe-'+i,r,.055,{x,y:0,z},null));
// Convex ellipsoid/dome meshes use the same vertices in rendering and collision.
export function meshData(part) {
  if (part.mesh) return part.mesh;
  if (part.shape==='box') {
    const [x,y,z]=part.size.map(v=>v/2);
    const positions=[-x,-y,-z,x,-y,-z,x,y,-z,-x,y,-z,-x,-y,z,x,-y,z,x,y,z,-x,y,z];
    const indices=[0,2,1,0,3,2,4,5,6,4,6,7,0,1,5,0,5,4,3,7,6,3,6,2,0,4,7,0,7,3,1,2,6,1,6,5];
    return part.mesh={positions,indices};
  }
  if(part.shape==='cylinder') {
    const positions=[],indices=[],n=64;
    for(const y of [-part.height/2,part.height/2])for(let i=0;i<n;i++)positions.push(part.radius*Math.cos(i*2*Math.PI/n),y,part.radius*Math.sin(i*2*Math.PI/n));
    positions.push(0,-part.height/2,0,0,part.height/2,0);
    for(let i=0;i<n;i++){const j=(i+1)%n;indices.push(i,n+i,j,j,n+i,n+j,2*n,i,j,2*n+1,n+j,n+i);}
    return part.mesh={positions,indices};
  }
  const small=part.radii[0]<.3;
  const positions=[],indices=[],slices=small?24:48,rings=part.shape==='dome'?16:small?12:20;
  const [rx,ry,rz]=part.radii,extent=part.shape==='dome'?Math.PI/2:Math.PI;
  for(let j=0;j<=rings;j++)for(let i=0;i<slices;i++) {
    const a=2*Math.PI*i/slices,b=extent*j/rings;
    positions.push(rx*Math.sin(b)*Math.cos(a),ry*Math.cos(b),rz*Math.sin(b)*Math.sin(a));
  }
  for(let j=0;j<rings;j++)for(let i=0;i<slices;i++) {
    const a=j*slices+i,b=j*slices+(i+1)%slices,c=(j+1)*slices+i,d=(j+1)*slices+(i+1)%slices;
    indices.push(a,b,c,b,d,c);
  }
  if(part.shape==='dome') {
    const center=positions.length/3;positions.push(0,0,0);
    for(let i=0;i<slices;i++)indices.push(center,rings*slices+i,rings*slices+(i+1)%slices);
  }
  return part.mesh={positions,indices};
}
export function frogVertices() {
  return FROG_PARTS.flatMap(part=>{
    const a=meshData(part).positions,out=[];
    for(let i=0;i<a.length;i+=3)out.push({x:a[i]+part.position.x,y:a[i+1]+part.position.y,z:a[i+2]+part.position.z});
    return out;
  });
}
