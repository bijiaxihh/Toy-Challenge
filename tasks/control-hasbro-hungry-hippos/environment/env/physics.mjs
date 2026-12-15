import {createRoundedShell,sphereShellContact} from './rounded-shell.mjs';
// Minimal historical US4119312A mechanism; SI units, explicitly unmeasured dimensions.
// Three mechanical coordinates: actuator plate a, sliding neck n, hinged hood theta.
// Cam, end-stops and finite hood solids transmit reaction. No capture phase/time gate.
export const G={dt:1/4000,plateMass:.018,neckMass:.045,hoodMass:.012,hoodI:6.4e-6,
 stroke:.078,gap:.008,camAngle:.52,servoK:90,servoD:1.1,forceMax:3,
 returnK:9,plateD:.04,slideD:.05,pivotX:-.085,hoodLength:.044,hoodWidth:.040,hoodHeight:.018,wall:.002,
 ballRadius:.006,ballMass:.0011,ballRestitution:.25,gravity:9.81,iterations:12};
const GUIDE=-Math.atan(.05),AXIS={x:Math.cos(GUIDE),y:0,z:Math.sin(GUIDE)},GUIDE_REST=.009;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),v3=(x=0,y=0,z=0)=>({x,y,z}),copy=v=>({...v});
const dot=(a,b)=>a.x*b.x+a.y*b.y+a.z*b.z,add=(a,b)=>v3(a.x+b.x,a.y+b.y,a.z+b.z),sub=(a,b)=>v3(a.x-b.x,a.y-b.y,a.z-b.z),mul=(a,k)=>v3(a.x*k,a.y*k,a.z*k),norm=a=>Math.sqrt(dot(a,a));
export const hoodShell=createRoundedShell({outerLo:[-.001,-.023,0],outerHi:[.047,.023,.021],innerLo:[.002,-.020,0],innerHi:[.044,.020,.018],radius:.005,segments:5,rearOpening:{halfWidth:.014,height:.015}});
export const bodyShell=createRoundedShell({outerLo:[-.278,-.046,0],outerHi:[-.18,.046,.053],innerLo:[-.275,-.04,0],innerHi:[-.183,.04,.045],radius:.010,segments:5,frontOpening:{halfWidth:.014,height:.024}});
export function createPhysics({board,dt=G.dt,ballFeeders=[0,1,2],opponent=false,autoOpponent=false}={}){
 const balls=ballFeeders.map(id=>board.feeders[id]).map(f=>{const dx=f.toward[0]-f.p[0],dy=f.toward[1]-f.p[1],len=Math.hypot(dx,dy);return{x:f.p[0]+dx/len*.0018,y:f.p[1]+dy/len*.0018,z:.00125};});
 const b=balls.map((o,i)=>({id:i,p:v3(o.x,o.y,o.z??G.ballRadius),v:v3(o.vx??0,o.vy??0,o.vz??0),old:v3(o.x,o.y,o.z??G.ballRadius),caught:false,firstHoodContact:null}));
 const hippos=[{angle:0,name:'green',q:{a:0,n:0,theta:-.05,va:0,vn:0,omega:0,target:0}}];if(opponent)hippos.push({angle:Math.PI,name:'pink',q:{a:0,n:0,theta:-.05,va:0,vn:0,omega:0,target:0}});let active=hippos[0],q=active.q;const select=h=>{active=h;q=h.q;};let time=0,remainder=0;
 const events=[],stats={maxPenetration:0,contacts:0,camContacts:0,maxMechanicalError:0,actuatorWork:0};
 const wa=1/G.plateMass,wn=1/G.neckMass,wt=1/G.hoodI,wb=1/G.ballMass;
 const rot=(p,t=q.theta+GUIDE)=>v3(p.x*Math.cos(t)-p.z*Math.sin(t),p.y,p.x*Math.sin(t)+p.z*Math.cos(t));
 const pivot=()=>v3(G.pivotX-.055+q.n*AXIS.x,0,GUIDE_REST+q.n*AXIS.z+G.hoodHeight);
 const world=p=>turn(add(pivot(),rot(v3(p.x,p.y,p.z-G.hoodHeight))),active.angle);
 const local=p=>{const t=rot(sub(turn(p,-active.angle),pivot()),-(q.theta+GUIDE));return v3(t.x,t.y,t.z+G.hoodHeight);};
 function submit(a){
  select(hippos[0]);if(a.noop)return{accepted:true};
  if(a.action==='opponent-lever'&&hippos[1]&&Number.isFinite(a.position)&&a.position>=0&&a.position<=1){hippos[1].q.target=a.position*G.stroke;events.push({type:'opponent-lever',time,position:a.position});return{accepted:true};}
  if(a.action==='feed'&&Number.isInteger(a.feeder)&&feeders[a.feeder]&&Number.isFinite(a.position)&&a.position>=0&&a.position<=1){feeders[a.feeder].target=a.position*.024;events.push({type:'feed',time,feeder:a.feeder,position:a.position});return{accepted:true};}
  if(a.action!=='lever'||!Number.isFinite(a.position)||a.position<0||a.position>1)return{accepted:false,error:'Use lever position from 0 (released) to 1 (fully pressed).'};
  q.target=a.position*G.stroke;events.push({type:'lever',time,position:a.position});return{accepted:true};
 }
 function mech(){
  if(q.a<0)q.a=0;if(q.a>G.stroke)q.a=G.stroke;
  if(q.n<0)q.n=0;if(q.n>G.stroke)q.n=G.stroke;
  const r=q.a-q.n;if(r<0){const dl=-r/(wa+wn);q.a+=wa*dl;q.n-=wn*dl;}else if(r>G.gap){const dl=(r-G.gap)/(wa+wn);q.a-=wa*dl;q.n+=wn*dl;}
  if(q.theta<-.25)q.theta=-.25;if(q.theta>.7)q.theta=.7;
  // The actual beveled plate contacts the head's protuberance. This is a
  // geometric constraint in relative travel, not an authored opening schedule.
  const slope=(G.camAngle+.12)/G.gap,C=q.theta+.12-slope*(q.a-q.n);
  if(C<0){const dl=-C/(wt+(wa+wn)*slope*slope);q.a-=wa*slope*dl;q.n+=wn*slope*dl;q.theta+=wt*dl;stats.camContacts++;}
 }
 function sphereHood(ball){
  const p=local(ball.p),hit=sphereShellContact(hoodShell,p,G.ballRadius);if(!hit)return;const normal=v3(...hit.normal),c=v3(...hit.point),n=rot(normal),lever=rot(v3(c.x,c.y,c.z-G.hoodHeight)),angular=dot(n,v3(-lever.z,0,lever.x)),axial=dot(n,AXIS),den=wb+wn*axial*axial+wt*angular*angular,dl=hit.depth/den;
  ball.p=add(ball.p,mul(turn(n,active.angle),wb*dl));q.n-=wn*axial*dl;q.theta-=wt*angular*dl;stats.maxPenetration=Math.max(stats.maxPenetration,hit.depth);stats.contacts++;
  if(ball.firstHoodContact===null){ball.firstHoodContact=time;events.push({type:'hood-contact',time,ball:ball.id,solid:'rounded-hood',hippo:active.name,ballPosition:copy(ball.p),neck:q.n,theta:q.theta});}
 }

 const feeders=board.feeders.map(f=>{const dx=f.toward[0]-f.p[0],dy=f.toward[1]-f.p[1],len=Math.hypot(dx,dy);return{...f,u:v3(dx/len,dy/len,0),v:v3(-dy/len,dx/len,0),h:0,velocity:0,target:0,old:0};});
 const triangles=board.triangles.map(t=>{const [a,b,c]=t.map(p=>v3(...p));return{a,b,c,min:v3(Math.min(a.x,b.x,c.x)-G.ballRadius,Math.min(a.y,b.y,c.y)-G.ballRadius,Math.min(a.z,b.z,c.z)-G.ballRadius),max:v3(Math.max(a.x,b.x,c.x)+G.ballRadius,Math.max(a.y,b.y,c.y)+G.ballRadius,Math.max(a.z,b.z,c.z)+G.ballRadius)};});
 function nearestTriangle(p,a,b,c){
  const ab=sub(b,a),ac=sub(c,a),ap=sub(p,a),d1=dot(ab,ap),d2=dot(ac,ap);if(d1<=0&&d2<=0)return a;
  const bp=sub(p,b),d3=dot(ab,bp),d4=dot(ac,bp);if(d3>=0&&d4<=d3)return b;
  const vc=d1*d4-d3*d2;if(vc<=0&&d1>=0&&d3<=0)return add(a,mul(ab,d1/(d1-d3)));
  const cp=sub(p,c),d5=dot(ab,cp),d6=dot(ac,cp);if(d6>=0&&d5<=d6)return c;
  const vb=d5*d2-d1*d6;if(vb<=0&&d2>=0&&d6<=0)return add(a,mul(ac,d2/(d2-d6)));
  const va=d3*d6-d5*d4;if(va<=0&&d4-d3>=0&&d5-d6>=0)return add(b,mul(sub(c,b),(d4-d3)/((d4-d3)+(d5-d6))));
  const denom=1/(va+vb+vc);return add(a,add(mul(ab,vb*denom),mul(ac,vc*denom)));
 }
 function finiteBox(p,lo,hi){
  const c=v3(clamp(p.x,lo[0],hi[0]),clamp(p.y,lo[1],hi[1]),clamp(p.z,lo[2],hi[2]));let d=sub(p,c),dist=norm(d),normal;if(dist>=G.ballRadius)return null;
  if(dist>1e-12)normal=mul(d,1/dist);else{const faces=[[p.x-lo[0],v3(-1,0,0)],[hi[0]-p.x,v3(1,0,0)],[p.y-lo[1],v3(0,-1,0)],[hi[1]-p.y,v3(0,1,0)],[p.z-lo[2],v3(0,0,-1)],[hi[2]-p.z,v3(0,0,1)]];faces.sort((a,b)=>a[0]-b[0]);normal=faces[0][1];dist=-faces[0][0];}
  return{normal,depth:G.ballRadius-dist};
 }

 const neckPanels=Array.from({length:12},(_,i)=>{const a=i*Math.PI/12,b=(i+1)*Math.PI/12,yz=[[.010*Math.cos(a),.010*Math.sin(a)],[.012*Math.cos(a),.012*Math.sin(a)],[.012*Math.cos(b),.012*Math.sin(b)],[.010*Math.cos(b),.010*Math.sin(b)]];return{id:'neck-arch-'+i,corners:[-.13,0].flatMap(x=>yz.map(([y,z])=>v3(x,y,z)))};});
 const prismFaces=[[0,3,2,1],[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]];
 function prismContact(p,corners){let nearest=null,distance=Infinity,inside=true;const center=mul(corners.reduce((a,b)=>add(a,b),v3()),1/corners.length);
  for(const ids of prismFaces){const a=corners[ids[0]],b=corners[ids[1]],c=corners[ids[2]],u=sub(b,a),v=sub(c,a);let n=v3(u.y*v.z-u.z*v.y,u.z*v.x-u.x*v.z,u.x*v.y-u.y*v.x);n=mul(n,1/norm(n));if(dot(n,sub(center,a))>0)n=mul(n,-1);if(dot(n,sub(p,a))>0)inside=false;
   for(const tri of [[ids[0],ids[1],ids[2]],[ids[0],ids[2],ids[3]]]){const q=nearestTriangle(p,...tri.map(i=>corners[i])),d=norm(sub(p,q));if(d<distance){distance=d;nearest={q,n};}}
  }
  if(!inside&&distance>=G.ballRadius)return null;const normal=inside?nearest.n:distance>1e-12?mul(sub(p,nearest.q),1/distance):nearest.n;return{normal,depth:G.ballRadius+(inside?distance:-distance)};
 }
 const turn=(p,a)=>v3(Math.cos(a)*p.x-Math.sin(a)*p.y,Math.sin(a)*p.x+Math.cos(a)*p.y,p.z);
 const archWorld=(p,n,panel,angle=0)=>turn(add(v3(-.14+n*AXIS.x,0,GUIDE_REST+n*AXIS.z),rot(p,GUIDE)),angle);
 function neckAndBody(ball){
  for(const angle of [0,Math.PI/2,Math.PI,3*Math.PI/2]){
   const bp=turn(ball.p,-angle),owner=hippos.find(h=>h.angle===angle),n=owner?owner.q.n:0;
   for(const panel of neckPanels){const loc=rot(sub(bp,v3(-.14+n*AXIS.x,0,GUIDE_REST+n*AXIS.z)),-GUIDE);if(loc.x<-.136||loc.x>.006||Math.abs(loc.y)>.019||loc.z<-.006||loc.z>.019)continue;const hit=prismContact(loc,panel.corners);if(!hit)continue;
    const normal=turn(rot(hit.normal,GUIDE),angle),moving=!!owner,axial=dot(normal,turn(AXIS,angle)),den=wb+(moving?wn*axial*axial:0),dl=hit.depth/den;ball.p=add(ball.p,mul(normal,wb*dl));if(moving)owner.q.n-=wn*axial*dl;
   }
   const hit=sphereShellContact(bodyShell,bp,G.ballRadius);if(hit)ball.p=add(ball.p,mul(turn(v3(...hit.normal),angle),hit.depth));
  }
 }
 const floorGrid=new Map(),cell=.012;
 for(const t of triangles.slice(0,board.topTriangleCount)){for(let x=Math.floor(t.min.x/cell);x<=Math.floor(t.max.x/cell);x++)for(let y=Math.floor(t.min.y/cell);y<=Math.floor(t.max.y/cell);y++){const key=x+','+y;if(!floorGrid.has(key))floorGrid.set(key,[]);floorGrid.get(key).push(t);}}
 function surfaceAt(p){const ts=floorGrid.get(Math.floor(p.x/cell)+','+Math.floor(p.y/cell))??[];for(const t of ts){const {a,b,c}=t,D=(b.y-c.y)*(a.x-c.x)+(c.x-b.x)*(a.y-c.y);if(Math.abs(D)<1e-14)continue;const u=((b.y-c.y)*(p.x-c.x)+(c.x-b.x)*(p.y-c.y))/D,v=((c.y-a.y)*(p.x-c.x)+(a.x-c.x)*(p.y-c.y))/D;if(u<0||v<0||u+v>1)continue;const ab=sub(b,a),ac=sub(c,a),n0=v3(ab.y*ac.z-ab.z*ac.y,ab.z*ac.x-ab.x*ac.z,ab.x*ac.y-ab.y*ac.x);return{height:u*a.z+v*b.z+(1-u-v)*c.z,normal:mul(n0,(n0.z>=0?1:-1)/norm(n0))};}return null;}

 const bottomVertices=hoodShell.vertices.filter(p=>p[2]===0).map(p=>v3(...p));
 function hoodSupport(){for(const localPoint of bottomVertices){const p=world(localPoint),surface=surfaceAt(p);if(!surface||p.z>=surface.height)continue;const normal=surface.normal,lever=rot(v3(localPoint.x,localPoint.y,localPoint.z-G.hoodHeight)),angular=dot(normal,turn(v3(-lever.z,0,lever.x),active.angle)),axial=dot(normal,turn(AXIS,active.angle)),depth=(surface.height-p.z)*normal.z,den=wn*axial*axial+wt*angular*angular;if(den<1e-14)continue;const dl=depth/den;q.n+=wn*axial*dl;q.theta+=wt*angular*dl;}}
 let restingTheta=-.05;
 function floor(ball){
  const p=ball.p;
  for(const t of ball.nearTriangles){const c=nearestTriangle(p,t.a,t.b,t.c),d=sub(p,c),dist=norm(d);if(dist>=G.ballRadius||dist<1e-12)continue;const n=mul(d,1/dist);ball.p=add(ball.p,mul(n,G.ballRadius-dist));const speed=dot(ball.v,n);if(speed<-.03)ball.staticBounces.push({normal:n,speed});}
  // Three other native hippos are resting; their finite closed hoods still collide.
  for(const angle of [Math.PI/2,Math.PI,3*Math.PI/2].filter(a=>!hippos.some(h=>h.angle===a))){
   const co=Math.cos(angle),si=Math.sin(angle),bp=v3(co*ball.p.x+si*ball.p.y,-si*ball.p.x+co*ball.p.y,ball.p.z),rel=rot(sub(bp,v3(-.14,0,GUIDE_REST+G.hoodHeight)),-(restingTheta+GUIDE)),local=v3(rel.x,rel.y,rel.z+G.hoodHeight);
   const hit=sphereShellContact(hoodShell,local,G.ballRadius);if(hit){const hn=rot(v3(...hit.normal),restingTheta+GUIDE),n=v3(co*hn.x-si*hn.y,si*hn.x+co*hn.y,hn.z);ball.p=add(ball.p,mul(n,hit.depth));const speed=dot(ball.v,n);if(speed<-.03)ball.staticBounces.push({normal:n,speed});}

  }
  for(const f of feeders){
   const offset=sub(ball.p,v3(f.p[0],f.p[1],-.006+f.h)),co=Math.cos(-.30),si=Math.sin(-.30),x=dot(offset,f.u),y=dot(offset,f.v),lp=v3(co*x+si*offset.z,y,-si*x+co*offset.z);
   const hit=finiteBox(lp,[-.006,-.006,-.0015],[.006,.006,.0015]);if(!hit)continue;
   const n0=v3(co*hit.normal.x-si*hit.normal.z,hit.normal.y,si*hit.normal.x+co*hit.normal.z),n=add(add(mul(f.u,n0.x),mul(f.v,n0.y)),v3(0,0,n0.z));const wf=50,dl=hit.depth/(wb+wf*n.z*n.z);ball.p=add(ball.p,mul(n,wb*dl));f.h-=wf*n.z*dl;
  }
 }

 function step(h){
  if(autoOpponent&&hippos[1]&&time>=.25-1e-10){const target=(Math.floor((time-.25+1e-9)/.25)%2===0?1:0)*G.stroke;if(hippos[1].q.target!==target){hippos[1].q.target=target;events.push({type:'opponent-lever',time,position:target/G.stroke});}}
  const oldHippos=hippos.map(h=>({...h.q}));
  for(const f of feeders){f.old=f.h;const force=f.target===0?0:clamp(150*(f.target-f.h)-f.velocity+30*f.target+.1962,0,2);f.velocity+=(force-30*f.h-.1962-.06*f.velocity)*50*h;f.h+=f.velocity*h;}
  for(const hippo of hippos){select(hippo);
   const handForce=q.target===0?0:clamp(G.servoK*(q.target-q.a)-G.servoD*q.va+G.returnK*q.target,0,G.forceMax),F=handForce-G.returnK*q.a-G.plateD*q.va;
   q.va+=F*wa*h;q.vn+=(-G.slideD*q.vn-G.neckMass*G.gravity*AXIS.z)*wn*h;
   const com=rot(v3(G.hoodLength*.52,0,G.hoodHeight*(.60-1)));q.omega+=(-G.hoodMass*G.gravity*com.x-.00002*q.omega)*wt*h;
   q.a+=q.va*h;q.n+=q.vn*h;q.theta+=q.omega*h;stats.actuatorWork+=handForce*q.va*h;
  }
  for(const ball of b){ball.old=copy(ball.p);ball.staticBounces=[];ball.nearTriangles=triangles.filter(t=>ball.p.x>=t.min.x-.003&&ball.p.x<=t.max.x+.003&&ball.p.y>=t.min.y-.003&&ball.p.y<=t.max.y+.003&&ball.p.z>=t.min.z-.003&&ball.p.z<=t.max.z+.003);ball.v.z-=G.gravity*h;ball.v.x*=Math.exp(-.12*h);ball.v.y*=Math.exp(-.12*h);ball.p=add(ball.p,mul(ball.v,h));}
  for(let i=0;i<G.iterations;i++){for(const hippo of hippos){select(hippo);mech();hoodSupport();}for(const f of feeders)f.h=clamp(f.h,0,.024);for(const ball of b){for(const hippo of hippos){select(hippo);sphereHood(ball);}neckAndBody(ball);floor(ball);}
   for(let j=0;j<b.length;j++)for(let k=j+1;k<b.length;k++){const d=sub(b[j].p,b[k].p),len=norm(d);if(len<2*G.ballRadius&&len>1e-12){const off=mul(d,(2*G.ballRadius-len)/len*.5);b[j].p=add(b[j].p,off);b[k].p=sub(b[k].p,off);}}
  }
  for(const f of feeders)f.velocity=(f.h-f.old)/h;
  for(let i=0;i<hippos.length;i++){const q=hippos[i].q,old=oldHippos[i];q.va=(q.a-old.a)/h;q.vn=(q.n-old.n)/h;q.omega=(q.theta-old.theta)/h;}select(hippos[0]);
  for(const ball of b){ball.v=mul(sub(ball.p,ball.old),1/h);for(const hit of ball.staticBounces){const desired=-G.ballRestitution*hit.speed,now=dot(ball.v,hit.normal);if(now<desired)ball.v=add(ball.v,mul(hit.normal,desired-now));}if(!ball.caught&&ball.p.z+G.ballRadius<-.005){const hole=board.holes.find(x=>x.kind==='reservoir'&&Math.hypot(ball.p.x-x.center[0],ball.p.y-x.center[1])+G.ballRadius<=x.radius);if(hole){ball.caught=true;ball.collector=hole.center[0]<-.1?'green':hole.center[0]>.1?'pink':'other';events.push({type:'reservoir-entry',time:time+h,ball:ball.id,collector:ball.collector,position:copy(ball.p)});}}}
  stats.maxMechanicalError=Math.max(stats.maxMechanicalError,Math.max(0,q.a-q.n-G.gap,q.n-q.a,-q.theta-.25));time+=h;
 }
 function advance(seconds){remainder+=seconds;const n=Math.floor((remainder+1e-10)/dt);remainder-=n*dt;for(let i=0;i<n;i++)step(dt);}
 function snapshot(){select(hippos[0]);return{time,q:{...q},hippos:hippos.map(h=>({angle:h.angle,name:h.name,q:{...h.q}})),balls:b.map(x=>({...x,p:copy(x.p),v:copy(x.v),old:undefined,staticBounces:undefined,nearTriangles:undefined})),events:[...events],stats:{...stats},hoodPose:{pivot:pivot(),angle:q.theta+GUIDE,localPivotHeight:G.hoodHeight},guide:{angle:GUIDE,restHeight:GUIDE_REST,axis:AXIS,restingTheta},feeders:feeders.map(f=>({...f})),neck:neckPanels.map(panel=>({id:panel.id,corners:panel.corners.map(p=>archWorld(p,q.n,panel))}))};}
 // Initial unpressed posture is the lowest collision-free hinge pose on the
 // actual pond, found from geometry only. It does not throw or collect a ball.
 select(hippos[0]);let lower=-.12,upper=.35;for(let i=0;i<45;i++){q.theta=(lower+upper)/2;const penetrates=bottomVertices.some(p=>{const w=world(p),f=surfaceAt(w);return f&&w.z<f.height;});if(penetrates)lower=q.theta;else upper=q.theta;}q.theta=restingTheta=upper+.00001;for(const hippo of hippos)hippo.q.theta=restingTheta;select(hippos[0]);
 function restore(s){time=s.time;remainder=0;for(let i=0;i<hippos.length;i++)Object.assign(hippos[i].q,s.hippos[i].q);for(let i=0;i<b.length;i++){Object.assign(b[i],s.balls[i]);b[i].p=copy(s.balls[i].p);b[i].v=copy(s.balls[i].v);b[i].old=copy(s.balls[i].p);}for(let i=0;i<feeders.length;i++)Object.assign(feeders[i],s.feeders[i]);events.splice(0,events.length,...s.events);Object.assign(stats,s.stats);select(hippos[0]);}
 return{submit,advance,snapshot,restore};
}
