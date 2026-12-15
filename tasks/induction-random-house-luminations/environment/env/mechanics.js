import * as THREE from '/shell/vendor/three.module.js';
export const V=[new THREE.Vector3(1,1,1),new THREE.Vector3(-1,-1,1),new THREE.Vector3(-1,1,-1),new THREE.Vector3(1,-1,-1)].map(v=>v.normalize());
export const RADIUS=30, CUT=.19;
export const CYCLES={1:['r','g','x','y','G'],2:['r','Y','x','g','y'],3:['r','g','R','Y','G','y'],4:['r','y','x','Y','g','R','G'],5:['r','G','Y','g','R','x','y','g','Y']};
export const UP=new THREE.Vector3(0,0,1);
export function initialQuaternion(){const q=new THREE.Quaternion().setFromUnitVectors(V[2],UP),front=V[0].clone().applyQuaternion(q);return new THREE.Quaternion().setFromAxisAngle(UP,-Math.PI/2-Math.atan2(front.y,front.x)).multiply(q);}
export function createMechanics(seed=1){
 let rng=(seed>>>0)||1;const random=()=>{rng=(1664525*rng+1013904223)>>>0;return rng/4294967296;};
 const s={time:0,actions:0,q:initialQuaternion(),height:10.4,held:false,on:true,level:5,mode:'play',colors:[0,3,1,3],history:[0,1,2],up:2,motion:null,events:[],victoryAge:0,won5:false};
 const success=()=>s.on&&s.level===5&&s.won5;
 const no=error=>({accepted:false,error}),yes=()=>({accepted:true});
 function start(toQ,toHeight,duration,finish){s.actions++;s.motion={fromQ:s.q.clone(),toQ,fromHeight:s.height,toHeight,duration,elapsed:0,finish};return yes();}
 function grip(){if(s.held)return no('Already held.');s.held=true;return start(s.q.clone(),40,.2,()=>{});}
 function rotate(x,y,z,degrees){if(!s.held)return no('Grip the pyramid first.');const axis=new THREE.Vector3(x,y,z);if(!Number.isFinite(degrees)||axis.length()<1e-6)return no('Use a nonzero rotation axis.');axis.normalize();const dq=new THREE.Quaternion().setFromAxisAngle(axis,degrees*Math.PI/180);return start(dq.multiply(s.q).normalize(),40,.24,()=>{});}
 function release(restHeight){if(!s.held)return no('The pyramid is on the table.');const v=V[s.up].clone().applyQuaternion(s.q),q=new THREE.Quaternion().setFromUnitVectors(v,UP).multiply(s.q).normalize();return start(q,restHeight(q),.24,()=>{s.held=false;});}
 function power(){s.actions++;s.on=!s.on;s.won5=false;if(s.on){s.level=s.up+1;s.mode='ready';s.colors=[0,0,0,0];s.history=[s.up,s.up,s.up];}else s.mode='off';s.events.push({kind:'power',time:s.time,on:s.on,level:s.level});return yes();}
 function win(){if(s.colors.every(x=>x===0)){s.mode='victory';s.victoryAge=0;if(s.level===5)s.won5=true;s.events.push({kind:'victory',time:s.time,level:s.level});}}
 function sense(u){const before=[...s.colors],history=[...s.history],old=s.up;s.up=u;
  if(!s.on||s.won5)return;
  if(s.mode==='ready'||(s.mode==='victory'&&s.level!==4)){s.won5=false;s.mode='play';s.colors=s.colors.map(()=>Math.floor(random()*CYCLES[s.level].length));s.history=[...s.history.slice(1),u];win();}
  else if(s.mode==='play'){
   const n=CYCLES[s.level].length,inc=[0,0,0,0];
   if(s.level===1)inc[u]++;
   if(s.level===2){inc[u]++;inc[old]++;}
   if(s.level===3&&!history.includes(u))inc[u]++;
   if(s.level===4)for(let k=0;k<4;k++)if(k!==u)inc[k]++;
   if(s.level===5)for(const k of [...history,u])inc[k]++;
   s.colors=s.colors.map((c,i)=>(c+inc[i])%n);s.history=[...history.slice(1),u];win();
  }
  s.events.push({kind:'tilt',time:s.time,up:u,level:s.level,before,after:[...s.colors],previousHistory:history,history:[...s.history]});
 }
 function sensor(){const heights=V.map(v=>v.clone().applyQuaternion(s.q).z);let best=0;for(let i=1;i<4;i++)if(heights[i]>heights[best])best=i;
  // Small gravity-switch dead band prevents contact chatter at a face boundary.
  if(best!==s.up&&heights[best]>heights[s.up]+.06)sense(best);
 }
 function advance(dt){let remain=dt;while(remain>1e-10){const h=Math.min(.005,remain);remain-=h;s.time+=h;
   if(s.mode==='victory'&&!s.won5){s.victoryAge+=h;if(s.victoryAge>=1){if(s.level===4)s.level=5;s.mode='ready';}}
   const m=s.motion;if(m){m.elapsed=Math.min(m.duration,m.elapsed+h);const u=m.elapsed/m.duration,t=u*u*(3-2*u);s.q.slerpQuaternions(m.fromQ,m.toQ,t);s.height=m.fromHeight+(m.toHeight-m.fromHeight)*t;sensor();if(m.elapsed>=m.duration){s.q.copy(m.toQ);s.height=m.toHeight;s.motion=null;m.finish();}}
  }}
 function lamps(){if(!s.on)return Array.from({length:4},()=>({symbol:'x',lit:null}));
  if(s.mode==='ready')return Array.from({length:4},(_,i)=>({symbol:'show',lit:['r','y','g'][(Math.floor(s.time/.12)+i)%3]}));
  if(s.mode==='victory'&&!s.won5)return Array.from({length:4},()=>({symbol:'show',lit:Math.floor(s.time/.125)%2?'r':null}));
  const on=((s.time+1e-9)%1)<.5;return s.colors.map(c=>{const a=CYCLES[s.level][c];return{symbol:a,lit:a==='x'?null:a===a.toUpperCase()&&!on?null:a.toLowerCase()};});
 }
 const snapshot=()=>({time:s.time,actions:s.actions,q:s.q.toArray(),height:s.height,held:s.held,on:s.on,level:s.level,mode:s.mode,colors:[...s.colors],history:[...s.history],up:s.up,events:structuredClone(s.events),lamps:lamps(),won5:s.won5,cornerVectors:V.map(v=>v.clone().applyQuaternion(s.q).toArray())});
 return{s,grip,rotate,release,power,advance,lamps,success,snapshot};
}
