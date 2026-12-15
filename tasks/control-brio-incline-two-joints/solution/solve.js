// Public reference: one ordinary schema-validated Action per next(), 20 total.
// It computes action parameters from snapshots; the task physics executes them.
const mul=(a,b)=>{const [x,y,z,w]=a,[X,Y,Z,W]=b;return [w*X+x*W+y*Z-z*Y,w*Y-x*Z+y*W+z*X,w*Z+x*Y-y*X+z*W,w*W-x*X-y*Y-z*Z];};
const turn=(p,q)=>mul(mul(q,[...p,0]),[-q[0],-q[1],-q[2],q[3]]).slice(0,3);
const yaw=a=>[0,Math.sin(a/2),0,Math.cos(a/2)],roll=a=>[0,0,Math.sin(a/2),Math.cos(a/2)];
function endpoint(s,id,i){const o=s.objects[id],d=s.trackDefinitions.find(t=>t.id===id).ends[i];return turn(d.point,o.quaternion).map((v,i)=>v+o.position[i]);}
function trackTarget(s){const low=endpoint(s,'wood-curve-3',1),high=endpoint(s,'red-ascending-curve',0),q=mul(yaw(-Math.atan2(high[2]-low[2],high[0]-low[0])),roll(Math.atan2(high[1]-low[1],Math.hypot(high[2]-low[2],high[0]-low[0]))-Math.atan2(50,209))),offset=turn([0,25,0],q);return {p:low.map((v,i)=>(v+high[i])/2-offset[i]),q};}
function inverseAngles(actual,desired){const [x,y,z,w]=mul(desired,[-actual[0],-actual[1],-actual[2],actual[3]]);return {pitch:Math.asin(Math.max(-1,Math.min(1,-2*(y*z-x*w))))*180/Math.PI,yaw:Math.atan2(2*(x*z+y*w),1-2*(x*x+y*y))*180/Math.PI,roll:Math.atan2(2*(x*y+z*w),1-2*(x*x+z*z))*180/Math.PI};}
function railPoint(s,along){let o,p;if(along<0){o=s.objects['red-ascending-curve'];const R=211.5,L=R*Math.PI/2,a=-along,theta=-Math.PI/2+a/R,u=Math.max(0,Math.min(1,(a-30)/(L-60))),slope=50*6*u*(1-u)/(L-60);p=[R*Math.cos(theta)-R*Math.cos(-Math.PI/4),50*u*u*(3-2*u)+9+11*Math.sqrt(1+slope*slope),R*Math.sin(theta)-R*Math.sin(-Math.PI/4)];}else{o=s.objects['wood-incline-loose'];const u=Math.max(0,Math.min(1,(179-along)/149)),slope=50*6*u*(1-u)/149;p=[104.5-along,50*u*u*(3-2*u)+9+11*Math.sqrt(1+slope*slope),0];}return turn(p,o.quaternion).map((v,i)=>v+o.position[i]);}
function wagonTarget(s,along=-211.5*Math.PI/2*.16){const f=railPoint(s,along+22),r=railPoint(s,along-22),d=f.map((v,i)=>v-r[i]);return {p:f.map((v,i)=>(v+r[i])/2),q:mul(yaw(-Math.atan2(d[2],d[0])),roll(Math.atan2(d[1],Math.hypot(d[0],d[2]))))};}
const pick=(s,id,hand='right')=>({action:'pick',x:s.objects[id].pixel.x/960,y:s.objects[id].pixel.y/720,hand});
function move(s,id,target,duration,extra={}){const o=s.objects[id];return {action:'move',right:target.p[0]-o.position[0],lift:target.p[1]-o.position[1],away:o.position[2]-target.p[2],...inverseAngles(o.quaternion,target.q),duration,...extra};}
export default {next(s,c){
 const i=c.step;
 if(i===1)return {action:'wait',duration:5};
 if(i===2)return pick(s,'red-ascending-curve','left');
 if(i===3){const low=endpoint(s,'wood-curve-3',1),high=endpoint(s,'red-ascending-curve',0);return {action:'move',right:Math.sqrt(209.5**2-(high[2]-low[2])**2)-(high[0]-low[0]),duration:1,hand:'left'};}
 if(i===4)return pick(s,'wood-incline-loose');
 if(i===5)return {action:'move',lift:110,duration:.6,hand:'right'};
 if(i===6){const t=trackTarget(s);t.p[1]=55;return move(s,'wood-incline-loose',t,1.2,{hand:'right'});}
 if(i===7){const t=trackTarget(s);t.p[1]+=.1;return move(s,'wood-incline-loose',t,1.2,{hand:'right'});}
 if(i===8)return {action:'release',hand:'right'};
 if(i===9)return {action:'release',hand:'left'};
 if(i===10)return {action:'wait',duration:1};
 if(i===11){if(!s.railway.closedLoop)return null;return pick(s,'cargo-wagon');}
 if(i===12)return {action:'move',lift:160,...inverseAngles(s.objects['cargo-wagon'].quaternion,wagonTarget(s).q),duration:1.2};
 if(i===13){const t=wagonTarget(s);t.p[1]+=50;return move(s,'cargo-wagon',t,1.5);}
 if(i===14)return move(s,'cargo-wagon',wagonTarget(s),1.2);
 if(i>=15&&i<=18)return move(s,'cargo-wagon',wagonTarget(s,[-26,0,25,50][i-15]),1);
 if(i===19)return {action:'release'};
 if(i===20)return {action:'wait',duration:2};
 return null;
}};
