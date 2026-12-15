import {shellContacts} from './contact.js';
// Exact native gate topology; source-sized idealised marble transport.
// World distances are millimetres. Dynamics convert to metres.
import {LOW,detent,indexed,destination,cardFor,colours} from './cams.js';
export const RADIUS=6.5, HEIGHT=134, WIDTH=151.6;
export const CENTRES=[[-42,109,0],[0,109,0],[42,109,0],[-21,77,0],[21,77,0],[-42,45,0],[0,45,0],[42,45,0]];
export const INLETS=[[-42,142,0],[0,142,0],[42,142,0]];
const rad=d=>d*Math.PI/180, mix=(a,b,u)=>a+(b-a)*u;
export function worldPoint(p,degrees=0){const a=rad(degrees),c=Math.cos(a),s=Math.sin(a),lift=67*Math.abs(c)+WIDTH/2*Math.abs(s);return[p[0]*c-(p[1]-67)*s,p[0]*s+(p[1]-67)*c+lift,p[2]];}
export function localPoint(p,degrees=0){const a=rad(degrees),c=Math.cos(a),s=Math.sin(a),lift=67*Math.abs(c)+WIDTH/2*Math.abs(s),y=p[1]-lift;return[p[0]*c+y*s,-p[0]*s+y*c+67,p[2]];}
export function createMechanics(seed=1){
 const s={seed,state:LOW,target:cardFor(seed),time:0,angle:0,tilt:null,drag:null,phase:'active',stable:0,turns:Array(8).fill(null),gravityIndex:0,gateEvents:[],drags:0,drops:0,marble:{mode:'loose',p:[-69,RADIUS,27],v:[0,0,0],side:null,segment:null}};
 const pocket=side=>[side==='left'?-67:67,8.5,0];
 function marblePoint(){return s.marble.mode==='pocket'?worldPoint(pocket(s.marble.side),s.angle):s.marble.p;}
 function indexCam(i,next,direction){
  const old=detent(s.state,i);if(old===next)return;
  s.state=indexed(s.state,i,next);s.turns[i]={from:old,to:next,direction,start:s.time};
 }
 function segment(to,gate=null,exit=null,v=0,exitGuide=false){const m=s.marble,a=m.local??localPoint(m.p,s.angle),d=to.map((x,i)=>x-a[i]),length=Math.hypot(...d);m.mode='flight';m.segment={from:[...a],to:[...to],direction:d.map(x=>x/length),length:length/1000,distance:0,v,gate,exit,exitGuide,free:gate!==null&&gate<3&&a[1]>130};}
 function enter(hole,release,v){s.marble.local=[...release];s.marble.p=worldPoint(release,s.angle);segment(CENTRES[hole],hole,null,v);s.drops++;}
 function release(){const d=s.drag,m=s.marble;m.p=[...d.to];m.v=[0,0,0];s.drag=null;
  // No radius-based acceptance or invisible snap: gravity and the flared
  // surface bring the sphere through the actual neck before route entry.
  m.mode='falling';m.segment=null;
 }
 function startDrag(to){const m=s.marble;if(s.drag||!['loose','pocket'].includes(m.mode))return{accepted:false,error:'The marble is not available here.'};const from=[...marblePoint()],front=Math.max(from[2],to[2],24),lifted=[from[0]+(m.mode==='pocket'?Math.sign(from[0]):0),from[1]+5,from[2]];s.drag={from,to:[...to],lifted,front,raised:Math.max(from[1]+5,to[1])+8,elapsed:0,duration:.25};s.drags++;m.mode='held';m.p=from;return{accepted:true};}
 function startTilt(degrees){if(s.drag)return{accepted:false,error:'Finish the marble gesture first.'};s.tilt={from:s.angle,to:degrees,elapsed:0,duration:Math.max(.15,Math.abs(degrees-s.angle)/180)};return{accepted:true};}
 function advance(dt){let remaining=dt;while(remaining>1e-10){const h=Math.min(remaining,1/600);remaining-=h;s.time+=h;
  if(s.tilt){const p=s.tilt;p.elapsed=Math.min(p.duration,p.elapsed+h);s.angle=mix(p.from,p.to,p.elapsed/p.duration);if(p.elapsed>=p.duration-1e-9)s.tilt=null;}
  // The weighted reset comb slips its detent above the original approximate
  // 35-degree threshold; continued lean sweeps one cam sector per 35 ms.
  // Returning upright stops the sweep. A short lean can index just one step.
  const tend=s.angle>35?1:s.angle< -35?-1:0;
  if(!tend)s.gravityIndex=0;
  else{
   s.gravityIndex+=h;
   if(s.gravityIndex>=.035-1e-9){s.gravityIndex-=.035;
    for(let i=0;i<8;i++){const old=detent(s.state,i);indexCam(i,Math.max(0,Math.min(2,old+tend)),tend);}
   }
  }
  const m=s.marble;
  if(s.drag){const d=s.drag;d.elapsed=Math.min(d.duration,d.elapsed+h);const u=d.elapsed/d.duration;
   // A continuous hand gesture first clears the open tray towards the viewer,
   // then carries the ball in front of the case, then over its top. There is
   // no selected-hole snap: the release position remains the pointer target.
   let a,b,v;if(u<.12){a=d.from;b=d.lifted;v=u/.12;}
   else if(u<.3){a=d.lifted;b=[d.lifted[0],d.lifted[1],d.front];v=(u-.12)/.18;}
   else if(u<.8){a=[d.lifted[0],d.lifted[1],d.front];b=[d.to[0],d.raised,d.front];v=(u-.3)/.5;}
   else{a=[d.to[0],d.raised,d.front];b=d.to;v=(u-.8)/.2;}
   m.p=a.map((x,i)=>mix(x,b[i],v));if(d.elapsed>=d.duration-1e-9)release();}
  else if(m.mode==='flight'){
   const q=m.segment,a=rad(s.angle),worldDown=-(q.direction[0]*Math.sin(a)+q.direction[1]*Math.cos(a));
   const accel=9.81*worldDown*(q.free?1:5/7),old=q.distance;
   // A ball can pause against a director when an uphill tilted route stalls;
   // returning the case upright restores gravity transport.
   q.v=Math.max(0,q.v+accel*h);q.distance=Math.min(q.length,q.distance+q.v*h);const u=q.distance/q.length;
   m.local=q.from.map((x,i)=>mix(x,q.to[i],u));m.p=worldPoint(m.local,s.angle);
   if(q.distance>=q.length-1e-10){
    if(q.gate!==null){const i=q.gate,p=detent(s.state,i),next=destination(i,p);indexCam(i,(p+1)%3,1);s.gateEvents.push({time:s.time,gate:i,old:p,state:s.state});const v=q.v*.7;
     if(typeof next==='string')segment([next==='left'?-48:48,14,0],null,next,v,true);else segment(CENTRES[next],next,null,v);
    }else if(q.exitGuide){segment(pocket(q.exit),null,q.exit,q.v);
    }else{m.mode='pocket';m.side=q.exit;m.segment=null;m.p=worldPoint(pocket(q.exit),s.angle);m.v=[0,0,0];}
   }
  }else if(m.mode==='pocket'&&Math.abs(s.angle)>12){
   // The open return tray cannot bind a marble to a tilted body.
   m.p=worldPoint(pocket(m.side),s.angle);m.v=[0,0,0];m.mode='falling';
  }else if(m.mode==='falling'||m.mode==='loose'&&s.tilt){
   m.mode='falling';m.v[1]-=9.81*h;for(let i=0;i<3;i++)m.p[i]+=m.v[i]*1000*h;
   let horizontalSupport=false;
   for(let iteration=0;iteration<3;iteration++){
    const p=localPoint(m.p,s.angle),contacts=shellContacts(p);if(!contacts.length)break;
    const c=contacts.reduce((a,b)=>a.depth>b.depth?a:b),a=rad(s.angle),n=[c.n[0]*Math.cos(a)-c.n[1]*Math.sin(a),c.n[0]*Math.sin(a)+c.n[1]*Math.cos(a),c.n[2]];
    for(let i=0;i<3;i++)m.p[i]+=n[i]*(c.depth+1e-5);const vn=m.v.reduce((v,x,i)=>v+x*n[i],0);if(vn<0)for(let i=0;i<3;i++)m.v[i]-=n[i]*vn;
    horizontalSupport ||= n[1]>.999;
   }
   const p=localPoint(m.p,s.angle),hole=INLETS.findIndex(q=>Math.hypot(p[0]-q[0],p[2])<=2.5+1e-5);
   if(hole>=0&&p[1]<=131.9&&p[1]>128&&Math.abs(s.angle)<85){enter(hole,p,Math.hypot(...m.v));}
   else if(m.p[1]<=RADIUS){m.p[1]=RADIUS;m.v=[0,0,0];m.mode='loose';}
   else if(horizontalSupport&&!s.tilt&&Math.hypot(...m.v)<.008){m.v=[0,0,0];m.mode='loose';}
  }
  const ready=!s.drag&&!s.tilt&&['loose','pocket'].includes(m.mode);s.stable=ready&&s.state===s.target?s.stable+h:0;if(s.stable>=.08)s.phase='success';
 }}
 function snapshot(){return JSON.parse(JSON.stringify({...s,face:colours(s.state),card:colours(s.target),marble:{...s.marble,p:marblePoint()}}));}
 return{s,marblePoint,startDrag,startTilt,advance,snapshot,busy:()=>Boolean(s.drag||s.tilt||['flight','falling'].includes(s.marble.mode))};
}
