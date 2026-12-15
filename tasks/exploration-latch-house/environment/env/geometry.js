// Authored rigid construction, in millimetres. Every collision box is also rendered.
export const S=40, rad=d=>d*Math.PI/180;
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function box(name,c,size,color,group='fixed',angle=0){return {name,c:c.map(x=>x*S),h:size.map(x=>x*S/2),color,group,angle};}
const turn=(p,a)=>[Math.cos(a)*p[0]+Math.sin(a)*p[2],p[1],-Math.sin(a)*p[0]+Math.cos(a)*p[2]];
export function solidGeometry(s){const out=[],sign=s.sign;const B=(n,c,z,k,g='fixed',a=0)=>out.push(box(n,c,z,k,g,a));const M=(n,c,z,k,g='fixed')=>B(n,[c[0]*sign,c[1],c[2]],z,k,g);
 // Cream shell and the physical shelf separating the token chamber from the lock chamber.
 B('table',[.5,-.1,1],[15,.2,12],'table');B('floor',[0,.08,0],[4.1,.16,3.3],'mint'); B('back lower',[0,.965,-1.6],[4,1.77,.16],'cream');B('back top',[0,3.015,-1.6],[4,.13,.16],'cream');for(const x of[-1.86,1.86])B('back post '+x,[x,2.4,-1.6],[.28,1.12,.16],'cream');
 for(const x of [-2,2]){if(x===2*sign){B('side lower '+x,[x,.60,0],[.16,1.06,3.2],'cream');B('side slot rear '+x,[x,1.48,-1.06],[.16,.70,1.08],'cream');B('side slot front '+x,[x,1.48,.66],[.16,.70,1.88],'cream');}else B('side lower '+x,[x,.95,0],[.16,1.75,3.2],'cream');B('side rear '+x,[x,2.4,-1.05],[.16,1.2,1.1],'cream');B('side front '+x,[x,2.4,1.52],[.16,1.2,.16],'cream');B('side top '+x,[x,3.03,.4],[.16,.12,2.2],'cream');}
 // Side windows are above the continuous token ceiling. The narrow green-bolt slot cannot pass the token.
 M('shelf left',[-.72,1.84,0],[2.42,.12,3.05],'cream');M('shelf right rear',[1.43,1.84,-1.025],[1.02,.12,1.0],'cream');M('shelf right front',[1.43,1.84,.625],[1.02,.12,1.8],'cream');
 for(const x of [-1.74,1.74])B('front post '+x,[x,1.45,1.6],[.46,2.8,.18],'cream');
 B('lintel',[0,2.76,1.6],[3.05,.2,.18],'cream');B('slot upper',[0,3.08,1.6],[4,.12,.18],'cream');
 // Physical long rail ends and bolt guide stops.
 M('bar left stop',[-2.7,2.36,1.15],[.12,.19,.24],'metal');M('bar right stop',[1.84,2.36,1.15],[.12,.19,.24],'metal');
 for(const [name,x,y0,y1] of [['blue',-2.30,2.35,2.85],['green',2.30,1.17,2.17]]){M(name+' guide',[x, (y0+y1)/2,-.65],[.10,y1-y0+.18,.10],'metal');M(name+' bottom stop',[x,y0-.17,-.4],[.28,.10,.28],'metal');M(name+' top stop',[x,y1+.17,-.4],[.28,.10,.28],'metal');}
 // Upper roof is made of real pitched slabs, and leaves the side service windows accessible.
 for(let i=0;i<22;i++){const x=-2.1+(i+.5)*4.2/22;B('roof '+i,[x,3.14+.68*(1-Math.abs(x)/2.2),0],[4.2/22+.006,.18,3.65],'roof');}
 B('carry top',[0,4.03,0],[1.5,.16,.24],'red');for(const x of[-.65,.65])B('carry leg '+x,[x,3.78,0],[.16,.5,.24],'red');
 // Shared bar and its C-shaped lower keeper. The floor contains a real escape gap.
 const q=s.bar/S;const C=(n,c,z)=>M(n,[c[0]+q,c[1],c[2]],z,'gold','bar');
 C('bar left',[-.91,2.35,1.15],[.58,.16,.19]);C('bar right',[.47,2.35,1.15],[1.54,.16,.19]);C('blue notch side',[-.68,2.16,1.15],[.12,.30,.19]);C('blue notch bottom',[-.49,2.04,1.15],[.50,.12,.19]);
 C('cage left',[-.30,1.925,1.15],[.12,.85,.19]);C('cage right',[1.18,1.925,1.15],[.12,.85,.19]);
 const upper=s.seed%2?.30:.50,lower=s.seed%2?.60:.80;
 for(const [label,gap,y] of [['upper',upper,1.99],['lower',lower,1.49]]){const left=gap-.16,right=gap+.16;C(label+' floor left',[(-.36+left)/2,y,1.15],[left+.36,.13,.19]);C(label+' floor right',[(right+1.24)/2,y,1.15],[1.24-right,.13,.19]);}
 C('bar handle foot',[-1.17,2.35,1.28],[.11,.16,.26]);C('bar handle riser',[-1.17,2.66,1.41],[.11,.62,.08]);C('bar handle neck',[-1.17,2.96,1.75],[.11,.12,.60]);C('bar handle',[-1.17,2.96,2.04],[.37,.30,.18]);
 // Captive slider pegs; the rear arms put their accessible handles clear of the main door.
 for(const [name,x,y,side]of[['blue',-.5,2.35+s.blue/S,-1],['green',.7,2.17+s.green/S,1]]){M(name+' peg',[x,y,1.075],[.16,.16,.35],name,name);M(name+' arm z',[x,y,.25],[.10,.10,1.35],name,name);M(name+' arm x',[(x+side*2.30)/2,y,-.4],[Math.abs(x-side*2.30),.10,.10],name,name);M(name+' handle',[side*2.30,y,-.4],[.28,.24,.32],name,name);}
 // Main door and its inside keeper are a single hinged rigid body.
 const hinge=[-1.47*sign,0,1.73],a=-rad(s.main)*sign;const D=(n,c,z,k)=>{const p=turn([c[0]*sign,c[1],c[2]],a);B(n,p.map((v,i)=>v+hinge[i]),z,k,'main',a);};
 D('main panel',[1.47,1.37,0],[2.85,2.58,.13],'yellow');D('main knob',[2.56,1.25,.17],[.20,.23,.24],'gold');D('door motif v',[1.47,1.5,.081],[.16,.65,.04],'yellow2');D('door motif h',[1.47,1.5,.081],[.65,.16,.04],'yellow2');
 const keeper=2.40;D('keeper stem',[keeper,2.35,-.185],[.25,.5,.24],'metal');for(const yy of [.19])D('main keeper y'+yy,[keeper,2.35+yy,-.58],[.25,.11,.57],'metal');for(const zz of [-.22])D('main keeper z'+zz,[keeper,2.35,-.58+zz],[.25,.28,.10],'metal');
 // Left/right mirrored side door carries the tongue which blocks the blue bolt's upward travel.
 const sh=[-2.16*sign,0,1.48],aa=rad(s.side)*sign;const SD=(n,c,z,k)=>{const p=turn([c[0]*sign,c[1],c[2]],aa);B(n,p.map((v,i)=>v+sh[i]),z,k,'side',aa);};
 SD('side panel',[0,2.45,-.63],[.12,.95,1.25],'cyan');SD('side knob',[-.14,2.45,-1.12],[.22,.22,.18],'gold');
 SD('side tongue',[.83,2.64,-.31],[1.66,.12,.22],'cyan');
 // Exterior blue receiving tray. Its wall and floor contacts are the scoring geometry.
 B('tray floor',[3,.13,3.05],[1.8,.13,1.35],'tray');for(const x of [2.05,3.95])B('tray side '+x,[x,.28,3.05],[.12,.35,1.48],'tray');for(const z of [2.34,3.76])B('tray end '+z,[3,.28,z],[1.9,.35,.12],'tray');
 // This authored version has a taller lock compartment: both cage shelves remain above the token ceiling.
 for(const o of out){
  if(['bar','blue','green','side'].includes(o.group)){o.c[1]+=.85*S;continue;}
  if(o.group==='main'){if(o.name==='main panel'){o.c[1]+=.425*S;o.h[1]+=.425*S;}else if(o.name.startsWith('main keeper')||o.name==='keeper stem')o.c[1]+=.85*S;continue;}
  if(o.name.startsWith('roof ')||o.name.startsWith('carry ')||o.name.startsWith('bar ')||o.name.startsWith('blue ')||o.name.startsWith('green ')||o.name==='back top'||o.name==='lintel'||o.name==='slot upper'||o.name.startsWith('side top ')){o.c[1]+=.85*S;continue;}
  if(o.name.startsWith('back post ')||o.name.startsWith('side rear ')||o.name.startsWith('side front ')||o.name.startsWith('front post ')){o.c[1]+=.425*S;o.h[1]+=.425*S;}
 }
 return out;
}
export function tokenGeometry(s){const p=s.token;return [{name:'orange token',c:[...p],h:[.32*S,.16*S,.28*S],angle:0,color:'orange',group:'token'},{name:'token top',c:[p[0]-.12*S,p[1]+.20*S,p[2]],h:[.20*S,.04*S,.28*S],angle:0,color:'orange',group:'token'}];}
export function overlap(a,b,eps=1e-5){if(Math.abs(a.c[1]-b.c[1])>=a.h[1]+b.h[1]-eps)return false;const axes=[[Math.cos(a.angle),-Math.sin(a.angle)],[Math.sin(a.angle),Math.cos(a.angle)],[Math.cos(b.angle),-Math.sin(b.angle)],[Math.sin(b.angle),Math.cos(b.angle)]];for(const u of axes){const radius=o=>Math.abs(u[0]*Math.cos(o.angle)-u[1]*Math.sin(o.angle))*o.h[0]+Math.abs(u[0]*Math.sin(o.angle)+u[1]*Math.cos(o.angle))*o.h[2];if(Math.abs(u[0]*(a.c[0]-b.c[0])+u[1]*(a.c[2]-b.c[2]))>=radius(a)+radius(b)-eps)return false;}return true;}
export function collision(s,group){const all=solidGeometry(s),moving=group==='token'?tokenGeometry(s):all.filter(b=>b.group===group),rest=all.filter(b=>b.group!==group);if(group!=='token')rest.push(...tokenGeometry(s));for(const a of moving)for(const b of rest)if(overlap(a,b))return {a:a.name,b:b.name};return null;}
export function initial(seed){return {seed,sign:1,bar:0,blue:0,green:0,main:0,side:0,token:[0,12.8,12],held:false,phase:'active',time:0,actionCount:0,lastContact:null,view:{azimuth:12,elevation:18,distance:430},stable:0};}
export function stepJoint(s,name,amount){const limits={bar:[-2*S,1*S],blue:[0,.50*S],green:[-1*S,0],main:[0,110],side:[0,110]};const dest=clamp(s[name]+amount,...limits[name]),n=Math.max(1,Math.ceil(Math.abs(dest-s[name])/(name==='main'||name==='side'?.1:.08))),d=(dest-s[name])/n;for(let i=0;i<n;i++){s[name]+=d;const hit=collision(s,name);if(hit){s[name]-=d;s.lastContact=hit;return false;}}s.lastContact=null;return true;}
