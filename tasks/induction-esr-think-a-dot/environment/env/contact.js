// Sphere contacts with the opaque shell, flared entries and open trays.
// Coordinates and profiles match view.js. Contacts are an engineering model;
// the native director topology is handled separately in mechanics.js.
const R=6.5,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const boxes=[
 [-59.25,20,-12.25,-56.75,134,12.25],[56.75,20,-12.25,59.25,134,12.25],
 [-60.5,15,10.25,60.5,28,12.25],[-60.5,15,-12.25,60.5,28,-10.25],[-75.8,0,-16,75.8,2,16],
 [-75.8,2,14,75.8,6,16],[-75.8,2,-16,75.8,6,-14],
 [-75.8,2,-16,-73.8,7,16],[73.8,2,-16,75.8,7,16]
];
function boxContact(p,b){const q=p.map((v,i)=>clamp(v,b[i],b[i+3])),d=p.map((v,i)=>v-q[i]),len=Math.hypot(...d);
 if(len>1e-9)return len<R?{n:d.map(v=>v/len),depth:R-len}:null;
 let best=Infinity,axis=0,sign=1;for(let i=0;i<3;i++)for(const s of[-1,1]){const t=s<0?p[i]-b[i]:b[i+3]-p[i];if(t<best){best=t;axis=i;sign=s;}}const n=[0,0,0];n[axis]=sign;return{n,depth:R+best};
}
function pointContact(p,q){const d=p.map((v,i)=>v-q[i]),len=Math.hypot(...d);return len>1e-9&&len<R?{n:d.map(v=>v/len),depth:R-len}:null;}
const profile=[[12.5,133],[12.5,135],[11,135],[9,132],[12.5,132]];
function funnel(p,x){const dx=p[0]-x,dz=p[2],rho=Math.hypot(dx,dz);if(rho<1e-8||rho>20||p[1]<124||p[1]>142)return null;let q=null,best=Infinity,inside=false;
 for(let i=0,j=profile.length-1;i<profile.length;j=i++){
  const a=profile[j],b=profile[i],d=[b[0]-a[0],b[1]-a[1]],u=clamp(((rho-a[0])*d[0]+(p[1]-a[1])*d[1])/(d[0]**2+d[1]**2),0,1),c=[a[0]+d[0]*u,a[1]+d[1]*u],dist=Math.hypot(rho-c[0],p[1]-c[1]);if(dist<best){best=dist;q=c;}
  if((a[1]>p[1])!==(b[1]>p[1])&&rho<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])inside=!inside;
 }
 if(best>=R&&!inside)return null;const sign=inside?-1:1,den=Math.max(best,1e-9),nr=(rho-q[0])*sign/den,ny=(p[1]-q[1])*sign/den;return{n:[nr*dx/rho,ny,nr*dz/rho],depth:inside?R+best:R-best};
}
export function shellContacts(p){const contacts=[];
 for(const b of boxes){const c=boxContact(p,b);if(c)contacts.push(c);}
 // Front windows are closed by their indicator discs; the shell is opaque.
 const y=clamp(p[1],15,134),half=61-(y-15)*4/119,x=clamp(p[0],-half,half);
 for(const z of[-12.3,13.4]){const c=pointContact(p,[x,y,z]);if(c)contacts.push(c);}
 for(const y of[132,134]){
  let x=clamp(p[0],-57,57),z=clamp(p[2],-12.3,12.3);
  for(const cx of[-42,0,42]){const dx=x-cx,r=Math.hypot(dx,z);if(r<11.5){if(r<1e-9){x=cx+11.5;z=0;}else{x=cx+11.5*dx/r;z=11.5*z/r;}break;}}
  const c=pointContact(p,[x,y,z]);if(c)contacts.push(c);
 }
 for(const x of[-42,0,42]){const c=funnel(p,x);if(c)contacts.push(c);}
 return contacts;
}
